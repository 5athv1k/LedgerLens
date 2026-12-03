import os
import io
import json
import time
import logging
from typing import Optional, List
from PIL import Image
from google import genai
from google.genai import types

from app.config import settings
from app.models import LedgerExtractionResult, LedgerEntryRaw

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are LedgerLens AI, an expert multimodal accountant specialized in digitizing handwritten Indian merchant credit ledgers (Bahi-Khata, Kirana Udhaar Pothi, Khatabook).

Your job is to inspect high-resolution photographs or scans of physical ledger pages written in Kannada, Hindi, English, Marathi, or mixed scripts, and accurately extract all ledger transactions into structured JSON.

Rules for Indian Kirana Ledger Interpretation:
1. Column semantics:
   - "Udhaar" / "उधार" / "ಸಾಲ" / "ಖರ್ಚು" / "ಬಾಕಿ" / "Debit": Customer took goods on credit (increases what customer owes the shop). Output transaction_type: "DEBIT".
   - "Jama" / "जमा" / "ಪಾವತಿ" / "ವರಮಾನ" / "Credit": Customer repaid cash/UPI (reduces debt). Output transaction_type: "CREDIT".
2. Multilingual Customer Names:
   - If written in Kannada (e.g. ರಮೇಶ್ ಅಣ್ಣ, ಸುರೇಶ್) or Devanagari Hindi (e.g. रमेश, अनिता), translate/transliterate customer_name to Latin/English (e.g. "Ramesh Anna") and put the original native text in customer_name_original.
3. Amounts and Balances:
   - Extract numeric amounts accurately. If rupee symbols (₹, Rs, ರೂ) are written, strip them and return floating point numbers.
   - If a running balance is written on a line, extract it to stated_running_balance.
   - At the bottom or header of the page, if the merchant wrote totals or grand balances (e.g. "Total Udhaar: 5,420", "Grand Balance"), capture them into stated_total_debit, stated_total_credit, and stated_closing_balance.
4. Human Review & Uncertainty Flagging:
   - If any handwriting is smudged, crossed out, faded, faint, or ambiguous (e.g. 3 vs 8, 7 vs 1, unclear zero):
     - Assign a confidence score < 0.80 (e.g., 0.50 - 0.70).
     - Add explicit reasons into uncertain_flags (e.g., "Digit '7' resembles '1'", "Name partially smudged with oil/water mark").
   - Provide bounding box coordinates [ymin, xmin, ymax, xmax] normalized on a 0-1000 scale for each row so the user can visually audit the physical document on screen.
"""

class GeminiLedgerExtractor:
    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY
        self.client = genai.Client(api_key=self.api_key) if self.api_key else None

    def extract_from_image(
        self,
        image_bytes: bytes,
        mime_type: str = "image/jpeg",
        model_name: Optional[str] = None
    ) -> LedgerExtractionResult:
        """
        Multimodal extraction of ledger pages using Gemini 3.8 / 3.5 Flash.
        """
        if not self.client:
            raise ValueError("GEMINI_API_KEY is not set. Please provide a valid Gemini API key.")

        active_model = model_name or settings.PRIMARY_MODEL

        try:
            pil_image = Image.open(io.BytesIO(image_bytes))
            # Convert to RGB if needed
            if pil_image.mode not in ("RGB", "L"):
                pil_image = pil_image.convert("RGB")
        except Exception as e:
            logger.error(f"Failed to process image: {e}")
            raise ValueError(f"Invalid image format: {e}")

        prompt = (
            "Analyze this handwritten credit ledger page carefully. "
            "Extract every single ledger entry row with date, customer name, original script text, "
            "description of goods/transaction, type (DEBIT or CREDIT), amount, and any stated balances. "
            "Flag any digit or name that has ambiguous handwriting or smudges."
        )

        candidate_models = self._build_model_chain(active_model)
        last_error: Optional[Exception] = None
        max_attempts_per_model = 2
        deadline = time.monotonic() + 22.0  # Stay safely within serverless request timeouts

        for candidate in candidate_models:
            if time.monotonic() > deadline:
                break
            for attempt in range(max_attempts_per_model):
                if time.monotonic() > deadline:
                    break
                try:
                    logger.info(f"Invoking Gemini model: {candidate} (attempt {attempt + 1}/{max_attempts_per_model}) for ledger extraction...")
                    response = self.client.models.generate_content(
                        model=candidate,
                        contents=[pil_image, prompt],
                        config=types.GenerateContentConfig(
                            system_instruction=SYSTEM_PROMPT,
                            response_mime_type="application/json",
                            response_schema=LedgerExtractionResult,
                            temperature=0.1,
                        )
                    )

                    if not response.text:
                        raise ValueError("Empty response received from Gemini API.")

                    data = json.loads(response.text)
                    return LedgerExtractionResult(**data)

                except Exception as err:
                    last_error = err
                    err_str = str(err).upper()
                    if any(tok in err_str for tok in ("401", "UNAUTHENTICATED", "API_KEY_INVALID", "API KEY NOT VALID")):
                        raise ValueError("Invalid Gemini API key. Please check GEMINI_API_KEY in your environment settings.") from err

                    is_transient = any(
                        tok in err_str
                        for tok in ("503", "UNAVAILABLE", "429", "RESOURCE_EXHAUSTED", "TIMEOUT", "500", "INTERNAL")
                    )
                    logger.warning(f"Model {candidate} attempt {attempt + 1} failed: {err}")
                    if is_transient and attempt < max_attempts_per_model - 1:
                        delay = 0.5 * (2 ** attempt)
                        if time.monotonic() + delay < deadline:
                            time.sleep(delay)
                            continue
                    break

        raise last_error or RuntimeError("All Gemini models failed during extraction.")

    @staticmethod
    def _build_model_chain(primary: str) -> List[str]:
        """Return deduplicated ordered fallback chain of Gemini multimodal models."""
        candidates = [
            primary,
            settings.FALLBACK_MODEL,
            "gemini-2.5-flash",
            "gemini-2.5-flash-lite",
            "gemini-2.0-flash",
            "gemini-3.8-flash",
            "gemini-3.5-flash",
        ]
        seen = set()
        ordered: List[str] = []
        for m in candidates:
            if m and m not in seen:
                seen.add(m)
                ordered.append(m)
        return ordered

extractor = GeminiLedgerExtractor()
