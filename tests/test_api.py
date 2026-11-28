import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "healthy"
    assert data["service"] == "LedgerLens"

def test_dashboard_endpoint():
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    data = res.json()
    assert "metrics" in data
    assert "customers" in data
    assert data["metrics"]["total_outstanding_udhaar"] >= 0

def test_customer_reminder_endpoint():
    res = client.get("/api/dashboard")
    customers = res.json()["customers"]
    if customers:
        cust_name = customers[0]["customer_name"]
        rem_res = client.get(f"/api/customer/{cust_name}/reminder?language=Kannada&tone=Polite%20%26%20Friendly")
        assert rem_res.status_code == 200
        draft = rem_res.json()
        assert draft["customer_name"] == cust_name
        assert "whatsapp_url" in draft

def test_export_csv():
    res = client.get("/api/export/csv")
    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]
    assert "Date,Customer Name" in res.text

def test_chat_copilot():
    res = client.post("/api/chat", json={"message": "Who is this for?"})
    assert res.status_code == 200
    data = res.json()
    assert "reply" in data
    assert len(data["reply"]) > 20
