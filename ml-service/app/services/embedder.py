from functools import lru_cache
from typing import Sequence

import numpy as np

from app.config import load_matching_config
from app.services.skill_normalizer import normalize_skills


def build_candidate_embedding_text(
    skills: Sequence[str],
    experience: Sequence[dict],
    projects: Sequence[dict],
) -> str:
    """
    Build embedding text strictly from job-relevant, bias-free fields:
    - skills (canonical)
    - experience[].description (NO company name, NO dates, NO personal info)
    - projects (title, description, technologies)

    Name, contact details, college/education, headline, summary, gender, age,
    photo, and address are intentionally NEVER accepted or included here.
    """
    parts: list[str] = []

    norm_skills = normalize_skills(list(skills or []))
    if norm_skills:
        parts.append(f"Skills: {', '.join(norm_skills)}")

    exp_descriptions: list[str] = []
    for item in experience or []:
        desc = str(item.get("description", "")).strip()
        if desc:
            exp_descriptions.append(desc)
    if exp_descriptions:
        parts.append("Experience: " + " | ".join(exp_descriptions))

    project_chunks: list[str] = []
    for item in projects or []:
        title = str(item.get("title", "")).strip()
        desc = str(item.get("description", "")).strip()
        techs = normalize_skills(list(item.get("technologies") or []))
        segments = []
        if title:
            segments.append(title)
        if desc:
            segments.append(desc)
        if techs:
            segments.append(f"Technologies: {', '.join(techs)}")
        if segments:
            project_chunks.append(" - ".join(segments))
    if project_chunks:
        parts.append("Projects: " + " | ".join(project_chunks))

    return "\n".join(parts).strip()


def build_job_embedding_text(
    title: str,
    description: str,
    required_skills: Sequence[str],
) -> str:
    """Build embedding text for a job from title, description, and required skills."""
    parts: list[str] = []

    clean_title = (title or "").strip()
    if clean_title:
        parts.append(f"Role: {clean_title}")

    norm_skills = normalize_skills(list(required_skills or []))
    if norm_skills:
        parts.append(f"Required Skills: {', '.join(norm_skills)}")

    clean_desc = (description or "").strip()
    if clean_desc:
        parts.append(f"Description: {clean_desc}")

    return "\n".join(parts).strip()


@lru_cache(maxsize=1)
def _get_model():
    from fastembed import TextEmbedding

    model_name = load_matching_config()["embeddingModel"]
    return TextEmbedding(model_name=model_name)


def embed_text(text: str) -> list[float]:
    """Generate a single normalized embedding vector using FastEmbed."""
    cleaned = (text or "").strip()
    if not cleaned:
        return []
    model = _get_model()
    vec = next(iter(model.embed([cleaned])))
    return [float(x) for x in vec]


def cosine_similarity_clamped(
    vec_a: Sequence[float] | None,
    vec_b: Sequence[float] | None,
) -> float:
    """Return cosine similarity clamped to [0.0, 1.0]. Returns 0.0 if missing/zero."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0

    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)
    norm_a = float(np.linalg.norm(a))
    norm_b = float(np.linalg.norm(b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0

    raw = float(np.dot(a, b) / (norm_a * norm_b))
    return max(0.0, min(1.0, raw))
