import os
import uuid
import csv
import io
from pathlib import Path
from typing import Optional, List
from pydantic import BaseModel
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, Response, JSONResponse

from app.config import settings
from app.models import (
    LedgerExtractionResult,
    LedgerEntryRaw,
    VerificationReport,
    CustomerRiskProfile,
    ReminderDraft
)
from app.gemini_service import extractor
from app.verifier import verifier
from app.risk_engine import risk_engine, reminder_engine
from app.database import (
    init_db,
    save_ledger_scan,
    get_all_customers_ledger,
    get_recent_entries,
    get_recent_scans,
    log_approved_reminder
)

app = FastAPI(
    title="LedgerLens API",
    description="Photograph a handwritten credit ledger and get a structured digital khata with automatic arithmetic checks and human review.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def seed_demo_data_if_needed():
    """Seeds initial authentic merchant entries if database is freshly created."""
    customers = get_all_customers_ledger()
    if len(customers) > 0:
        return

    # Sample Kirana Ledger Page 1
    sample_extraction = LedgerExtractionResult(
        shop_name="Sri Manjunatha Provision Stores",
        page_number=14,
        detected_languages=["Kannada", "English", "Hindi"],
        stated_total_debit=11280.0,
        stated_total_credit=4500.0,
        stated_closing_balance=6780.0,
        entries=[
            LedgerEntryRaw(
                row_number=1,
                date="2026-10-15",
                customer_name="Ramesh Anna",
                customer_name_original="ರಮೇಶ್ ಅಣ್ಣ",
                phone_number="+91 98451 22334",
                description="Rice 25kg bag + Sunflower Oil 5L",
                transaction_type="DEBIT",
                amount=2450.0,
                stated_running_balance=2450.0,
                confidence=0.98,
                bounding_box=[120, 50, 160, 950]
            ),
            LedgerEntryRaw(
                row_number=2,
                date="2026-10-18",
                customer_name="Suresh Tailor",
                customer_name_original="ಸುರೇಶ್ ಟೈಲರ್",
                phone_number="+91 97412 88765",
                description="Atta 10kg, Toor Dal 2kg, Sugar 5kg",
                transaction_type="DEBIT",
                amount=1180.0,
                stated_running_balance=3630.0,
                confidence=0.94,
                bounding_box=[170, 50, 210, 950]
            ),
            LedgerEntryRaw(
                row_number=3,
                date="2026-10-22",
                customer_name="Ramesh Anna",
                customer_name_original="ರಮೇಶ್ ಅಣ್ಣ",
                phone_number="+91 98451 22334",
                description="Cash payment (Jama)",
                transaction_type="CREDIT",
                amount=2000.0,
                stated_running_balance=1630.0,
                confidence=0.97,
                bounding_box=[220, 50, 260, 950]
            ),
            LedgerEntryRaw(
                row_number=4,
                date="2026-10-25",
                customer_name="Anita Sharma",
                customer_name_original="अनीता शर्मा",
                phone_number="+91 94480 33211",
                description="Masala packet, Tea, Ghee 1L",
                transaction_type="DEBIT",
                amount=850.0,
                stated_running_balance=2480.0,
                confidence=0.72,
                uncertain_flags=["Last digit '0' partially obscured by water spot"],
                bounding_box=[270, 50, 310, 950]
            ),
            LedgerEntryRaw(
                row_number=5,
                date="2026-10-28",
                customer_name="Patel Auto Garage",
                customer_name_original="पटेल ऑटो",
                phone_number="+91 99860 44556",
                description="Biscuits carton, Soap boxes, Detergent",
                transaction_type="DEBIT",
                amount=4300.0,
                stated_running_balance=6780.0,
                confidence=0.91,
                bounding_box=[320, 50, 360, 950]
            ),
            LedgerEntryRaw(
                row_number=6,
                date="2026-11-02",
                customer_name="Anita Sharma",
                customer_name_original="अनीता शर्मा",
                phone_number="+91 94480 33211",
                description="Google Pay (Jama)",
                transaction_type="CREDIT",
                amount=500.0,
                stated_running_balance=6280.0,
                confidence=0.99,
                bounding_box=[370, 50, 410, 950]
            ),
            LedgerEntryRaw(
                row_number=7,
                date="2026-11-05",
                customer_name="Manjunatha Canteen",
                customer_name_original="ಮಂಜುನಾಥ ಕ್ಯಾಂಟೀನ್",
                phone_number="+91 98801 77665",
                description="Milk sachets 50 packets + Coffee powder 1kg",
                transaction_type="DEBIT",
                amount=2500.0,
                stated_running_balance=8780.0,
                confidence=0.95,
                bounding_box=[420, 50, 460, 950]
            ),
            LedgerEntryRaw(
                row_number=8,
                date="2026-11-10",
                customer_name="Patel Auto Garage",
                customer_name_original="पटेल ऑटो",
                phone_number="+91 99860 44556",
                description="Cash payment (Jama)",
                transaction_type="CREDIT",
                amount=2000.0,
                stated_running_balance=6780.0,
                confidence=0.96,
                bounding_box=[470, 50, 510, 950]
            )
        ]
    )

    verification = verifier.verify(sample_extraction)
    save_ledger_scan(
        scan_id="scan_seed_demo_01",
        image_path="/static/samples/ledger_sample_kannada_english.jpg",
        extraction=sample_extraction,
        verification=verification
    )

# Run initialization
init_db()
seed_demo_data_if_needed()

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "LedgerLens",
        "gemini_api_configured": bool(settings.GEMINI_API_KEY),
        "primary_model": settings.PRIMARY_MODEL,
        "environment": "Google Cloud Run Ready"
    }

