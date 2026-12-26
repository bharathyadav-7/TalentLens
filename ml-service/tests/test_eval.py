import math
from pathlib import Path

import pytest

from eval.evaluate import (
    EvalDataError,
    REQUIRED_COLUMNS,
    dcg_at_k,
    evaluate_pairs,
    load_labeled_csv,
    ndcg_at_k,
    precision_at_k,
)

TEMPLATE_PATH = Path(__file__).resolve().parent.parent / "eval" / "eval_template.csv"


def test_precision_at_k_math():
    assert precision_at_k([1, 0, 1, 1, 0], k=5, threshold=1.0) == pytest.approx(0.6)
    assert precision_at_k([3, 2, 1, 0, 0], k=5, threshold=2.0) == pytest.approx(0.4)
    # Standard denominator is K even when fewer than K candidates exist
    assert precision_at_k([1, 1], k=5, threshold=1.0) == pytest.approx(0.4)


def test_dcg_and_ndcg_at_k_math():
    # Perfect ordering yields NDCG@5 = 1.0
    assert ndcg_at_k([3, 2, 1, 0, 0], k=5) == pytest.approx(1.0)

    # All-zero relevance yields None (avoid division by zero)
    assert ndcg_at_k([0, 0, 0, 0, 0], k=5) is None

    # Exact manual check for [0, 3] with K=2
    expected_dcg = (2**0 - 1) / math.log2(2) + (2**3 - 1) / math.log2(3)
    expected_idcg = (2**3 - 1) / math.log2(2) + (2**0 - 1) / math.log2(3)
    assert dcg_at_k([0, 3], k=2) == pytest.approx(expected_dcg)
    assert ndcg_at_k([0, 3], k=2) == pytest.approx(expected_dcg / expected_idcg)


def test_template_csv_has_headers_only_and_is_rejected_until_labeled():
    with pytest.raises(EvalDataError, match="headers only"):
        load_labeled_csv(TEMPLATE_PATH)


def test_load_csv_rejects_missing_label_and_duplicates(tmp_path: Path):
    header = ",".join(REQUIRED_COLUMNS)

    # Blank relevance label
    blank_csv = tmp_path / "blank_label.csv"
    blank_csv.write_text(
        f"{header}\nj1,Dev,Build APIs,python,1,c1,python,1,Built APIs,,\n",
        encoding="utf-8",
    )
    with pytest.raises(EvalDataError, match="'relevance' is empty"):
        load_labeled_csv(blank_csv)

    # Duplicate (job_id, candidate_id)
    dup_csv = tmp_path / "dup.csv"
    row = "j1,Dev,Build APIs,python,1,c1,python,1,Built APIs,,1"
    dup_csv.write_text(f"{header}\n{row}\n{row}\n", encoding="utf-8")
    with pytest.raises(EvalDataError, match="duplicate pair"):
        load_labeled_csv(dup_csv)

    # Negative relevance
    neg_csv = tmp_path / "neg.csv"
    neg_csv.write_text(
        f"{header}\nj1,Dev,Build APIs,python,1,c1,python,1,Built APIs,,-1\n",
        encoding="utf-8",
    )
    with pytest.raises(EvalDataError, match="cannot be negative"):
        load_labeled_csv(neg_csv)

    # Missing required column
    bad_header = tmp_path / "bad_header.csv"
    bad_header.write_text("job_id,candidate_id\nj1,c1\n", encoding="utf-8")
    with pytest.raises(EvalDataError, match="missing required columns"):
        load_labeled_csv(bad_header)


def test_evaluate_pairs_compares_all_three_methods_deterministically(tmp_path: Path):
    header = ",".join(REQUIRED_COLUMNS)
    # Minimal unit-test fixture solely to verify comparison logic (NOT real eval data)
    csv_file = tmp_path / "unit_fixture.csv"
    csv_file.write_text(
        "\n".join([
            header,
            'j1,Backend Dev,Python APIs,python;fastapi,2,c1,python;fastapi,2,Built Python FastAPI,API::desc::python;fastapi,3',
            'j1,Backend Dev,Python APIs,python;fastapi,2,c2,html;css,0,Static pages,,0',
        ]) + "\n",
        encoding="utf-8",
    )

    pairs = load_labeled_csv(csv_file)

    # Deterministic stub embedder strictly for unit testing (no model download in pytest)
    def stub_embed(text: str) -> list[float]:
        if "python" in text.lower() or "fastapi" in text.lower():
            return [1.0, 0.0]
        return [0.0, 1.0]

    report = evaluate_pairs(pairs, k=5, relevant_threshold=2.0, embed_fn=stub_embed)

    assert report["total_pairs"] == 2
    assert report["total_jobs"] == 1
    for method in ("keyword_only", "embedding_only", "combined"):
        stats = report["summary"][method]
        assert stats["mean_precision_at_5"] == pytest.approx(0.2)  # 1 hit / K=5
        assert stats["mean_ndcg_at_5"] == pytest.approx(1.0)
        assert report["per_job"][method][0]["top_k_candidates"][0]["candidate_id"] == "c1"
