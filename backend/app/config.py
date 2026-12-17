import os
from dotenv import load_dotenv

load_dotenv()

# Gemini configuration. Keep the API key on the server; never expose it as VITE_*.
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_VISION_MODEL = os.getenv("GEMINI_VISION_MODEL", "") or GEMINI_MODEL
AI_TIMEOUT_SECONDS = float(os.getenv("AI_TIMEOUT_SECONDS", "90"))
DATABASE_PATH = os.getenv("DATABASE_PATH", "./learnbridge.sqlite3")
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "20"))
TESSERACT_LANG = os.getenv("TESSERACT_LANG", "eng+ben+hin")
# Accept both the explicit allow-list and the single-origin variable used by
# common hosting setups. Never use a wildcard with credentialed requests.
_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173")
_frontend_url = os.getenv("FRONTEND_URL", "").strip()
CORS_ORIGINS = list(dict.fromkeys(
    [origin.strip().rstrip("/") for origin in _origins.split(",") if origin.strip()]
    + ([_frontend_url.rstrip("/")] if _frontend_url else [])
))
