import sqlite3
import json
from pathlib import Path
from typing import List, Dict, Any, Optional
from datetime import datetime

from app.config import settings
from app.models import (
    LedgerEntryRaw,
    LedgerExtractionResult,
    VerificationReport,
    CustomerRiskProfile,
    ReminderDraft
)

def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(settings.DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initializes the SQLite khata schema."""
    conn = get_db_connection()
    cursor = conn.cursor()

    # Stores Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS shops (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        owner_name TEXT,
        upi_id TEXT,
        phone TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Ledger Scans Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS ledger_scans (
        id TEXT PRIMARY KEY,
        image_path TEXT,
        shop_name TEXT,
        page_number INTEGER,
        detected_languages TEXT,
        stated_total_debit REAL,
        stated_total_credit REAL,
        stated_closing_balance REAL,
        calculated_total_debit REAL,
        calculated_total_credit REAL,
        calculated_net_balance REAL,
        is_verified INTEGER DEFAULT 0,
        issues_json TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Individual Ledger Entries Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS ledger_entries (
        id TEXT PRIMARY KEY,
        scan_id TEXT,
        row_number INTEGER,
        date TEXT,
        customer_name TEXT NOT NULL,
        customer_name_original TEXT,
        phone_number TEXT,
        description TEXT,
        transaction_type TEXT NOT NULL,
        amount REAL NOT NULL,
        stated_running_balance REAL,
        confidence REAL,
        uncertain_flags TEXT,
        bounding_box TEXT,
        is_human_reviewed INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (scan_id) REFERENCES ledger_scans (id)
    );
    """)

    # Approved Reminders Log
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS reminder_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT,
        phone_number TEXT,
        amount REAL,
        language TEXT,
        tone TEXT,
        message_text TEXT,
        dispatched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Seed default shop if empty
    cursor.execute("SELECT COUNT(*) as cnt FROM shops")
    if cursor.fetchone()["cnt"] == 0:
        cursor.execute("""
        INSERT INTO shops (name, owner_name, upi_id, phone)
        VALUES ('Manjunatha Provision Stores', 'Ravi Kumar', 'manjunatha.kirana@okaxis', '+91 98450 12345')
        """)

    conn.commit()
    conn.close()

def save_ledger_scan(
    scan_id: str,
    image_path: str,
    extraction: LedgerExtractionResult,
    verification: VerificationReport
):
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
    INSERT INTO ledger_scans (
        id, image_path, shop_name, page_number, detected_languages,
        stated_total_debit, stated_total_credit, stated_closing_balance,
        calculated_total_debit, calculated_total_credit, calculated_net_balance,
        is_verified, issues_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        scan_id,
        image_path,
        extraction.shop_name or "Kirana Store",
        extraction.page_number or 1,
        json.dumps(extraction.detected_languages),
        extraction.stated_total_debit,
        extraction.stated_total_credit,
        extraction.stated_closing_balance,
        verification.calculated_total_debit,
        verification.calculated_total_credit,
        verification.calculated_net_balance,
        1 if verification.is_valid else 0,
        json.dumps([i.model_dump() for i in verification.issues])
    ))

    for entry in extraction.entries:
        entry_id = f"{scan_id}_row_{entry.row_number}"
        cursor.execute("""
        INSERT INTO ledger_entries (
            id, scan_id, row_number, date, customer_name, customer_name_original,
            phone_number, description, transaction_type, amount,
            stated_running_balance, confidence, uncertain_flags, bounding_box, is_human_reviewed
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            entry_id,
            scan_id,
            entry.row_number,
            entry.date,
            entry.customer_name,
            entry.customer_name_original or "",
            entry.phone_number or "",
            entry.description or "Groceries",
            entry.transaction_type.upper(),
            entry.amount,
            entry.stated_running_balance,
            entry.confidence,
            json.dumps(entry.uncertain_flags),
            json.dumps(entry.bounding_box) if entry.bounding_box else None,
            0
        ))

    conn.commit()
    conn.close()

def get_all_customers_ledger() -> List[Dict[str, Any]]:
    """Aggregates customer debits, credits, and transaction history."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
    SELECT
        customer_name,
        MAX(phone_number) as phone_number,
        SUM(CASE WHEN transaction_type = 'DEBIT' THEN amount ELSE 0 END) as total_debit,
        SUM(CASE WHEN transaction_type = 'CREDIT' THEN amount ELSE 0 END) as total_credit,
        COUNT(*) as transaction_count,
        MAX(date) as last_transaction_date
    FROM ledger_entries
    GROUP BY customer_name
    ORDER BY (SUM(CASE WHEN transaction_type = 'DEBIT' THEN amount ELSE 0 END) - SUM(CASE WHEN transaction_type = 'CREDIT' THEN amount ELSE 0 END)) DESC
    """)

    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def get_recent_entries(limit: int = 50) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    SELECT * FROM ledger_entries
    ORDER BY created_at DESC, row_number ASC
    LIMIT ?
    """, (limit,))
    rows = cursor.fetchall()
    conn.close()

    result = []
    for r in rows:
        d = dict(r)
        d["uncertain_flags"] = json.loads(d["uncertain_flags"]) if d["uncertain_flags"] else []
        d["bounding_box"] = json.loads(d["bounding_box"]) if d["bounding_box"] else None
        result.append(d)
    return result

def get_recent_scans(limit: int = 10) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    SELECT * FROM ledger_scans
    ORDER BY created_at DESC
    LIMIT ?
    """, (limit,))
    rows = cursor.fetchall()
    conn.close()

    result = []
    for r in rows:
        d = dict(r)
        d["detected_languages"] = json.loads(d["detected_languages"]) if d["detected_languages"] else []
        d["issues"] = json.loads(d["issues_json"]) if d["issues_json"] else []
        result.append(d)
    return result

def log_approved_reminder(draft: ReminderDraft):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO reminder_logs (customer_name, phone_number, amount, language, tone, message_text)
    VALUES (?, ?, ?, ?, ?, ?)
    """, (
        draft.customer_name,
        draft.phone_number,
        draft.net_due,
        draft.language,
        draft.tone,
        draft.message_text
    ))
    conn.commit()
    conn.close()
