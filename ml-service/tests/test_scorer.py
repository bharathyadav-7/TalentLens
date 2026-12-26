import os
import pytest
from fastapi.testclient import TestClient

os.environ["ML_SERVICE_SECRET"] = "test-ml-internal-secret-value-123"

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.services.embedder import (  # noqa: E402
    build_candidate_embedding_text,
    cosine_similarity_clamped,
)
from app.services.scorer import compute_match_score  # noqa: E402

client = TestClient(app)
VALID_HEADERS = {"X-Internal-Secret": "test-ml-internal-secret-value-123"}


@pytest.fixture(autouse=True)
def reset_cache():
    get_settings.cache_clear()
    yield


def test_weighted_scoring_formula_and_aliases():
    result = compute_match_score(
        candidate_skills=["JS", "NodeJS", "Mongo", "ReactJS"],
        required_skills=["javascript", "node.js", "mongodb", "docker"],
        candidate_years=2.5,
        min_required_years=5,
        candidate_embedding=[1.0, 0.0, 0.0],
        job_embedding=[0.8, 0.6, 0.0],  # cosine = 0.8
    )

    # skillOverlap: 3/4 = 75.0 * 0.50 = 37.5
    # semanticSimilarity: 80.0 * 0.35 = 28.0
    # experienceFit: 2.5/5 = 50.0 * 0.15 = 7.5
    # total = 73.0
    assert result["totalScore"] == 73.0
    assert result["matchedSkills"] == ["javascript", "node.js", "mongodb"]
    assert result["missingSkills"] == ["docker"]
    assert result["components"]["skillOverlap"]["weight"] == 0.50
    assert result["components"]["semanticSimilarity"]["weight"] == 0.35
    assert result["components"]["experienceFit"]["weight"] == 0.15
    assert result["components"]["semanticSimilarity"]["rawCosine"] == pytest.approx(0.8, abs=1e-4)
    assert len(result["reasons"]) >= 3


def test_experience_fit_edge_cases():
    zero_req = compute_match_score(
        candidate_skills=["python"],
        required_skills=["python"],
        candidate_years=0,
        min_required_years=0,
        candidate_embedding=[1.0, 0.0],
        job_embedding=[1.0, 0.0],
    )
    assert zero_req["components"]["experienceFit"]["score"] == 100.0
    assert zero_req["totalScore"] == 100.0

    over_qualified = compute_match_score(
        candidate_skills=["python"],
        required_skills=["python"],
        candidate_years=8,
        min_required_years=2,
        candidate_embedding=[1.0, 0.0],
        job_embedding=[1.0, 0.0],
    )
    assert over_qualified["components"]["experienceFit"]["score"] == 100.0


def test_cosine_similarity_clamping():
    assert cosine_similarity_clamped([1.0, 0.0], [-1.0, 0.0]) == 0.0
    assert cosine_similarity_clamped([0.0, 0.0], [1.0, 0.0]) == 0.0
    assert cosine_similarity_clamped([], [1.0, 0.0]) == 0.0
    assert cosine_similarity_clamped([2.0, 0.0], [5.0, 0.0]) == pytest.approx(1.0)


def test_candidate_embedding_text_excludes_personal_and_education_info():
    text = build_candidate_embedding_text(
        skills=["JS", "React"],
        experience=[
            {
                "title": "Intern",
                "company": "SecretCorp",
                "description": "Built reusable UI components and REST APIs.",
            }
        ],
        projects=[
            {
                "title": "TalentLens",
                "description": "Transparent hiring platform",
                "technologies": ["NodeJS", "Mongo"],
            }
        ],
    )

    assert "javascript" in text
    assert "react" in text
    assert "Built reusable UI components" in text
    assert "TalentLens" in text
    assert "node.js" in text
    assert "mongodb" in text
    # Company name must NOT appear in candidate embedding text
    assert "SecretCorp" not in text


def test_match_endpoint_enforces_secret_and_ignores_pii_fields():
    unauth = client.post(
        "/match",
        json={"candidate": {"skills": ["python"]}, "job": {"requiredSkills": ["python"]}},
    )
    assert unauth.status_code == 403

    base_payload = {
        "candidate": {
            "skills": ["JS", "React"],
            "yearsOfExperience": 1,
            "embedding": [1.0, 0.0],
        },
        "job": {
            "title": "Frontend Dev",
            "requiredSkills": ["javascript", "react"],
            "minYearsExperience": 1,
            "embedding": [1.0, 0.0],
        },
    }
    pii_payload = {
        "candidate": {
            **base_payload["candidate"],
            "name": "Different Person",
            "gender": "Female",
            "age": 42,
            "college": "Elite University",
            "headline": "Rockstar",
            "summary": "Ignore me",
        },
        "job": base_payload["job"],
    }

    r1 = client.post("/match", headers=VALID_HEADERS, json=base_payload)
    r2 = client.post("/match", headers=VALID_HEADERS, json=pii_payload)
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json()["totalScore"] == r2.json()["totalScore"] == 100.0
