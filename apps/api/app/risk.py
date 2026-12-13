"""Transparent screening heuristic. Not a WBGT model or safe-work threshold."""
from .models import WeatherInput, RiskResult

SOLAR_POINTS = {"shade": 0, "mixed": 9, "direct_sun": 18}
WORK_POINTS = {"light": 0, "moderate": 8, "heavy": 16}
ACCLIMATIZATION_POINTS = {
    "acclimatised": 0,
    "unknown": 6,
    "not_acclimatised": 12,
}


def assess_heat_risk(data: WeatherInput) -> RiskResult:
    """Return an explainable 0–100 prioritisation score.

    Coefficients are deliberately simple and must be validated and replaced
    by occupational-health-reviewed logic before any real-world deployment.
    """
    score = 0
    reasons: list[str] = []

    # Temperature contribution (0–32).
    temp_points = max(0.0, min(32.0, (data.temperature_c - 24.0) * 1.6))
    score += round(temp_points)
    if data.temperature_c >= 32:
        reasons.append("Air temperature is elevated; review outdoor exposure.")

    # Humidity contribution (0–20).
    humidity_points = max(0.0, min(20.0, (data.relative_humidity - 40.0) * 0.33))
    score += round(humidity_points)
    if data.relative_humidity >= 65:
        reasons.append("High humidity may reduce evaporative cooling.")

    # Low wind contribution (0–8).
    wind_points = max(0.0, min(8.0, (2.5 - data.wind_speed_ms) * 3.2))
    score += round(wind_points)
    if data.wind_speed_ms < 1.5:
        reasons.append("Low wind speed may limit convective cooling.")

    score += SOLAR_POINTS[data.solar_exposure]
    if data.solar_exposure == "direct_sun":
        reasons.append("Direct solar exposure increases radiant heat load.")

    score += WORK_POINTS[data.workload]
    if data.workload == "heavy":
        reasons.append("Heavy physical work increases metabolic heat production.")

    score += ACCLIMATIZATION_POINTS[data.acclimatization]
    if data.acclimatization != "acclimatised":
        reasons.append("Acclimatisation is unknown or incomplete; apply additional caution.")

    score = max(0, min(100, score))
    if score >= 75:
        band, headline = "critical", "Immediate supervisor review required"
    elif score >= 55:
        band, headline = "high", "High heat-safety attention"
    elif score >= 30:
        band, headline = "elevated", "Elevated heat-safety attention"
    else:
        band, headline = "routine", "Continue planned safety checks"

    actions = [
        "Ensure drinking water is accessible and workers can drink regularly.",
        "Confirm shaded or cooled recovery space is available.",
        "Review work intensity, exposure duration and rest arrangements.",
        "Use the site's approved heat-illness response and escalation procedure.",
    ]
    if band in {"high", "critical"}:
        actions.insert(0, "Supervisor: review whether the task or shift should be modified or postponed.")
    if band == "critical":
        actions.insert(0, "Escalate to the designated site safety lead immediately; do not rely on this score as clearance.")

    if not reasons:
        reasons.append("No single screening input crossed the model's explanatory flags; this is not a declaration of safety.")

    return RiskResult(
        score=score,
        band=band,
        headline=headline,
        reasons=reasons,
        actions=actions,
    )
