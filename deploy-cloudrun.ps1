<#
.SYNOPSIS
  Deploy LedgerLens to Google Cloud Run on Windows PowerShell
#>
param(
    [string]$Account = "",
    [string]$Project = "",
    [string]$Region = "asia-south1"
)

Write-Host "========================================================================" -ForegroundColor Cyan
Write-Host "  🚀 Deploying LedgerLens to Google Cloud Run" -ForegroundColor Cyan
Write-Host "========================================================================" -ForegroundColor Cyan

# Check gcloud
if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Error: Google Cloud SDK (gcloud) is not found in PATH." -ForegroundColor Red
    exit 1
}

# Switch account if provided (e.g. .me hackathon account)
if ($Account -ne "") {
    Write-Host "Setting active gcloud account to: $Account" -ForegroundColor Yellow
    gcloud config set account $Account
}

if ($Project -ne "") {
    Write-Host "Setting active GCP project to: $Project" -ForegroundColor Yellow
    gcloud config set project $Project
}

$activeAccount = gcloud config get-value account 2>$null
$activeProject = gcloud config get-value project 2>$null

Write-Host "Active Account: $activeAccount" -ForegroundColor Green
Write-Host "Target Project: $activeProject" -ForegroundColor Green
Write-Host "Target Region:  $Region" -ForegroundColor Green

# Extract Gemini API Key from .env
$geminiKey = ""
if (Test-Path ".env") {
    $line = Get-Content ".env" | Where-Object { $_ -match "^GEMINI_API_KEY=" } | Select-Object -First 1
    if ($line) {
        $geminiKey = $line.Split('=', 2)[1].Trim('"').Trim("'")
    }
}

if ($geminiKey -eq "") {
    $geminiKey = Read-Host "Enter Gemini API Key"
}

Write-Host "Enabling Google Cloud Run and Cloud Build APIs..." -ForegroundColor Yellow
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com --project=$activeProject

Write-Host "Deploying source code directly to Google Cloud Run..." -ForegroundColor Yellow
gcloud run deploy ledgerlens `
    --source . `
    --region $Region `
    --platform managed `
    --allow-unauthenticated `
    --set-env-vars "GEMINI_API_KEY=$geminiKey,PRIMARY_MODEL=gemini-3.8-flash" `
    --project $activeProject

$serviceUrl = gcloud run services describe ledgerlens --platform managed --region $Region --format "value(status.url)" --project $activeProject

Write-Host "========================================================================" -ForegroundColor Cyan
Write-Host "  ✅ Deployment Complete!" -ForegroundColor Green
Write-Host "  🌐 Live Public Cloud Run URL: $serviceUrl" -ForegroundColor Green
Write-Host "========================================================================" -ForegroundColor Cyan
