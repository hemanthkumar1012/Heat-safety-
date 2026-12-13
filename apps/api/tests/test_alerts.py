import pytest
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_demo_repository():
    # Each test receives a clean in-memory adapter to avoid order-dependent state.
    app.state.repository.__init__()


def test_health_includes_request_context_headers():
    response = client.get("/health", headers={"X-Request-ID": "support-trace-1"})
    assert response.status_code == 200
    assert response.headers["x-request-id"] == "support-trace-1"
    assert float(response.headers["x-response-time-ms"]) >= 0


def test_alert_can_be_acknowledged():
    response = client.post("/api/v1/alerts/alert-chennai/acknowledge", json={"acknowledged_by": "Test supervisor"})
    assert response.status_code == 200
    assert response.json()["acknowledged"] is True
    assert response.json()["acknowledged_by"] == "Test supervisor"


def test_protective_action_can_be_completed():
    response = client.patch(
        "/api/v1/alerts/alert-punganur/actions/action-p3",
        json={"status": "completed", "notes": "Team briefing logged."},
    )
    assert response.status_code == 200
    action = next(item for item in response.json()["actions"] if item["id"] == "action-p3")
    assert action["status"] == "completed"


def test_guidance_is_available_in_telugu():
    response = client.post("/api/v1/guidance", json={"language": "te", "band": "high"})
    assert response.status_code == 200
    assert response.json()["language"] == "te"
    assert response.json()["message"]


def test_shift_can_be_planned():
    response = client.post("/api/v1/shifts", json={
        "worksite_id": "site-punganur-01", "starts_at": "2026-12-14T06:00:00+05:30", "ends_at": "2026-12-14T10:00:00+05:30",
        "workload": "heavy", "solar_exposure": "mixed", "note": "Pilot team",
    })
    assert response.status_code == 201
    assert response.json()["status"] == "planned"


def test_shift_rejects_naive_timestamps():
    response = client.post("/api/v1/shifts", json={
        "worksite_id": "site-punganur-01", "starts_at": "2026-12-14T06:00:00",
        "ends_at": "2026-12-14T10:00:00+05:30", "workload": "heavy",
    })
    assert response.status_code == 422


def test_shift_rejects_end_before_start():
    response = client.post("/api/v1/shifts", json={
        "worksite_id": "site-punganur-01", "starts_at": "2026-12-14T10:00:00+05:30",
        "ends_at": "2026-12-14T06:00:00+05:30", "workload": "heavy",
    })
    assert response.status_code == 422


def test_weather_wind_conversion_preserves_missing_values():
    from app.weather import _wind_kmh_to_ms
    assert _wind_kmh_to_ms(None) is None
    assert _wind_kmh_to_ms(36) == 10.0
