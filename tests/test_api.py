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


def test_all_four_sample_ledgers_scan(monkeypatch):
    """Verify all 4 sample ledger presets load from static/samples and run through /api/scan."""
    import json
    from types import SimpleNamespace
    from app.gemini_service import extractor
    from app.config import settings

    sample_ids = [
        "synthetic_test_ledger",
        "ledger_sample_kannada_english",
        "ledger_sample_hindi_devanagari",
        "ledger_sample_discrepancy_test",
    ]
    sample_payload = json.dumps({
        "ledger_title": "Test Ledger",
        "detected_languages": ["English"],
        "entries": [
            {
                "row_number": 1,
                "date": "2026-11-20",
                "customer_name": "Ramesh",
                "description": "Rice 10kg",
                "transaction_type": "DEBIT",
                "amount": 500.0,
                "confidence": 0.95,
            }
        ],
        "stated_total_debit": 500.0,
        "stated_total_credit": 0.0,
        "stated_closing_balance": 500.0,
    })

    def fake_generate_content(*args, **kwargs):
        return SimpleNamespace(text=sample_payload)

    fake_client = SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content))
    monkeypatch.setattr(extractor, "client", fake_client)

    for sid in sample_ids:
        assert (settings.STATIC_DIR / "samples" / f"{sid}.jpg").exists()
        res = client.post("/api/scan", data={"sample_id": sid})
        assert res.status_code == 200, f"{sid} failed: {res.text}"
        body = res.json()
        assert body["image_url"] == f"/static/samples/{sid}.jpg"
        assert len(body["extraction"]["entries"]) == 1
        assert body["verification"]["is_valid"] is True


def test_gemini_exponential_backoff_and_fallback(monkeypatch):
    """Verify transient 503 errors trigger exponential backoff and model fallback."""
    import io
    import json
    from PIL import Image
    from types import SimpleNamespace
    from app.gemini_service import GeminiLedgerExtractor

    img_buf = io.BytesIO()
    Image.new("RGB", (64, 64), "white").save(img_buf, format="JPEG")
    img_bytes = img_buf.getvalue()

    calls = []
    sleeps = []

    def fake_sleep(sec):
        sleeps.append(sec)

    valid_json = json.dumps({
        "shop_name": "Fallback Ok",
        "detected_languages": ["English"],
        "entries": [],
    })

    def fake_generate_content(*, model, **kwargs):
        calls.append(model)
        if model == "gemini-2.5-flash":
            raise RuntimeError("503 UNAVAILABLE. high demand")
        return SimpleNamespace(text=valid_json)

    monkeypatch.setattr("app.gemini_service.time.sleep", fake_sleep)
    svc = GeminiLedgerExtractor()
    svc.client = SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content))

    res = svc.extract_from_image(img_bytes, model_name="gemini-2.5-flash")
    assert res.shop_name == "Fallback Ok"
    assert calls[:3] == ["gemini-2.5-flash", "gemini-2.5-flash", "gemini-2.5-flash"]
    assert calls[3] == "gemini-2.0-flash"
    assert sleeps == [1.0, 2.0]
