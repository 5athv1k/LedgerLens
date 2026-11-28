#!/usr/bin/env bash
# ==============================================================================
# LedgerLens - Google Cloud Run One-Click Deployment Script
# ==============================================================================
set -e

SERVICE_NAME="ledgerlens"
REGION="${GCP_REGION:-asia-south1}"

echo "========================================================================"
echo "  🚀 Deploying LedgerLens to Google Cloud Run"
echo "========================================================================"

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo "❌ Error: Google Cloud SDK (gcloud) is not installed."
    exit 1
fi

# Print active credentialed accounts
echo "Current credentialed accounts:"
gcloud auth list

# Check if user passed an account parameter or .me account
if [ -n "$1" ]; then
    echo "Switching active gcloud account to: $1"
    gcloud config set account "$1"
fi

ACTIVE_ACCOUNT=$(gcloud config get-value account 2>/dev/null)
CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null)

echo "Active Account: $ACTIVE_ACCOUNT"
echo "Target Project: $CURRENT_PROJECT"
echo "Target Region:  $REGION"

# Enable required GCP APIs if needed
echo "Enabling Cloud Run and Artifact Registry APIs..."
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com --project="$CURRENT_PROJECT"

# Read Gemini API Key from .env if present
if [ -f ".env" ]; then
    GEMINI_KEY=$(grep -E "^GEMINI_API_KEY=" .env | cut -d '=' -f2- | tr -d '"' | tr -d "'")
fi

if [ -z "$GEMINI_KEY" ]; then
    echo "⚠️ Warning: GEMINI_API_KEY not found in .env. Prompting for API key..."
    read -r -p "Enter Gemini API Key: " GEMINI_KEY
fi

# Deploy directly from source to Cloud Run
echo "Building container and deploying to Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
    --source . \
    --region "$REGION" \
    --platform managed \
    --allow-unauthenticated \
    --set-env-vars "GEMINI_API_KEY=$GEMINI_KEY,PRIMARY_MODEL=gemini-3.8-flash" \
    --project "$CURRENT_PROJECT"

SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" --platform managed --region "$REGION" --format 'value(status.url)' --project "$CURRENT_PROJECT")

echo "========================================================================"
echo "  ✅ Deployment Complete!"
echo "  🌐 Live Public Cloud Run URL: $SERVICE_URL"
echo "========================================================================"
