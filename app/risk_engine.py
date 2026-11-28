import urllib.parse
from datetime import datetime, date
from typing import List, Optional
from app.models import CustomerRiskProfile, ReminderDraft

class PaymentRiskEngine:
    """
    Computes rule-based delay scores and repayment velocity ratings for ledger accounts.
    """

    @staticmethod
    def calculate_risk(
        customer_name: str,
        phone_number: Optional[str],
        total_debit: float,
        total_credit: float,
        last_transaction_date_str: str,
        transaction_count: int
    ) -> CustomerRiskProfile:
        net_due = max(0.0, total_debit - total_credit)

        # Parse date to compute days overdue
        days_overdue = 0
        if last_transaction_date_str:
            for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
                try:
                    tx_date = datetime.strptime(last_transaction_date_str.strip(), fmt).date()
                    days_overdue = max(0, (date.today() - tx_date).days)
                    break
                except ValueError:
                    continue

        # If net_due is 0, risk is practically zero
        if net_due <= 1.0:
            return CustomerRiskProfile(
                customer_name=customer_name,
                phone_number=phone_number or "",
                total_debit=round(total_debit, 2),
                total_credit=round(total_credit, 2),
                net_due=0.0,
                transaction_count=transaction_count,
                last_transaction_date=last_transaction_date_str,
                days_overdue=days_overdue,
                risk_score=5,
                risk_level="LOW",
                payment_velocity_rating="Clear / Settled",
                reasoning="Account balance is fully settled with zero outstanding credit."
            )

        # Scoring factors
        score = 0
        reasons = []

        # 1. Overdue aging
        if days_overdue > 60:
            score += 45
            reasons.append(f"Severely overdue ({days_overdue} days without recent settlement)")
        elif days_overdue > 30:
            score += 30
            reasons.append(f"Pending over a month ({days_overdue} days)")
        elif days_overdue > 14:
            score += 15
            reasons.append(f"Approaching 2 weeks overdue ({days_overdue} days)")
        else:
            score += 5
            reasons.append(f"Recent transaction ({days_overdue} days ago)")

        # 2. Repayment Ratio (Credit / Debit)
        repayment_ratio = (total_credit / total_debit) if total_debit > 0 else 0.0
        if repayment_ratio < 0.15:
            score += 35
            reasons.append(f"Very poor repayment ratio ({repayment_ratio:.0%})")
        elif repayment_ratio < 0.40:
            score += 20
            reasons.append(f"Partial repayment ratio ({repayment_ratio:.0%})")
        elif repayment_ratio < 0.75:
            score += 10
        else:
            score += 0

        # 3. Debt Size Exposure
        if net_due > 15000:
            score += 20
            reasons.append(f"Large exposure (₹{net_due:,.2f})")
        elif net_due > 5000:
            score += 10
            reasons.append(f"Medium exposure (₹{net_due:,.2f})")
        else:
            score += 5

        final_score = min(100, max(0, score))

        if final_score >= 60:
            risk_level = "HIGH"
            rating = "Default Risk / Sluggish"
        elif final_score >= 35:
            risk_level = "MEDIUM"
            rating = "Moderate / Slow Payer"
        else:
            risk_level = "LOW"
            rating = "Prompt / Healthy"

        return CustomerRiskProfile(
            customer_name=customer_name,
            phone_number=phone_number or "",
            total_debit=round(total_debit, 2),
            total_credit=round(total_credit, 2),
            net_due=round(net_due, 2),
            transaction_count=transaction_count,
            last_transaction_date=last_transaction_date_str,
            days_overdue=days_overdue,
            risk_score=final_score,
            risk_level=risk_level,
            payment_velocity_rating=rating,
            reasoning="; ".join(reasons)
        )

