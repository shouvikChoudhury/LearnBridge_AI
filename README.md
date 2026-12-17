# LearnBridge AI

**LearnBridge AI** is a proposed multilingual, voice-first GenAI learning companion, initially focused on helping visually impaired school students access textbooks, understand diagrams and practise independently. The included codebase is a prototype starting point—not a validated or production-ready educational service.

## GHCI challenge alignment

LearnBridge AI is designed for the **Accessible Learning** challenge within GHCI’s theme, **Human-Centered AI: Solving for Scale, Solving for All**. It puts Generative AI at the centre of the learning experience while focusing on barriers across language and visual ability. The first pilot is deliberately scoped around visually impaired school students; the broader design goal is to make learning material more usable across different devices, languages and resource constraints. A priority pilot group is visually impaired school students who face barriers when textbooks and diagrams are available only in visual formats. English, Bengali and Hindi are the initial language focus.

## Current code capabilities

- React + Vite frontend and FastAPI backend.
- PDF text extraction with PyMuPDF and OCR fallback through Tesseract.
- Gemini-powered textbook question answering using retrieved textbook passages.
- Tutor responses can explain simply, summarize key points or walk through an idea step by step, with answers grounded in retrieved textbook passages.
- Gemini image understanding for educational diagram descriptions.
- Step-by-step mathematics explanations and chapter-based multiple-choice quizzes.
- Browser speech synthesis and speech recognition where supported.
- English, Bengali and Hindi response-language selection.
- Keyboard navigation, visible focus indicators and adjustable speech speed.

These are capabilities present in the supplied codebase, not claims of user testing, learning gains or production deployment.

## Local setup

### Backend
```bash
cd backend
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
```
Add your Google AI Studio key as `GEMINI_API_KEY` in `backend/.env`. Keep it on the backend only; never place it in frontend source or a `VITE_*` variable.

Install Tesseract with English, Bengali and Hindi language data:
- Ubuntu/Debian: `sudo apt-get install tesseract-ocr tesseract-ocr-eng tesseract-ocr-ben tesseract-ocr-hin`
- macOS: install Tesseract and the `ben` / `hin` trained data files.

Run:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
API docs: http://localhost:8000/docs

### Frontend
In another terminal:
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:5173. Set `VITE_API_URL` to the backend URL if it is not running at `http://localhost:8000`.

## Deployment

The included `render.yaml` configures the FastAPI backend for Render. Deploy the React/Vite frontend separately from the `frontend` directory on Vercel. Follow `docs/FREE_TIER_DEPLOYMENT.md` for the environment variables and CORS setup. The setup is intended for a limited demonstration using available free-tier services and Google AI Studio's available quota. Provider quotas, model availability and free-plan terms can change. Do not enable paid billing if the requirement is a strict zero-spend demo. Render free services may sleep and have ephemeral filesystems; do not promise persistent student records or uninterrupted availability.

## Important limitations and responsible use

- This is a prototype codebase, not a certified assistive product or a completed school deployment.
- OCR, Bengali/Hindi pronunciation, browser speech support and AI-generated explanations must be tested on target devices and real course material.
- The current TF-IDF retrieval is a lightweight baseline, not robust semantic retrieval.
- The current local SQLite storage is for demonstration, not multi-user production.
- Do not upload identifiable student data or confidential school records to a free AI service. For any pilot involving minors, obtain school and guardian approvals and complete privacy and safeguarding reviews.
- Evaluate with learners and educators, including accessibility checks and a before/after measure of content access or comprehension, before making impact claims.

## API routes

- `POST /api/documents/upload`
- `GET /api/documents/{document_id}/pages`
- `POST /api/tutor/ask`
- `POST /api/tutor/quiz`
- `POST /api/tutor/evaluate`
- `POST /api/tutor/math`
- `POST /api/vision/describe`
- `GET /health` and `GET /api/health`