@app.post("/api/scan")
async def scan_ledger(
    file: Optional[UploadFile] = File(None),
    sample_id: Optional[str] = Form(None)
):
    """
    Accepts uploaded ledger image (or sample choice), calls Gemini multimodal extraction,
    and runs the Python arithmetic verification engine.
    """
    scan_id = f"scan_{uuid.uuid4().hex[:10]}"
    image_bytes = None
    saved_filename = f"{scan_id}.jpg"
    image_rel_path = f"/uploads/{saved_filename}"

    if file and file.filename:
        image_bytes = await file.read()
        dest_path = settings.UPLOAD_DIR / saved_filename
        with open(dest_path, "wb") as f:
            f.write(image_bytes)
        mime_type = file.content_type or "image/jpeg"
    elif sample_id:
        sample_path = settings.STATIC_DIR / "samples" / f"{sample_id}.jpg"
        if not sample_path.exists():
            raise HTTPException(status_code=404, detail="Sample image not found")
        with open(sample_path, "rb") as f:
            image_bytes = f.read()
        image_rel_path = f"/static/samples/{sample_id}.jpg"
        mime_type = "image/jpeg"
    else:
        raise HTTPException(status_code=400, detail="Either file upload or sample_id must be provided")

    # Multimodal Extraction with Gemini
    try:
        extraction: LedgerExtractionResult = extractor.extract_from_image(
            image_bytes=image_bytes,
            mime_type=mime_type
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gemini Extraction failed: {str(e)}")

    # Deterministic Python Verification
    verification: VerificationReport = verifier.verify(extraction)

    return {
        "scan_id": scan_id,
        "image_url": image_rel_path,
        "extraction": extraction.model_dump(),
        "verification": verification.model_dump()
    }

class CommitPayload(BaseModel):
    scan_id: str
    image_url: str
    extraction: LedgerExtractionResult
    verification: Optional[VerificationReport] = None

@app.post("/api/commit")
def commit_ledger(payload: CommitPayload):
    """
    Commits the human-reviewed and verified ledger entries to the permanent khata database.
    """
    # Re-verify in Python to ensure no unauthorized or invalid tampering
    rechecked_verification = verifier.verify(payload.extraction)
    save_ledger_scan(
        scan_id=payload.scan_id,
        image_path=payload.image_url,
        extraction=payload.extraction,
        verification=rechecked_verification
    )
    return {
        "success": True,
        "message": f"Successfully committed {len(payload.extraction.entries)} ledger entries to digital khata.",
        "verification": rechecked_verification.model_dump()
    }

@app.get("/api/dashboard")
def get_dashboard():
    """
    Fetches aggregate merchant khata metrics, risk distribution, and customer rankings.
    """
    customers_raw = get_all_customers_ledger()
    risk_profiles: List[CustomerRiskProfile] = []

    total_outstanding_udhaar = 0.0
    total_debit_all = 0.0
    total_credit_all = 0.0
    high_risk_count = 0
    medium_risk_count = 0
    low_risk_count = 0

    aging_buckets = {
        "0-14 days": 0.0,
        "15-30 days": 0.0,
        "31-60 days": 0.0,
        "60+ days": 0.0
    }

    for cust in customers_raw:
        profile = risk_engine.calculate_risk(
            customer_name=cust["customer_name"],
            phone_number=cust["phone_number"],
            total_debit=cust["total_debit"],
            total_credit=cust["total_credit"],
            last_transaction_date_str=cust["last_transaction_date"] or "",
            transaction_count=cust["transaction_count"]
        )
        risk_profiles.append(profile)

        total_debit_all += profile.total_debit
        total_credit_all += profile.total_credit
        total_outstanding_udhaar += profile.net_due

        if profile.risk_level == "HIGH":
            high_risk_count += 1
        elif profile.risk_level == "MEDIUM":
            medium_risk_count += 1
        else:
            low_risk_count += 1

        if profile.net_due > 0:
            if profile.days_overdue > 60:
                aging_buckets["60+ days"] += profile.net_due
            elif profile.days_overdue > 30:
                aging_buckets["31-60 days"] += profile.net_due
            elif profile.days_overdue > 14:
                aging_buckets["15-30 days"] += profile.net_due
            else:
                aging_buckets["0-14 days"] += profile.net_due

    recent_entries = get_recent_entries(limit=30)
    recent_scans = get_recent_scans(limit=5)

    return {
        "metrics": {
            "total_outstanding_udhaar": round(total_outstanding_udhaar, 2),
            "total_debit_all": round(total_debit_all, 2),
            "total_credit_all": round(total_credit_all, 2),
            "total_customers": len(risk_profiles),
            "active_debtors": sum(1 for p in risk_profiles if p.net_due > 0),
            "high_risk_count": high_risk_count,
            "medium_risk_count": medium_risk_count,
            "low_risk_count": low_risk_count,
            "aging_buckets": {k: round(v, 2) for k, v in aging_buckets.items()}
        },
        "customers": [p.model_dump() for p in risk_profiles],
        "recent_entries": recent_entries,
        "recent_scans": recent_scans
    }

@app.get("/api/customer/{customer_name}/reminder")
def get_customer_reminder(
    customer_name: str,
    language: str = "English",
    tone: str = "Polite & Friendly"
):
    customers_raw = get_all_customers_ledger()
    matching = next((c for c in customers_raw if c["customer_name"].lower() == customer_name.lower()), None)
    if not matching:
        raise HTTPException(status_code=404, detail="Customer not found")

    profile = risk_engine.calculate_risk(
        customer_name=matching["customer_name"],
        phone_number=matching["phone_number"],
        total_debit=matching["total_debit"],
        total_credit=matching["total_credit"],
        last_transaction_date_str=matching["last_transaction_date"] or "",
        transaction_count=matching["transaction_count"]
    )

    draft = reminder_engine.draft(
        customer_name=profile.customer_name,
        phone_number=profile.phone_number,
        net_due=profile.net_due,
        days_overdue=profile.days_overdue,
        shop_name="Sri Manjunatha Provision Stores",
        language=language,
        tone=tone
    )
    return draft.model_dump()

@app.post("/api/reminder/approve")
def approve_reminder(draft: ReminderDraft):
    """
    Human-in-the-Loop action: Explicit merchant approval to log that the reminder was sent.
    """
    draft.human_approved = True
    log_approved_reminder(draft)
    return {
        "success": True,
        "message": f"Reminder for {draft.customer_name} marked as approved and logged."
    }

@app.get("/api/export/csv")
def export_csv():
    """Exports entire digitized ledger to downloadable CSV for Excel / Tally."""
    entries = get_recent_entries(limit=1000)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Entry ID", "Date", "Customer Name", "Original Script Name", "Phone",
        "Description", "Type", "Amount (INR)", "Running Balance", "Confidence"
    ])
    for e in entries:
        writer.writerow([
            e.get("id"),
            e.get("date"),
            e.get("customer_name"),
            e.get("customer_name_original"),
            e.get("phone_number"),
            e.get("description"),
            e.get("transaction_type"),
            e.get("amount"),
            e.get("stated_running_balance"),
            e.get("confidence")
        ])
    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=ledgerlens_khata_export.csv"}
    )

# Static and Upload mounting
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.STATIC_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")
app.mount("/static", StaticFiles(directory=settings.STATIC_DIR), name="static")

@app.get("/")
def serve_home():
    index_file = settings.STATIC_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {"message": "LedgerLens API Running"}
