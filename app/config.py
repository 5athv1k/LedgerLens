import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

IS_VERCEL: bool = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))
WRITABLE_DIR: Path = Path("/tmp") if IS_VERCEL else BASE_DIR

class Settings:
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    # Default to stable multimodal reasoning model with automatic fallback chain
    PRIMARY_MODEL: str = os.getenv("PRIMARY_MODEL", "gemini-2.5-flash")
    FALLBACK_MODEL: str = os.getenv("FALLBACK_MODEL", "gemini-2.0-flash")
    PORT: int = int(os.getenv("PORT", "8080"))
    HOST: str = os.getenv("HOST", "0.0.0.0")
    DATABASE_PATH: Path = WRITABLE_DIR / "ledgerlens.db"
    UPLOAD_DIR: Path = WRITABLE_DIR / "uploads"
    STATIC_DIR: Path = BASE_DIR / "static"

settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
