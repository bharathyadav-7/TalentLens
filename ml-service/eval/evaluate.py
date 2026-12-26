r"""
Offline ranking evaluation script for TalentLens.

Reads a user-labeled CSV of resume-job pairs (NO synthetic labels, NO guessing)
and compares three scoring strategies using the exact production code:
  1. keyword_only   — 100% normalized required-skill overlap
  2. embedding_only — 100% cosine similarity (BAAI/bge-small-en-v1.5, bias-free fields)
  3. combined       — production weights from app/matching_config.json (50/35/15)

Reports per-job and macro-averaged Precision@K and NDCG@K (default K=5).

Usage (from ml-service/ directory):
    .\.venv\Scripts\python.exe -m eval.evaluate --csv eval/my_labels.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import math
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Sequence

from app.config import load_matching_config
from app.services.embedder import (
    build_candidate_embedding_text,
    build_job_embedding_text,
    cosine_similarity_clamped,
    embed_text,
)
from app.services.scorer import compute_match_score

REQUIRED_COLUMNS = (
    "job_id",
    "job_title",
    "job_description",
    "job_required_skills",
    "job_min_years",
    "candidate_id",
    "candidate_skills",
    "candidate_years",
    "candidate_experience_descriptions",
    "candidate_projects",
    "relevance",
)


class EvalDataError(ValueError):
    """Raised when the evaluation CSV is missing, empty, or contains invalid/missing labels."""


@dataclass
class LabeledPair:
    job_id: str
    job_title: str
    job_description: str
    job_required_skills: list[str]
    job_min_years: float
    candidate_id: str
    candidate_skills: list[str]
    candidate_years: float
    candidate_experience: list[dict]
    candidate_projects: list[dict]
    relevance: float


def _split_list(raw: str) -> list[str]:
    """Split semicolon- or comma-separated list fields cleanly."""
    if not raw or not raw.strip():
        return []
    sep = ";" if ";" in raw else ","
    return [item.strip() for item in raw.split(sep) if item.strip()]


def _parse_experience_descriptions(raw: str) -> list[dict]:
    if not raw or not raw.strip():
        return []
    return [
        {"description": chunk.strip()}
        for chunk in raw.split("||")
        if chunk.strip()
    ]


def _parse_projects(raw: str) -> list[dict]:
    """
    Parse optional projects separated by '||'.
    Each item can be plain text description or 'Title :: Description :: tech1;tech2'.
    """
    if not raw or not raw.strip():
        return []
    projects: list[dict] = []
    for chunk in raw.split("||"):
        text = chunk.strip()
        if not text:
            continue
        if "::" in text:
            parts = [p.strip() for p in text.split("::")]
            projects.append(
                {
                    "title": parts[0] if len(parts) > 0 else "",
                    "description": parts[1] if len(parts) > 1 else "",
                    "technologies": _split_list(parts[2]) if len(parts) > 2 else [],
                }
            )
        else:
            projects.append({"title": "", "description": text, "technologies": []})
    return projects


def _parse_float(raw: str, field_name: str, row_num: int, *, allow_blank: bool = False) -> float:
    text = (raw or "").strip()
    if text == "":
        if allow_blank:
            return 0.0
        raise EvalDataError(
            f"Row {row_num}: '{field_name}' is empty. Every row must be labeled by hand before evaluation."
        )
    try:
        value = float(text)
    except ValueError as exc:
        raise EvalDataError(
            f"Row {row_num}: '{field_name}' must be numeric, got {raw!r}."
        ) from exc
    if value < 0:
        raise EvalDataError(
            f"Row {row_num}: '{field_name}' cannot be negative, got {value}."
        )
    return value


def load_labeled_csv(csv_path: Path) -> list[LabeledPair]:
    """Load and strictly validate a hand-labeled resume-job CSV file."""
    if not csv_path.exists():
        raise EvalDataError(f"CSV file not found: {csv_path}")

    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames:
            raise EvalDataError("CSV file has no header row.")

        missing_cols = [c for c in REQUIRED_COLUMNS if c not in reader.fieldnames]
        if missing_cols:
            raise EvalDataError(
                f"CSV is missing required columns: {', '.join(missing_cols)}"
            )

        pairs: list[LabeledPair] = []
        seen_keys: set[tuple[str, str]] = set()

        for row_num, row in enumerate(reader, start=2):
            job_id = (row.get("job_id") or "").strip()
            candidate_id = (row.get("candidate_id") or "").strip()

            if not job_id or not candidate_id:
                raise EvalDataError(
                    f"Row {row_num}: 'job_id' and 'candidate_id' are required."
                )

            key = (job_id, candidate_id)
            if key in seen_keys:
                raise EvalDataError(
                    f"Row {row_num}: duplicate pair (job_id={job_id!r}, candidate_id={candidate_id!r})."
                )
            seen_keys.add(key)

            relevance = _parse_float(
                row.get("relevance") or "", "relevance", row_num, allow_blank=False
            )
            job_min_years = _parse_float(
                row.get("job_min_years") or "", "job_min_years", row_num, allow_blank=True
            )
            candidate_years = _parse_float(
                row.get("candidate_years") or "", "candidate_years", row_num, allow_blank=True
            )

            pairs.append(
                LabeledPair(
                    job_id=job_id,
                    job_title=(row.get("job_title") or "").strip(),
                    job_description=(row.get("job_description") or "").strip(),
                    job_required_skills=_split_list(row.get("job_required_skills") or ""),
                    job_min_years=job_min_years,
                    candidate_id=candidate_id,
                    candidate_skills=_split_list(row.get("candidate_skills") or ""),
                    candidate_years=candidate_years,
                    candidate_experience=_parse_experience_descriptions(
                        row.get("candidate_experience_descriptions") or ""
                    ),
                    candidate_projects=_parse_projects(row.get("candidate_projects") or ""),
                    relevance=relevance,
                )
            )

    if not pairs:
        raise EvalDataError(
            "CSV contains headers only (0 labeled rows). Add your hand-labeled resume-job pairs and re-run."
        )

    return pairs


def precision_at_k(relevances: Sequence[float], k: int, threshold: float) -> float:
    """
    Precision@K: fraction of the top-K ranked items with relevance >= threshold.
    Uses standard IR denominator K.
    """
    if k <= 0:
        raise ValueError("k must be positive")
    top_k = list(relevances)[:k]
    hits = sum(1 for r in top_k if r >= threshold)
    return hits / k


def dcg_at_k(relevances: Sequence[float], k: int) -> float:
    """Graded DCG@K = sum_{i=1..min(K,n)} (2^rel_i - 1) / log2(i + 1)."""
    if k <= 0:
        raise ValueError("k must be positive")
    total = 0.0
    for idx, rel in enumerate(list(relevances)[:k], start=1):
        gain = (2.0 ** rel) - 1.0
        total += gain / math.log2(idx + 1)
    return total


def ndcg_at_k(relevances: Sequence[float], k: int) -> float | None:
    """
    NDCG@K = DCG@K / IDCG@K.
    Returns None when IDCG@K == 0 (no relevant items exist for that job).
    """
    ideal_sorted = sorted(relevances, reverse=True)
    idcg = dcg_at_k(ideal_sorted, k)
    if idcg == 0.0:
        return None
    return dcg_at_k(relevances, k) / idcg


def evaluate_pairs(
    pairs: Sequence[LabeledPair],
    *,
    k: int = 5,
    relevant_threshold: float = 1.0,
    embed_fn: Callable[[str], list[float]] = embed_text,
) -> dict:
    """
    Score every pair with keyword_only, embedding_only, and combined methods,
    then compute per-job and macro-averaged Precision@K and NDCG@K.
    """
    if not pairs:
        raise EvalDataError("No labeled pairs supplied.")

    config = load_matching_config()
    grouped: dict[str, list[LabeledPair]] = defaultdict(list)
    for pair in pairs:
        grouped[pair.job_id].append(pair)

    job_vec_cache: dict[str, list[float]] = {}
    cand_vec_cache: dict[str, list[float]] = {}

    def get_job_vec(p: LabeledPair) -> list[float]:
        text = build_job_embedding_text(p.job_title, p.job_description, p.job_required_skills)
        if text not in job_vec_cache:
            job_vec_cache[text] = embed_fn(text) if text else []
        return job_vec_cache[text]

    def get_cand_vec(p: LabeledPair) -> list[float]:
        text = build_candidate_embedding_text(
            p.candidate_skills, p.candidate_experience, p.candidate_projects
        )
        if text not in cand_vec_cache:
            cand_vec_cache[text] = embed_fn(text) if text else []
        return cand_vec_cache[text]

    methods = ("keyword_only", "embedding_only", "combined")
    per_method_jobs: dict[str, list[dict]] = {m: [] for m in methods}

    for job_id, job_pairs in grouped.items():
        scored_rows: list[dict] = []
        for p in job_pairs:
            job_vec = get_job_vec(p)
            cand_vec = get_cand_vec(p)

            combined = compute_match_score(
                candidate_skills=p.candidate_skills,
                required_skills=p.job_required_skills,
                candidate_years=p.candidate_years,
                min_required_years=p.job_min_years,
                candidate_embedding=cand_vec,
                job_embedding=job_vec,
            )

            keyword_score = combined["components"]["skillOverlap"]["score"]
            embedding_score = cosine_similarity_clamped(cand_vec, job_vec) * 100.0

            scored_rows.append(
                {
                    "candidate_id": p.candidate_id,
                    "relevance": p.relevance,
                    "keyword_only": keyword_score,
                    "embedding_only": embedding_score,
                    "combined": combined["totalScore"],
                }
            )

        for method in methods:
            # Deterministic tie-breaker by candidate_id so order never depends on input shuffle
            ranked = sorted(
                scored_rows,
                key=lambda r: (-r[method], r["candidate_id"]),
            )
            rels = [r["relevance"] for r in ranked]
            p_at_k = precision_at_k(rels, k=k, threshold=relevant_threshold)
            n_at_k = ndcg_at_k(rels, k=k)
            per_method_jobs[method].append(
                {
                    "job_id": job_id,
                    "num_candidates": len(ranked),
                    "num_relevant": sum(1 for r in rels if r >= relevant_threshold),
                    f"precision_at_{k}": round(p_at_k, 4),
                    f"ndcg_at_{k}": round(n_at_k, 4) if n_at_k is not None else None,
                    "top_k_candidates": [
                        {
                            "candidate_id": r["candidate_id"],
                            "score": round(r[method], 2),
                            "relevance": r["relevance"],
                        }
                        for r in ranked[:k]
                    ],
                }
            )

    summary: dict[str, dict] = {}
    for method in methods:
        job_entries = per_method_jobs[method]
        p_vals = [e[f"precision_at_{k}"] for e in job_entries]
        n_vals = [e[f"ndcg_at_{k}"] for e in job_entries if e[f"ndcg_at_{k}"] is not None]
        summary[method] = {
            f"mean_precision_at_{k}": round(sum(p_vals) / len(p_vals), 4) if p_vals else 0.0,
            f"mean_ndcg_at_{k}": round(sum(n_vals) / len(n_vals), 4) if n_vals else None,
            "jobs_evaluated_precision": len(p_vals),
            "jobs_evaluated_ndcg": len(n_vals),
        }

    return {
        "k": k,
        "relevant_threshold": relevant_threshold,
        "total_pairs": len(pairs),
        "total_jobs": len(grouped),
        "weights_config": config["weights"],
        "embedding_model": config["embeddingModel"],
        "summary": summary,
        "per_job": per_method_jobs,
    }


def _format_table(report: dict) -> str:
    k = report["k"]
    p_key = f"mean_precision_at_{k}"
    n_key = f"mean_ndcg_at_{k}"

    lines = [
        "",
        "TalentLens Ranking Evaluation",
        "=" * 64,
        f"Pairs: {report['total_pairs']} | Jobs: {report['total_jobs']} | K={k} | Relevant >= {report['relevant_threshold']:g}",
        f"Combined weights: {report['weights_config']} | Model: {report['embedding_model']}",
        "",
        f"{'Method':<18} {f'Precision@{k}':>14} {f'NDCG@{k}':>14} {'Jobs (NDCG)':>14}",
        "-" * 64,
    ]

    for method in ("keyword_only", "embedding_only", "combined"):
        stats = report["summary"][method]
        ndcg_str = f"{stats[n_key]:.4f}" if stats[n_key] is not None else "N/A"
        lines.append(
            f"{method:<18} {stats[p_key]:>14.4f} {ndcg_str:>14} {stats['jobs_evaluated_ndcg']:>14}"
        )

    lines.append("-" * 64)
    lines.append("")
    lines.append("Notes:")
    lines.append("  - Precision@K divides by K (standard IR definition). Jobs with < K candidates")
    lines.append("    have a lower ceiling; aim for >= K labeled candidates per job.")
    lines.append("  - NDCG@K returns N/A for jobs where every candidate has relevance = 0.")
    lines.append("  - Embeddings use ONLY skills, experience descriptions, and projects.")
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Evaluate TalentLens keyword-only, embedding-only, and combined scoring on a hand-labeled CSV."
    )
    parser.add_argument(
        "--csv",
        required=True,
        type=Path,
        help="Path to your hand-labeled CSV file (see eval/eval_template.csv).",
    )
    parser.add_argument(
        "--k",
        type=int,
        default=5,
        help="Ranking cutoff K for Precision@K and NDCG@K (default: 5).",
    )
    parser.add_argument(
        "--relevant-threshold",
        type=float,
        default=1.0,
        help="Minimum relevance label counted as relevant for Precision@K (default: 1.0 for 0/1 or use 2.0 for 0-3 scale).",
    )
    parser.add_argument(
        "--output-json",
        type=Path,
        default=None,
        help="Optional path to save the full per-job JSON report.",
    )
    args = parser.parse_args()

    try:
        pairs = load_labeled_csv(args.csv)
        report = evaluate_pairs(
            pairs,
            k=args.k,
            relevant_threshold=args.relevant_threshold,
        )
    except EvalDataError as exc:
        print(f"ERROR: {exc}")
        return 1

    print(_format_table(report))

    if args.output_json:
        args.output_json.parent.mkdir(parents=True, exist_ok=True)
        with args.output_json.open("w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
        print(f"Saved full per-job report to: {args.output_json}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
