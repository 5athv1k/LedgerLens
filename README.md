<div align="center">

# LedgerLens 

**Autonomous Multimodal Khata Digitization & Payment Risk Intelligence**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Cloud_Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://ledgerlens-6jv2zagohq-el.a.run.app)
[![Powered by Gemini](https://img.shields.io/badge/Gemini-3.8_Flash-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Region](https://img.shields.io/badge/Region-asia--south1_(Mumbai)-34A853?style=for-the-badge&logo=googlecloud&logoColor=white)](https://ledgerlens-6jv2zagohq-el.a.run.app)

[Live App](https://ledgerlens-6jv2zagohq-el.a.run.app) · [Architecture](#architecture) · [Core Capabilities](#core-capabilities) · [Demo Walkthrough](#3-minute-demo-walkthrough) · [Quickstart](#local-quickstart) · [Deploy](#deploy-to-google-cloud-run)

</div> 

---

> [!IMPORTANT]
> **Live Deployment (Google Cloud Run — `asia-south1`)**
> - **Primary Website URL:** [`https://ledgerlens-6jv2zagohq-el.a.run.app`](https://ledgerlens-6jv2zagohq-el.a.run.app)
> - **Direct GCP URL:** [`https://ledgerlens-850406441051.asia-south1.run.app`](https://ledgerlens-850406441051.asia-south1.run.app)
> - **Project ID:** `geminisprints26blr-3856` · **Revision:** `ledgerlens-00001-hml`

---

## Overview

Across India and South Asia, millions of neighborhood grocery shops (*Kirana* stores) record customer credit (*Udhaar*) in handwritten paper registers (*Bahi-Khata*). Transitioning these registers to digital bookkeeping is blocked by hurried handwriting, regional scripts (**Kannada, Hindi, Marathi, Gujarati, English**), and the high cost of manual data entry.

**LedgerLens** converts physical credit registers into an **audit-verified digital ledger** using Gemini multimodal extraction paired with deterministic Python arithmetic verification and Human-in-the-Loop (HITL) controls.

---

## Architecture

```mermaid
flowchart LR
    A["1. Snap<br/>Handwritten Khata Photo"] --> B["2. Read (Gemini)<br/>Multilingual OCR + BBoxes"]
    B --> C["3. Verify (Python)<br/>Deterministic Math Audit"]
    C --> D{"Discrepancy<br/>or Low Confidence?"}
    D -- "Flagged" --> E["HITL Audit Room<br/>Inline Edit & Approve"]
    D -- "Verified" --> F["SQLite Khata DB"]
    E --> F
    F --> G["4. Act<br/>Risk Engine · AI Copilot · WhatsApp HITL"]
```

### Verification & Safety Principle

> [!NOTE]
> **LLMs are probabilistic; accounting math must be deterministic.**
> Gemini extracts structured rows, scripts, bounding boxes, and page totals—then a dedicated Python verification engine audits every calculation before any record is committed to the ledger.

$$\text{Calculated Debit} = \sum \text{Debit Rows} \qquad \text{Calculated Credit} = \sum \text{Credit Rows} \qquad \text{Calculated Net} = \text{Calculated Debit} - \text{Calculated Credit}$$

---

## Core Capabilities

| Capability | Implementation | Key Benefit |
| :--- | :--- | :--- |
| **Multilingual Multimodal OCR** | `gemini-3.8-flash` (fallback: `gemini-3.5-flash`) via `google-genai` | Preserves native scripts (Kannada, Hindi Devanagari, English) with transliteration and `[ymin, xmin, ymax, xmax]` spatial bounding boxes |
| **Deterministic Math Verifier** | Python validation engine (`app/verifier.py`) | Detects arithmetic mismatches, running-balance drift, and low-confidence OCR lines prior to DB commit |
| **HITL Verification Audit Room** | Interactive visual inspection & inline cell editor | Highlights flagged rows against the original ledger image before **"Approve & Commit to Khata"** |
| **Payment Delay Risk Engine** | Weighted scoring (`0–100`, `LOW` / `MEDIUM` / `HIGH`) | Combines **Aging Duration (45%)**, **Repayment Velocity (35%)**, and **Exposure Volume (20%)** with aging buckets (`0–14d`, `15–30d`, `31–60d`, `60+d`) |
| **AI Khata Copilot** | Floating interactive assistant (`POST /api/chat`) | Answers natural-language queries over live customer dues, risk buckets, and overdue accounts |
| **Multilingual WhatsApp Reminders** | Click-to-chat (`wa.me`) drafts in English, हिंदी, ಕನ್ನಡ | Three selectable tones (*Polite*, *Gentle*, *Firm & Urgent*) with explicit merchant approval required |

---

## 3-Minute Demo Walkthrough

LedgerLens ships with **pre-loaded ledger presets** in [`static/samples/`](static/samples/) so judges and reviewers can test the full pipeline immediately on the [live app](https://ledgerlens-6jv2zagohq-el.a.run.app) or locally.

<details>
<summary><b>Preset A: Karnataka Kirana (Kannada + English)</b> — Zero-error multilingual extraction</summary>

1. Select **Karnataka Kirana** under *Instant Judging Demos*.
2. `gemini-3.8-flash` extracts 8 handwritten entries while preserving Kannada script (`ರಮೇಶ್ ಅಣ್ಣ`, `ಸುರೇಶ್`) alongside English transliterations.
3. The Python Verifier confirms that the stated total debit (`₹11,280`) and credit (`₹4,500`) match the sum of extracted rows with zero arithmetic error.

</details>

<details>
<summary><b>Preset B: Shri Ganesh Kirana (Hindi Devanagari)</b> — Mixed credit & cash categorization</summary>

1. Select **Shri Ganesh Bhandar**.
2. Extracts Hindi Devanagari entries (`विक्रम सिंह`, `शर्माजी`, `सुनीता बेन`), classifying *Rokda Jama* (cash payments) as `CREDIT` and *Baaki* (credit) as `DEBIT`.

</details>

<details>
<summary><b>Preset C: Rao & Sons (Arithmetic Mismatch Stress Test)</b> — Deterministic safety boundary</summary>

1. Select **Rao & Sons**.
2. The physical register states a total debit of `₹7,450`, while the actual line items sum to `₹6,450`.
3. The Python Verifier flags a **CRITICAL Arithmetic Mismatch of ₹1,000** and highlights the discrepancy in the HITL Audit Room before allowing database commit.

</details>

---

## Interactive Reference

<details>
<summary><b>API Endpoints (`app/main.py`)</b> — FastAPI REST & SPA routes</summary>

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the single-page web application (`static/index.html`) |
| `GET` | `/api/health` | Health check and active Gemini model status |
| `POST` | `/api/scan` | Uploads/selects a ledger image, runs Gemini extraction + Python verification |
| `POST` | `/api/commit` | Commits human-verified ledger entries to SQLite (`ledgerlens.db`) |
| `GET` | `/api/dashboard` | Returns aggregated dues, aging schedule, and customer risk scores |
| `GET` | `/api/customer/{customer_name}/reminder` | Generates a multilingual WhatsApp reminder draft |
| `POST` | `/api/reminder/approve` | Logs explicit merchant approval for a reminder draft |
| `POST` | `/api/chat` | Queries the AI Khata Copilot against live ledger state |
| `GET` | `/api/export/csv` | Exports the verified digital khata as CSV |

</details>

<details>
<summary><b>Repository Structure</b></summary>

```text
LedgerLens/
├── app/
│   ├── config.py              # Environment settings & Gemini model configuration
│   ├── database.py            # SQLite persistence layer
│   ├── gemini_service.py      # Multimodal extraction & AI Copilot integration
│   ├── main.py                # FastAPI application & REST endpoints
│   ├── models.py              # Pydantic v2 schemas
│   ├── risk_engine.py         # Payment delay risk scoring & aging buckets
│   └── verifier.py            # Deterministic Python arithmetic audit engine
├── static/
│   ├── index.html             # Responsive SPA frontend
│   ├── app.js                 # Audit Room, bounding boxes, Chart.js, Copilot UI
│   ├── styles.css             # Hybrid design system tokens & layout
│   └── samples/               # Pre-loaded Kannada, Hindi, and stress-test ledgers
├── tests/
│   ├── test_api.py            # API integration tests
│   └── test_verifier.py       # Deterministic verifier unit tests
├── Dockerfile                 # Multi-stage lightweight Cloud Run container
├── deploy-cloudrun.sh         # Automated Bash deployment script
├── deploy-cloudrun.ps1        # Automated PowerShell deployment script
├── generate_samples.py        # Synthetic ledger image generator
└── requirements.txt           # Python dependencies
```

</details>

<details>
<summary><b>Tech Stack</b></summary>

- **Backend:** FastAPI, Python 3.11, Pydantic v2, SQLite, Pillow
- **AI / LLM:** Google GenAI SDK (`google-genai>=3.2.0`), `gemini-3.8-flash` (fallback `gemini-3.5-flash`)
- **Frontend:** Vanilla JS SPA, Tailwind CSS, Chart.js, Lucide Icons, Web Speech Synthesis, UPI QR
- **Infrastructure:** Docker, Google Cloud Build, Google Cloud Run (`asia-south1`)

</details>

---

## Local Quickstart

```bash
# 1. Clone the repository
git clone https://github.com/5athv1k/LedgerLens.git
cd LedgerLens

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment variables
cp .env.example .env
# Add your GEMINI_API_KEY to .env

# 4. Generate sample ledger images
python generate_samples.py

# 5. Run the test suite
python -m pytest -v

# 6. Start the local server
uvicorn app.main:app --reload --port 8080
```

Open [`http://localhost:8080`](http://localhost:8080) in your browser.

---

## Deploy to Google Cloud Run

<details>
<summary><b>Option A: Automated Script (Linux / macOS / Windows)</b></summary>

**Linux / macOS / Cloud Shell:**
```bash
chmod +x deploy-cloudrun.sh
./deploy-cloudrun.sh "devstar3856@gcplab.me"
```

**Windows (PowerShell):**
```powershell
.\deploy-cloudrun.ps1 -Account "devstar3856@gcplab.me" -Region "asia-south1"
```

</details>

<details>
<summary><b>Option B: Manual <code>gcloud</code> CLI Deployment</b></summary>

```bash
gcloud config set account "devstar3856@gcplab.me"
gcloud config set project "geminisprints26blr-3856"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com

gcloud run deploy ledgerlens \
  --source . \
  --region asia-south1 \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars "GEMINI_API_KEY=your_api_key_here,PRIMARY_MODEL=gemini-3.8-flash"
```

</details>

---

<div align="center">
<sub>Built for the Gemini 3 & 4 Live Sprint Hackathon · Track: Finance, Credit Records & Payment Risk</sub>
</div>
