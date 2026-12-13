class DashboardService:
    def __init__(self, repository): self.repository = repository
    def summary(self):
        alerts = self.repository.list_alerts()
        items = [{"alert_id": item["id"], "site_id": item["site_id"], "score": item["score"], "band": item["band"], "open_actions": sum(action["status"] not in {"completed", "waived"} for action in item["actions"]), "acknowledged": item["acknowledged"]} for item in alerts]
        sites = self.repository.list_sites()
        return {"items": items, "totals": {"worksites": len(sites), "workers_in_demo": sum(site["worker_count"] for site in sites), "unacknowledged_alerts": sum(not item["acknowledged"] for item in items), "open_actions": sum(item["open_actions"] for item in items)}, "demo": True}
