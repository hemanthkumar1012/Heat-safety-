from functools import lru_cache
import os
from pydantic import BaseModel, Field


class Settings(BaseModel):
    app_name: str = "HeatSafe India API"
    environment: str = Field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    api_prefix: str = "/api/v1"
    cors_origins: list[str] = Field(default_factory=lambda: [item.strip() for item in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if item.strip()])
    open_meteo_base_url: str = Field(default_factory=lambda: os.getenv("OPEN_METEO_BASE_URL", "https://api.open-meteo.com/v1/forecast"))
    weather_timeout_seconds: float = Field(default_factory=lambda: float(os.getenv("WEATHER_TIMEOUT_SECONDS", "12")))


@lru_cache
def get_settings() -> Settings:
    return Settings()
