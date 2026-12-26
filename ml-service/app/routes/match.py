from fastapi import APIRouter

from app.config import load_matching_config
from app.schemas import (
    CandidateEmbedRequest,
    EmbedResponse,
    JobEmbedRequest,
    MatchRequest,
    MatchResponse,
)
from app.services.embedder import (
    build_candidate_embedding_text,
    build_job_embedding_text,
    embed_text,
)
from app.services.scorer import compute_match_score

router = APIRouter()


@router.post("/embed-candidate", response_model=EmbedResponse)
def embed_candidate(payload: CandidateEmbedRequest) -> EmbedResponse:
    text = build_candidate_embedding_text(
        skills=payload.skills,
        experience=[item.model_dump() for item in payload.experience],
        projects=[item.model_dump() for item in payload.projects],
    )
    vec = embed_text(text) if text else []
    return EmbedResponse(
        embedding=vec,
        modelName=load_matching_config()["embeddingModel"],
        textLength=len(text),
    )


@router.post("/embed-job", response_model=EmbedResponse)
def embed_job(payload: JobEmbedRequest) -> EmbedResponse:
    text = build_job_embedding_text(
        title=payload.title,
        description=payload.description,
        required_skills=payload.requiredSkills,
    )
    vec = embed_text(text) if text else []
    return EmbedResponse(
        embedding=vec,
        modelName=load_matching_config()["embeddingModel"],
        textLength=len(text),
    )


@router.post("/match", response_model=MatchResponse)
def match_candidate_to_job(payload: MatchRequest) -> MatchResponse:
    cand_vec = payload.candidate.embedding
    job_vec = payload.job.embedding

    if not cand_vec:
        cand_text = build_candidate_embedding_text(
            skills=payload.candidate.skills,
            experience=[item.model_dump() for item in payload.candidate.experience],
            projects=[item.model_dump() for item in payload.candidate.projects],
        )
        cand_vec = embed_text(cand_text) if cand_text else []

    if not job_vec:
        job_text = build_job_embedding_text(
            title=payload.job.title,
            description=payload.job.description,
            required_skills=payload.job.requiredSkills,
        )
        job_vec = embed_text(job_text) if job_text else []

    result = compute_match_score(
        candidate_skills=payload.candidate.skills,
        required_skills=payload.job.requiredSkills,
        candidate_years=payload.candidate.yearsOfExperience,
        min_required_years=payload.job.minYearsExperience,
        candidate_embedding=cand_vec,
        job_embedding=job_vec,
    )

    return MatchResponse(
        **result,
        candidateEmbedding=list(cand_vec) if payload.returnEmbeddings else None,
        jobEmbedding=list(job_vec) if payload.returnEmbeddings else None,
    )
