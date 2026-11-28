import logging
from typing import List
from app.models import (
    LedgerExtractionResult,
    LedgerEntryRaw,
    VerificationReport,
    VerificationIssue
)

logger = logging.getLogger(__name__)

class LedgerArithmeticVerifier:
    """
    Deterministic Python validation engine.
    Ensures that LLM extraction obeys exact accounting math before
    any record can be committed to the merchant's financial books.
    """

    @staticmethod
    def verify(extraction: LedgerExtractionResult) -> VerificationReport:
        issues: List[VerificationIssue] = []

        total_debit: float = 0.0
        total_credit: float = 0.0
        running_calc_balance: float = 0.0
        confidence_scores: List[float] = []

        for idx, entry in enumerate(extraction.entries, start=1):
            amount = entry.amount or 0.0
            confidence_scores.append(entry.confidence)

            # Check for negative or zero amount
            if amount <= 0:
                issues.append(VerificationIssue(
                    issue_type="INVALID_AMOUNT",
                    severity="WARNING",
                    row_number=entry.row_number or idx,
                    message=f"Row {entry.row_number}: Amount ₹{amount} is zero or negative.",
                    suggested_fix="Check if this was a voided transaction or zero-balance note."
                ))

            # Accumulate totals
            t_type = (entry.transaction_type or "").strip().upper()
            if t_type == "DEBIT":
                total_debit += amount
                running_calc_balance += amount
            elif t_type == "CREDIT":
                total_credit += amount
                running_calc_balance -= amount
            else:
                issues.append(VerificationIssue(
                    issue_type="UNKNOWN_TRANSACTION_TYPE",
                    severity="CRITICAL",
                    row_number=entry.row_number or idx,
                    message=f"Row {entry.row_number}: Unknown transaction type '{entry.transaction_type}'. Must be DEBIT (Udhaar) or CREDIT (Jama).",
                    suggested_fix="Classify as DEBIT or CREDIT."
                ))

            # Running balance check if handwritten on the page
            if entry.stated_running_balance is not None:
                stated_bal = entry.stated_running_balance
                diff = abs(stated_bal - running_calc_balance)
                if diff > 1.0:
                    issues.append(VerificationIssue(
                        issue_type="BALANCE_DRIFT",
                        severity="WARNING",
                        row_number=entry.row_number or idx,
                        message=(
                            f"Row {entry.row_number} ({entry.customer_name}): Stated running balance is ₹{stated_bal:,.2f}, "
                            f"but computed running balance is ₹{running_calc_balance:,.2f} (Discrepancy: ₹{diff:,.2f})."
                        ),
                        suggested_fix="Verify previous row balance or verify whether the amount was transcribed correctly."
                    ))

            # Low confidence check from Gemini OCR
            if entry.confidence < 0.80 or len(entry.uncertain_flags) > 0:
                reason = ", ".join(entry.uncertain_flags) if entry.uncertain_flags else f"Low OCR confidence ({entry.confidence:.0%})"
                issues.append(VerificationIssue(
                    issue_type="LOW_CONFIDENCE",
                    severity="WARNING" if entry.confidence >= 0.60 else "CRITICAL",
                    row_number=entry.row_number or idx,
                    message=f"Row {entry.row_number} ({entry.customer_name}): Handwriting uncertainty detected - {reason}.",
                    suggested_fix="Confirm amount and customer name with physical ledger photo."
                ))

            # Missing or malformed date check
            if not entry.date or len(entry.date.strip()) < 4:
                issues.append(VerificationIssue(
                    issue_type="MISSING_DATE",
                    severity="INFO",
                    row_number=entry.row_number or idx,
                    message=f"Row {entry.row_number}: Transaction date is missing or incomplete.",
                    suggested_fix="Default to page date or today's date."
                ))

        calculated_net_balance = total_debit - total_credit

        # Check Page bottom totals if written by shopkeeper
        discrepancy_debit = 0.0
        if extraction.stated_total_debit is not None:
            discrepancy_debit = abs(extraction.stated_total_debit - total_debit)
            if discrepancy_debit > 1.0:
                issues.append(VerificationIssue(
                    issue_type="ARITHMETIC_MISMATCH",
                    severity="CRITICAL",
                    message=(
                        f"Page Stated Total Debit is ₹{extraction.stated_total_debit:,.2f}, "
                        f"but sum of row debits is ₹{total_debit:,.2f} (Mismatch: ₹{discrepancy_debit:,.2f})."
                    ),
                    suggested_fix="Review highlighted rows with uncertain numbers or missing rows."
                ))

        discrepancy_credit = 0.0
        if extraction.stated_total_credit is not None:
            discrepancy_credit = abs(extraction.stated_total_credit - total_credit)
            if discrepancy_credit > 1.0:
                issues.append(VerificationIssue(
                    issue_type="ARITHMETIC_MISMATCH",
                    severity="CRITICAL",
                    message=(
                        f"Page Stated Total Credit is ₹{extraction.stated_total_credit:,.2f}, "
                        f"but sum of row credits is ₹{total_credit:,.2f} (Mismatch: ₹{discrepancy_credit:,.2f})."
                    ),
                    suggested_fix="Review payments recorded in physical ledger."
                ))

        discrepancy_balance = 0.0
        if extraction.stated_closing_balance is not None:
            discrepancy_balance = abs(extraction.stated_closing_balance - calculated_net_balance)
            if discrepancy_balance > 1.0:
                issues.append(VerificationIssue(
                    issue_type="CLOSING_BALANCE_MISMATCH",
                    severity="CRITICAL",
                    message=(
                        f"Page Stated Closing Balance is ₹{extraction.stated_closing_balance:,.2f}, "
                        f"but calculated net balance is ₹{calculated_net_balance:,.2f} (Mismatch: ₹{discrepancy_balance:,.2f})."
                    ),
                    suggested_fix="Verify if there was an opening balance carried forward from previous page."
                ))

        avg_confidence = sum(confidence_scores) / len(confidence_scores) if confidence_scores else 1.0
        has_critical = any(issue.severity == "CRITICAL" for issue in issues)

        return VerificationReport(
            is_valid=(not has_critical),
            calculated_total_debit=round(total_debit, 2),
            calculated_total_credit=round(total_credit, 2),
            calculated_net_balance=round(calculated_net_balance, 2),
            stated_total_debit=extraction.stated_total_debit,
            stated_total_credit=extraction.stated_total_credit,
            stated_closing_balance=extraction.stated_closing_balance,
            discrepancy_debit=round(discrepancy_debit, 2),
            discrepancy_credit=round(discrepancy_credit, 2),
            discrepancy_balance=round(discrepancy_balance, 2),
            issues=issues,
            human_review_required=(len(issues) > 0),
            confidence_average=round(avg_confidence, 2)
        )

verifier = LedgerArithmeticVerifier()
