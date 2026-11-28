# Multi-stage lightweight Python Dockerfile for GCP Cloud Run
FROM python:3.11-slim

# Prevent Python from writing .pyc and buffer outputs
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=8080

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy and install python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy application files
COPY app/ ./app/
COPY static/ ./static/
COPY generate_samples.py .

# Generate sample ledger images inside the container
RUN python generate_samples.py

# Ensure uploads directory exists
RUN mkdir -p /app/uploads

EXPOSE 8080

# Run uvicorn on $PORT (Default 8080 for Cloud Run)
CMD exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT}
