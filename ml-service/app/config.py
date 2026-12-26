import json
import os
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv

APP_DIR = Path(__file__).resolve().parent
BASE_DIR = APP_DIR.parent

load_dotenv(BASE_DIR / ".env")


class Settings:
    def __init__(self) -> None:
        self.ml_service_secret: str = os.getenv("ML_SERVICE_SECRET", "")
        self.ml_host: str = os.getenv("ML_HOST", "127.0.0.1")
        self.ml_port: int = int(os.getenv("ML_PORT", "8000"))

    def require_secret(self) -> str:
        if len(self.ml_service_secret) < 16:
            raise RuntimeError(
                "ML_SERVICE_SECRET must be set and at least 16 characters long."
            )
        return self.ml_service_secret


@lru_cache
def get_settings() -> Settings:
    return Settings()


@lru_cache
def load_matching_config() -> dict:
    config_path = APP_DIR / "matching_config.json"
    with config_path.open("r", encoding="utf-8") as f:
        config = json.load(f)

    weight_sum = sum(config["weights"].values())
    if abs(weight_sum - 1.0) > 1e-6:
        raise ValueError(f"Matching weights must sum to 1.0, got {weight_sum}")

    return config


@lru_cache
def load_skill_aliases() -> dict[str, str]:
    alias_path = APP_DIR / "skill_aliases.json"
    with alias_path.open("r", encoding="utf-8") as f:
        raw = json.load(f)
    return {k.strip().lower(): v.strip().lower() for k, v in raw.items()}


@lru_cache
def load_skills_catalog() -> list[str]:
    catalog_path = APP_DIR / "skills_catalog.json"
    with catalog_path.open("r", encoding="utf-8") as f:
        return [s.strip().lower() for s in json.load(f)]
