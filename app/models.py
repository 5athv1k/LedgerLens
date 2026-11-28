from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class LedgerEntryRaw(BaseModel):
    id: Optional[str] = None
    row_number: int
    date: str = Field(description="Date of transaction in YYYY-MM-DD or DD/MM/YYYY format")
    customer_name: str = Field(description="Name of customer or account holder, script-translated to English if in regional script")
    customer_name_original: Optional[str] = Field(default="", description="Original handwritten script if Kannada, Hindi, etc.")
    phone_number: Optional[str] = Field(default="", description="Optional phone number if written")
    description: str = Field(default="Groceries / Udhaar", description="Items bought or note (e.g. Atta, Dal, Cash payment)")
    transaction_type: str = Field(description="'DEBIT' (Udhaar / Goods taken / Credit given) or 'CREDIT' (Jama / Payment received / Cash paid)")
    amount: float = Field(description="Amount in INR (Rupees)")
    stated_running_balance: Optional[float] = Field(default=None, description="Stated cumulative running balance if written on the row")
    confidence: float = Field(default=0.95, ge=0.0, le=1.0, description="Confidence score from OCR/extraction (0 to 1)")
    uncertain_flags: List[str] = Field(default_factory=list, description="Reasons for uncertainty, e.g. 'smudged digits', 'ambiguous script'")
    bounding_box: Optional[List[int]] = Field(default=None, description="[ymin, xmin, ymax, xmax] normalized 0-1000")

class LedgerExtractionResult(BaseModel):
    shop_name: Optional[str] = Field(default="Kirana Store", description="Shop name if written at header")
    page_number: Optional[int] = Field(default=1, description="Page number if visible")
    detected_languages: List[str] = Field(default_factory=lambda: ["English", "Hindi"], description="Detected scripts/languages e.g. Kannada, Hindi, English")
    stated_total_debit: Optional[float] = Field(default=None, description="Page bottom stated sum of debit entries if present")
    stated_total_credit: Optional[float] = Field(default=None, description="Page bottom stated sum of credit entries if present")
    stated_closing_balance: Optional[float] = Field(default=None, description="Page bottom stated net balance if written")
    entries: List[LedgerEntryRaw] = Field(default_factory=list)
    raw_notes: Optional[str] = Field(default="", description="Any special handwritten notes or marks on the page")

class VerificationIssue(BaseModel):
    issue_type: str  # 'ARITHMETIC_MISMATCH', 'BALANCE_DRIFT', 'LOW_CONFIDENCE', 'MISSING_DATE', 'DUPLICATE_ENTRY'
    severity: str    # 'CRITICAL', 'WARNING', 'INFO'
    row_number: Optional[int] = None
    message: str
    suggested_fix: Optional[str] = None

class VerificationReport(BaseModel):
    is_valid: bool
    calculated_total_debit: float
    calculated_total_credit: float
    calculated_net_balance: float
    stated_total_debit: Optional[float] = None
    stated_total_credit: Optional[float] = None
    stated_closing_balance: Optional[float] = None
    discrepancy_debit: float = 0.0
    discrepancy_credit: float = 0.0
    discrepancy_balance: float = 0.0
    issues: List[VerificationIssue] = Field(default_factory=list)
    human_review_required: bool = False
    confidence_average: float = 1.0

class CustomerRiskProfile(BaseModel):
    customer_name: str
    phone_number: Optional[str] = ""
    total_debit: float
    total_credit: float
    net_due: float
    transaction_count: int
    last_transaction_date: str
    days_overdue: int
    risk_score: int  # 0 to 100 (higher = riskier)
    risk_level: str  # 'LOW', 'MEDIUM', 'HIGH'
    payment_velocity_rating: str  # 'Prompt', 'Sluggish', 'Default Risk'
    reasoning: str

class ReminderDraft(BaseModel):
    customer_name: str
    phone_number: Optional[str] = ""
    net_due: float
    language: str  # 'English', 'Hindi', 'Kannada'
    tone: str      # 'Polite & Friendly', 'Gentle Reminder', 'Firm & Urgent'
    message_text: str
    whatsapp_url: str
    human_approved: bool = False
