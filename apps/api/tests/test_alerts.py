from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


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
