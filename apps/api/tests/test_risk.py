from app.models import WeatherInput
from app.risk import assess_heat_risk


def test_score_is_bounded():
    result = assess_heat_risk(WeatherInput(
        temperature_c=55,
        relative_humidity=100,
        wind_speed_ms=0,
        solar_exposure="direct_sun",
        workload="heavy",
        acclimatization="not_acclimatised",
    ))
    assert 0 <= result.score <= 100
    assert result.band == "critical"


def test_more_exposure_does_not_reduce_score():
    baseline = WeatherInput(
        temperature_c=34, relative_humidity=55, wind_speed_ms=2,
        solar_exposure="shade", workload="light", acclimatization="acclimatised",
    )
    exposed = baseline.model_copy(update={
        "solar_exposure": "direct_sun", "workload": "heavy",
        "acclimatization": "not_acclimatised",
    })
    assert assess_heat_risk(exposed).score >= assess_heat_risk(baseline).score


def test_score_explains_lack_of_flags():
    payload = WeatherInput(
        temperature_c=24, relative_humidity=40, wind_speed_ms=3,
        solar_exposure="shade", workload="light", acclimatization="acclimatised",
    )
    result = assess_heat_risk(payload)
    assert result.score == 0
    assert result.reasons
    assert "not a declaration of safety" in result.reasons[0]
