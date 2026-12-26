from typing import Sequence

from app.config import load_matching_config
from app.services.embedder import cosine_similarity_clamped
from app.services.skill_normalizer import normalize_skills


def _describe_cosine(raw_cosine: float) -> str:
    if raw_cosine >= 0.78:
        return "Strong semantic alignment with job description"
    if raw_cosine >= 0.58:
        return "Moderate semantic alignment with job description"
    if raw_cosine >= 0.35:
        return "Partial semantic alignment with job description"
    return "Low semantic alignment with job description"


def compute_match_score(
    *,
    candidate_skills: Sequence[str],
    required_skills: Sequence[str],
    candidate_years: float,
    min_required_years: float,
    candidate_embedding: Sequence[float] | None,
    job_embedding: Sequence[float] | None,
) -> dict:
    """
    Transparent, explainable scoring engine.
    Weights come strictly from matching_config.json (single source of truth).
    """
    config = load_matching_config()
    weights = config["weights"]
    w_skill = float(weights["skillOverlap"])
    w_sem = float(weights["semanticSimilarity"])
    w_exp = float(weights["experienceFit"])

    norm_cand = set(normalize_skills(list(candidate_skills or [])))
    norm_req = normalize_skills(list(required_skills or []))

    matched_skills = [s for s in norm_req if s in norm_cand]
    missing_skills = [s for s in norm_req if s not in norm_cand]

    # 1. Required-skill overlap (50%)
    if len(norm_req) == 0:
        skill_score = 100.0
    else:
        skill_score = (len(matched_skills) / len(norm_req)) * 100.0

    # 2. Embedding cosine similarity (35%), clamped to [0, 1]
    raw_cosine = cosine_similarity_clamped(candidate_embedding, job_embedding)
    semantic_score = raw_cosine * 100.0

    # 3. Experience fit (15%): linear ramp, 100 when minYears == 0
    cand_years = max(0.0, float(candidate_years or 0.0))
    req_years = max(0.0, float(min_required_years or 0.0))
    if req_years == 0.0:
        experience_score = 100.0
    else:
        experience_score = min(100.0, (cand_years / req_years) * 100.0)

    skill_weighted = skill_score * w_skill
    semantic_weighted = semantic_score * w_sem
    experience_weighted = experience_score * w_exp
    total_score = round(skill_weighted + semantic_weighted + experience_weighted, 1)
    total_score = max(0.0, min(100.0, total_score))

    reasons: list[str] = []
    if len(norm_req) == 0:
        reasons.append("No required skills specified for this role (100% skill fit)")
    else:
        reasons.append(
            f"Matched {len(matched_skills)} of {len(norm_req)} required skills ({skill_score:.0f}%)"
        )
    if missing_skills:
        preview = ", ".join(missing_skills[:4])
        extra = f" +{len(missing_skills) - 4} more" if len(missing_skills) > 4 else ""
        reasons.append(f"Missing required skills: {preview}{extra}")
    reasons.append(f"{_describe_cosine(raw_cosine)} (cosine {raw_cosine:.2f})")
    if req_years == 0.0:
        reasons.append("No minimum experience required (100% experience fit)")
    else:
        reasons.append(
            f"{cand_years:g} yrs experience vs {req_years:g} yrs required ({experience_score:.0f}% fit)"
        )

    return {
        "totalScore": total_score,
        "components": {
            "skillOverlap": {
                "score": round(skill_score, 1),
                "weight": w_skill,
                "weighted": round(skill_weighted, 1),
                "matchedCount": len(matched_skills),
                "requiredCount": len(norm_req),
            },
            "semanticSimilarity": {
                "score": round(semantic_score, 1),
                "weight": w_sem,
                "weighted": round(semantic_weighted, 1),
                "rawCosine": round(raw_cosine, 4),
            },
            "experienceFit": {
                "score": round(experience_score, 1),
                "weight": w_exp,
                "weighted": round(experience_weighted, 1),
                "candidateYears": cand_years,
                "minRequiredYears": req_years,
            },
        },
        "matchedSkills": matched_skills,
        "missingSkills": missing_skills,
        "reasons": reasons,
        "modelName": config["embeddingModel"],
        "weightsVersion": config["version"],
    }