class ReminderEngine:
    """
    Generates culturally tuned multilingual reminder drafts (Kannada, Hindi, English).
    Encodes click-to-chat WhatsApp links. Does NOT send automatically.
    """

    TEMPLATES = {
        "English": {
            "Polite & Friendly": (
                "Namaste {name}, greeting from {shop_name}. "
                "Your current store khata balance is ₹{amount:,.2f}. "
                "Kindly settle whenever convenient on your next visit. Thank you for your continued trust!"
            ),
            "Gentle Reminder": (
                "Hello {name}, reminder from {shop_name}. "
                "A balance of ₹{amount:,.2f} has been pending for {days} days. "
                "Please pay via UPI or cash at your earliest convenience to keep your credit line active."
            ),
            "Firm & Urgent": (
                "Dear {name}, urgent notice from {shop_name}. "
                "Your khata balance of ₹{amount:,.2f} is now overdue by {days} days. "
                "Please clear this pending payment within 2 days to avoid hold on further store credit. Thank you."
            )
        },
        "Hindi": {
            "Polite & Friendly": (
                "नमस्ते {name} जी, {shop_name} से सादर प्रणाम। "
                "आपके खाते का वर्तमान बकाया ₹{amount:,.2f} है। "
                "जब भी सुविधा हो, अपनी अगली फेरी पर जमा करा दें। आपके सहयोग के लिए धन्यवाद!"
            ),
            "Gentle Reminder": (
                "नमस्ते {name} जी, {shop_name} से स्मरण पत्र। "
                "आपके खाते का ₹{amount:,.2f} का बकाया पिछले {days} दिनों से शेष है। "
                "कृपया UPI या नकद द्वारा जल्द से जल्द भुगतान करने का कष्ट करें।"
            ),
            "Firm & Urgent": (
                "अति आवश्यक सूचना: {name} जी, {shop_name} से। "
                "आपके खाते का ₹{amount:,.2f} का बकाया {days} दिनों से अधिक समय से लंबित है। "
                "कृपया 2 दिनों के भीतर भुगतान पूर्ण करें ताकि आपका खाता सुचारू रूप से चल सके।"
            )
        },
        "Kannada": {
            "Polite & Friendly": (
                "ನಮಸ್ಕಾರ {name} ಅವರೇ, {shop_name} ಕಡೆಯಿಂದ ವಂದನೆಗಳು. "
                "ನಿಮ್ಮ ಖಾತೆಯ ಬಾಕಿ ಮೊತ್ತ ₹{amount:,.2f}. "
                "ಅನುಕೂಲವಾದಾಗ ಮುಂದಿನ ಭೇಟಿಯಲ್ಲಿ ಪಾವತಿಸಿ. ನಿಮ್ಮ ನಿರಂತರ ಪ್ರೋತ್ಸಾಹಕ್ಕೆ ಧನ್ಯವಾದಗಳು!"
            ),
            "Gentle Reminder": (
                "ನಮಸ್ಕಾರ {name} ಅವರೇ, {shop_name} ಕಡೆಯಿಂದ ನೆನಪೋಲೆ. "
                "ನಿಮ್ಮ ಖಾತೆಯಲ್ಲಿ ₹{amount:,.2f} ಬಾಕಿ ಉಳಿದು {days} ದಿನಗಳಾಗಿವೆ. "
                "ದಯವಿಟ್ಟು ಶೀಘ್ರವಾಗಿ UPI ಅಥವಾ ನಗದು ಮೂಲಕ ಪಾವತಿಸಿ ಸಹಕರಿಸಿ."
            ),
            "Firm & Urgent": (
                "ತುರ್ತು ಸೂಚನೆ: {name} ಅವರೇ, {shop_name}. "
                "ನಿಮ್ಮ ಖಾತೆಯ ಬಾಕಿ ₹{amount:,.2f} ಹಲವು ದಿನಗಳಿಂದ ({days} ದಿನಗಳು) ಬಾಕಿಯಾಗಿದೆ. "
                "ಮುಂದಿನ ವ್ಯಾಪಾರ ವ್ಯವಹಾರಕ್ಕೆ ತೊಂದರೆಯಾಗದಂತೆ ಮುಂದಿನ 2 ದಿನಗಳಲ್ಲಿ ಬಾಕಿ ಪಾವತಿಸಿ."
            )
        }
    }

    @classmethod
    def draft(
        cls,
        customer_name: str,
        phone_number: Optional[str],
        net_due: float,
        days_overdue: int,
        shop_name: str = "Sri Manjunatha Kirana",
        language: str = "English",
        tone: str = "Polite & Friendly"
    ) -> ReminderDraft:
        lang = language if language in cls.TEMPLATES else "English"
        selected_tone = tone if tone in cls.TEMPLATES[lang] else "Polite & Friendly"

        template = cls.TEMPLATES[lang][selected_tone]
        text = template.format(
            name=customer_name,
            shop_name=shop_name,
            amount=net_due,
            days=max(1, days_overdue)
        )

        clean_phone = "".join(filter(str.isdigit, phone_number or ""))
        if clean_phone and not clean_phone.startswith("91") and len(clean_phone) == 10:
            clean_phone = f"91{clean_phone}"

        encoded_text = urllib.parse.quote(text)
        wa_url = f"https://wa.me/{clean_phone}?text={encoded_text}" if clean_phone else f"https://wa.me/?text={encoded_text}"

        return ReminderDraft(
            customer_name=customer_name,
            phone_number=phone_number or "",
            net_due=round(net_due, 2),
            language=lang,
            tone=selected_tone,
            message_text=text,
            whatsapp_url=wa_url,
            human_approved=False
        )

risk_engine = PaymentRiskEngine()
reminder_engine = ReminderEngine()
