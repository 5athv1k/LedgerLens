# LedgerLens 🔍📖
### Autonomous Multimodal Khata Digitization & Payment Risk Intelligence

> **Gemini 3 & 4 Live Sprint Hackathon Submission**  
> **Track:** Finance | Credit Records & Payment Risk  
> **Target Audience:** Indian Kirana & Small Retail Store Owners, Family Members, Accountants  
> **Built with:** Gemini 3.8 / 4 Multimodal, Structured Outputs, Python Arithmetic Verifier, FastAPI, Cloud Run

---

## 💡 The Problem
Across India and South Asia, millions of small neighborhood grocery shops (*Kirana* stores) track credit (*Udhaar*) in physical paper notebooks (*Bahi-Khata*). 
- Years of invaluable credit history cannot transition to modern digital bookkeeping apps because manually retyping hundreds of pages is painful and error-prone.
- Handwriting is often hurried, cursive, smudged, or written in regional languages (**Kannada, Hindi, Marathi, Gujarati, English**).
- Merchants lose track of overdue aging debt, leading to catastrophic cash-flow crunches.

## 🚀 The Solution: LedgerLens
**LedgerLens** transforms physical credit registers into an audit-verified digital ledger with a 4-step workflow:

```
[ 1. Snap ]  ──▶  [ 2. Read (Gemini) ]  ──▶  [ 3. Verify (Python) ]  ──▶  [ 4. Act (Risk & Reminders) ]
Physical photo   Multilingual extraction     Deterministic arithmetic    Aging schedule, risk scores,
Kannada/Hindi    + confidence & bboxes      cross-checks column totals   multilingual WhatsApp drafts (HITL)
```

---

## ⚡ Core Innovations & Features

### 1. Multilingual Multimodal Extraction
- Powered by `gemini-3.8-flash` / `gemini-4-neon`.
- Natively reads regional scripts (e.g. Kannada `ರಮೇಶ್ ಅಣ್ಣ`, Hindi `अनीता शर्मा`) and provides English transliterations alongside original script text.
- Extracts dates, items/goods descriptions, transaction types (`DEBIT` / Udhaar vs `CREDIT` / Jama), amounts, and line-level stated running balances.
- Returns normalized bounding boxes `[ymin, xmin, ymax, xmax]` for each line.

### 2. Deterministic Python Arithmetic Verification
- **LLMs can make arithmetic mistakes; accounting math cannot tolerate errors.**
- A dedicated Python validation engine audits the extraction:
  $$\text{Calculated Debit} = \sum \text{Debit Rows}$$
  $$\text{Calculated Credit} = \sum \text{Credit Rows}$$
  $$\text{Calculated Net Balance} = \text{Calculated Debit} - \text{Calculated Credit}$$
- Flags **Arithmetic Mismatches**, **Balance Drift**, and **Low-Confidence OCR** before any entry is committed.

### 3. Human-in-the-Loop (HITL) Verification Audit Room
- Per the Gemini Hackathon safety principles, actions that affect finances require human oversight.
- The interactive Audit Room allows the shopkeeper to inspect highlighted fields, edit cells inline, and click **"Approve & Commit to Khata"**.

### 4. Payment Delay Risk Engine & Dues Dashboard
- Computes rule-based risk scores (0–100) and classifications (**LOW / MEDIUM / HIGH**):
  - **Aging Duration (45% weight)**: Delays exceeding 15, 30, and 60 days.
  - **Repayment Velocity (35% weight)**: Ratio of total payments made vs credit extended.
  - **Exposure Volume (20% weight)**: Magnitude of outstanding credit.
- Interactive Aging Schedule chart (0-14d, 15-30d, 31-60d, 60+d).

### 5. Culturally Resonant Multilingual Reminders (WhatsApp 1-Click)
- Drafts payment reminders in **English**, **हिंदी (Hindi)**, or **ಕನ್ನಡ (Kannada)**.
- Selectable tones:
  - *Polite & Friendly* (for regular customers)
  - *Gentle Reminder* (15–30 days pending)
  - *Firm & Urgent* (30+ days overdue)
- Generates click-to-chat WhatsApp links (`https://wa.me/?text=...`). **Nothing is dispatched automatically without the merchant's explicit click.**

---

## 🏆 3-Minute Live Demo Walkthrough (For Hackathon Judges)

LedgerLens includes **3 pre-loaded real ledger presets** in `static/samples/` so anyone can test the system in seconds:

1. **Preset A: Karnataka Kirana (Kannada + English)**
   - Click "Karnataka Kirana" under Instant Judging Demos.
   - Watch Gemini 3.8 extract 8 handwritten entries, preserving original Kannada characters (`ರಮೇಶ್ ಅಣ್ಣ`, `ಸುರೇಶ್`).
   - Notice the Python Verifier confirm that stated total debit ₹11,280 and credit ₹4,500 match line calculations with zero error.
2. **Preset B: Shri Ganesh Kirana (Hindi Devanagari)**
   - Click "Shri Ganesh Bhandar".
   - Shows Hindi Devanagari parsing (`विक्रम सिंह`, `शर्माजी`, `सुनीता बेन`), categorizing *Rokda Jama* (cash) vs *Baaki* (credit).
3. **Preset C: Rao & Sons (Arithmetic Mismatch Stress Test)**
   - Demonstrates the safety boundary: The physical page states a total debit of ₹7,450, but actual line sums equal ₹6,450.
   - The Python engine flags a **CRITICAL Arithmetic Mismatch of ₹1,000**, highlighting the row for human review before saving!

---

## 🛠️ Architecture & Tech Stack

- **Backend:** FastAPI, Python 3.11, Pydantic v2, SQLite, Pillow
- **AI / LLM:** Google GenAI SDK (`google-genai>=3.2.0`), `gemini-3.8-flash`
- **Frontend:** Responsive Single Page Application, Tailwind CSS, Chart.js, Lucide Icons
- **Deployment:** Docker, Google Cloud Run, Cloud Build

---

## 🚀 Deployment to Google Cloud Run

### Option A: Using the Automated PowerShell Script (Windows)
If using the provided hackathon `.me` account with credits:
```powershell
.\deploy-cloudrun.ps1 -Account "your-hackathon-account@yourdomain.me" -Region "asia-south1"
```

### Option B: Using the Bash Script (Linux / macOS / Cloud Shell)
```bash
chmod +x deploy-cloudrun.sh
./deploy-cloudrun.sh "your-hackathon-account@yourdomain.me"
```

### Option C: Manual gcloud CLI Deployment
```bash
# 1. Switch to your .me hackathon account
gcloud config set account "your-hackathon-account@yourdomain.me"

# 2. Set your active project (or create one)
gcloud config set project "your-gcp-project-id"

# 3. Enable Cloud Run and Cloud Build
gcloud services enable run.googleapis.com cloudbuild.googleapis.com

# 4. Deploy directly from source
gcloud run deploy ledgerlens \
    --source . \
    --region asia-south1 \
    --platform managed \
    --allow-unauthenticated \
    --set-env-vars "GEMINI_API_KEY=your_api_key_here,PRIMARY_MODEL=gemini-3.8-flash"
```

---

## 💻 Local Quickstart

```bash
# 1. Clone repository & install dependencies
pip install -r requirements.txt

# 2. Configure .env
cp .env.example .env
# Ensure GEMINI_API_KEY is populated

# 3. Run sample generator
python generate_samples.py

# 4. Run tests
python -m pytest -v

# 5. Start dev server
uvicorn app.main:app --reload --port 8080
```
Open your browser at **`http://localhost:8080`**.
