from typing import Literal
from pydantic import AwareDatetime, BaseModel, Field, ConfigDict, model_validator


class WeatherInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    temperature_c: float = Field(ge=-20, le=65)
    relative_humidity: float = Field(ge=0, le=100)
    wind_speed_ms: float = Field(ge=0, le=40)
    solar_exposure: Literal["shade", "mixed", "direct_sun"] = "mixed"
    workload: Literal["light", "moderate", "heavy"] = "moderate"
    acclimatization: Literal["acclimatised", "unknown", "not_acclimatised"] = "unknown"


class RiskResult(BaseModel):
    score: int
    band: Literal["routine", "elevated", "high", "critical"]
    headline: str
    reasons: list[str]
    actions: list[str]
    methodology: str = "HeatSafe screening heuristic v1; not WBGT or medical advice."


class Site(BaseModel):
    id: str
    name: str
    district: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    work_type: Literal["construction", "agriculture", "delivery", "sanitation", "other"]
    worker_count: int = Field(ge=0, le=100000)


class AcknowledgeAlert(BaseModel):
    """Prototype payload. Production uses the authenticated supervisor identity."""
    acknowledged_by: str = Field(min_length=2, max_length=120)


class UpdateProtectiveAction(BaseModel):
    status: Literal["open", "in_progress", "completed", "waived"]
    notes: str | None = Field(default=None, max_length=500)


class ShiftPlanInput(BaseModel):
    worksite_id: str = Field(min_length=3, max_length=120)
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    workload: Literal["light", "moderate", "heavy"] = "moderate"
    solar_exposure: Literal["shade", "mixed", "direct_sun"] = "mixed"
    note: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_shift_window(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be later than starts_at")
        return self


class GuidanceRequest(BaseModel):
    language: Literal["en", "te", "hi"] = "en"
    band: Literal["routine", "elevated", "high", "critical"] = "elevated"
