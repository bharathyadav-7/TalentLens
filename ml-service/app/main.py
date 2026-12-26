import hmac
from fastapi import Depends, FastAPI, Header, HTTPException, status

from app.config import get_settings, load_matching_config
from app.routes import match, resume

app = FastAPI(
    title="TalentLens ML Service",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


def verify_internal_secret(
    x_internal_secret: str | None = Header(default=None, alias="X-Internal-Secret"),
) -> None:
    expected = get_settings().require_secret()
    if not x_internal_secret or not hmac.compare_digest(x_internal_secret, expected):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: invalid internal service secret",
        )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "talentlens-ml"}


@app.get("/internal/ping", dependencies=[Depends(verify_internal_secret)])
def internal_ping() -> dict[str, str]:
    return {"status": "ok", "message": "Internal secret verified"}


@app.get("/internal/matching-config", dependencies=[Depends(verify_internal_secret)])
def get_matching_config() -> dict:
    return load_matching_config()


app.include_router(
    resume.router,
    dependencies=[Depends(verify_internal_secret)],
)

app.include_router(
    match.router,
    dependencies=[Depends(verify_internal_secret)],
)
