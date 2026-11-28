import pytest
from app.models import LedgerExtractionResult, LedgerEntryRaw
from app.verifier import verifier
from app.risk_engine import risk_engine, reminder_engine

def test_verifier_perfect_match():
    extraction = LedgerExtractionResult(
        stated_total_debit=3000.0,
        stated_total_credit=1000.0,
        stated_closing_balance=2000.0,
        entries=[
            LedgerEntryRaw(row_number=1, date="2026-11-01", customer_name="Ravi", transaction_type="DEBIT", amount=2000.0, confidence=0.98),
            LedgerEntryRaw(row_number=2, date="2026-11-02", customer_name="Sita", transaction_type="DEBIT", amount=1000.0, confidence=0.95),
            LedgerEntryRaw(row_number=3, date="2026-11-03", customer_name="Ravi", transaction_type="CREDIT", amount=1000.0, confidence=0.99),
        ]
    )
    report = verifier.verify(extraction)
    assert report.is_valid is True
    assert report.calculated_total_debit == 3000.0
    assert report.calculated_total_credit == 1000.0
    assert report.calculated_net_balance == 2000.0
    assert report.discrepancy_debit == 0.0
    assert report.discrepancy_credit == 0.0
    assert report.discrepancy_balance == 0.0

def test_verifier_catches_arithmetic_mismatch():
    extraction = LedgerExtractionResult(
        stated_total_debit=5000.0,  # Erroneous stated debit! Actual is 3000
        stated_total_credit=1000.0,
        entries=[
            LedgerEntryRaw(row_number=1, date="2026-11-01", customer_name="Ravi", transaction_type="DEBIT", amount=2000.0, confidence=0.95),
            LedgerEntryRaw(row_number=2, date="2026-11-02", customer_name="Sita", transaction_type="DEBIT", amount=1000.0, confidence=0.95),
            LedgerEntryRaw(row_number=3, date="2026-11-03", customer_name="Ravi", transaction_type="CREDIT", amount=1000.0, confidence=0.95),
        ]
    )
    report = verifier.verify(extraction)
    assert report.is_valid is False
    assert report.discrepancy_debit == 2000.0
    critical_issues = [i for i in report.issues if i.issue_type == "ARITHMETIC_MISMATCH"]
    assert len(critical_issues) > 0

def test_verifier_low_confidence_flag():
    extraction = LedgerExtractionResult(
        entries=[
            LedgerEntryRaw(
                row_number=1,
                date="2026-11-01",
                customer_name="Ravi",
                transaction_type="DEBIT",
                amount=500.0,
                confidence=0.55,
                uncertain_flags=["Smudged ink on last digit"]
            )
        ]
    )
    report = verifier.verify(extraction)
    assert report.human_review_required is True
    flagged = [i for i in report.issues if i.issue_type == "LOW_CONFIDENCE"]
    assert len(flagged) == 1

def test_risk_scoring():
    profile = risk_engine.calculate_risk(
        customer_name="Delayed Customer",
        phone_number="9845012345",
        total_debit=12000.0,
        total_credit=1000.0,
        last_transaction_date_str="2026-08-01",  # > 90 days ago
        transaction_count=5
    )
    assert profile.risk_level == "HIGH"
    assert profile.risk_score >= 60

def test_multilingual_reminders():
    draft_en = reminder_engine.draft("Ramesh", "9845012345", 2500.0, 20, "Kirana", "English", "Polite & Friendly")
    assert "₹2,500.00" in draft_en.message_text
    assert "wa.me" in draft_en.whatsapp_url

    draft_kn = reminder_engine.draft("ರಮೇಶ್", "9845012345", 2500.0, 20, "Kirana", "Kannada", "Polite & Friendly")
    assert "ನಮಸ್ಕಾರ" in draft_kn.message_text

    draft_hi = reminder_engine.draft("रमेश", "9845012345", 2500.0, 20, "Kirana", "Hindi", "Gentle Reminder")
    assert "नमस्ते" in draft_hi.message_text
