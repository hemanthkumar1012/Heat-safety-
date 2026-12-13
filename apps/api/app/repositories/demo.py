from copy import deepcopy
from fastapi import HTTPException
from ..models import Site


class DemoRepository:
    """Stateful demo adapter with the same boundary as a persistent repository."""
    def __init__(self):
        self.sites = [
            Site(id="site-punganur-01", name="Punganur Demonstration Worksite", district="Chittoor", latitude=13.3667, longitude=78.5667, work_type="agriculture", worker_count=28),
            Site(id="site-tirupati-01", name="Tirupati Demonstration Worksite", district="Tirupati", latitude=13.6288, longitude=79.4192, work_type="construction", worker_count=42),
            Site(id="site-chennai-01", name="Chennai Demonstration Worksite", district="Chennai", latitude=13.0827, longitude=80.2707, work_type="delivery", worker_count=35),
        ]
        self.alerts = {
            "alert-punganur": {"id": "alert-punganur", "site_id": "site-punganur-01", "score": 68, "band": "high", "acknowledged": True, "acknowledged_by": "Demo supervisor", "actions": [{"id": "action-p1", "title": "Confirm drinking water availability", "status": "completed", "notes": "Water station checked."}, {"id": "action-p2", "title": "Confirm shaded recovery area", "status": "in_progress", "notes": "Canopy inspection underway."}, {"id": "action-p3", "title": "Brief field team on rest plan", "status": "open", "notes": None}]},
            "alert-tirupati": {"id": "alert-tirupati", "site_id": "site-tirupati-01", "score": 47, "band": "elevated", "acknowledged": True, "acknowledged_by": "Demo supervisor", "actions": [{"id": "action-t1", "title": "Review concrete-pour timing", "status": "open", "notes": None}]},
            "alert-chennai": {"id": "alert-chennai", "site_id": "site-chennai-01", "score": 81, "band": "critical", "acknowledged": False, "acknowledged_by": None, "actions": [{"id": "action-c1", "title": "Escalate to designated safety lead", "status": "open", "notes": None}, {"id": "action-c2", "title": "Modify high-exposure delivery routes", "status": "open", "notes": None}, {"id": "action-c3", "title": "Confirm water and recovery points", "status": "open", "notes": None}, {"id": "action-c4", "title": "Communicate local-language guidance", "status": "open", "notes": None}, {"id": "action-c5", "title": "Record supervisor review", "status": "open", "notes": None}]},
        }
        self.shifts = [{"id": "shift-001", "worksite_id": "site-punganur-01", "starts_at": "2026-12-13T06:00:00+05:30", "ends_at": "2026-12-13T11:00:00+05:30", "workload": "heavy", "solar_exposure": "mixed", "note": "Harvest team", "status": "planned"}, {"id": "shift-002", "worksite_id": "site-tirupati-01", "starts_at": "2026-12-13T07:00:00+05:30", "ends_at": "2026-12-13T12:00:00+05:30", "workload": "moderate", "solar_exposure": "direct_sun", "note": "Concrete crew", "status": "review"}]
        self.notifications: list[dict] = []

    def list_sites(self): return [site.model_dump() for site in self.sites]
    def list_alerts(self): return deepcopy(list(self.alerts.values()))
    def get_alert(self, alert_id: str):
        if alert_id not in self.alerts: raise HTTPException(status_code=404, detail="Alert not found")
        return self.alerts[alert_id]
    def acknowledge(self, alert_id: str, person: str):
        alert = self.get_alert(alert_id); alert["acknowledged"] = True; alert["acknowledged_by"] = person; return deepcopy(alert)
    def update_action(self, alert_id: str, action_id: str, status: str, notes: str | None):
        alert = self.get_alert(alert_id); action = next((item for item in alert["actions"] if item["id"] == action_id), None)
        if not action: raise HTTPException(status_code=404, detail="Protective action not found")
        action.update(status=status, notes=notes); return deepcopy(alert)
    def list_shifts(self): return deepcopy(self.shifts)
    def create_shift(self, data: dict):
        if not any(site.id == data["worksite_id"] for site in self.sites): raise HTTPException(status_code=404, detail="Worksite not found")
        shift = {"id": f"shift-{len(self.shifts) + 1:03d}", **data, "status": "planned"}; self.shifts.append(shift); return deepcopy(shift)
    def queue_notification(self, alert_id: str):
        alert = self.get_alert(alert_id); event = {"id": f"notice-{len(self.notifications) + 1:03d}", "alert_id": alert_id, "site_id": alert["site_id"], "channel": "demo", "status": "queued"}; self.notifications.append(event); return event
