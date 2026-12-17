# LearnBridge AI — Round 2 engineering notes

## GHCI ’27 fit

The project is being developed for the **Accessible Learning** challenge under the GHCI ’27 theme **Human-Centered AI: Solving for Scale, Solving for All**. The first user group remains visually impaired school students. English, Bengali and Hindi are initial language targets. The design uses a browser-based interface and common document formats to avoid requiring specialist reading hardware for the demo; accessibility, language quality and affordability still need user evaluation.

## Changes made during the Round 2 refactor

- Added `/health` as a deployment-friendly health route while retaining `/api/health` for compatibility.
- Made CORS configuration accept the deployed `FRONTEND_URL` as well as the `CORS_ORIGINS` allow-list, avoiding a common Render/Vercel configuration mismatch.
- Bounded PDF reads to the configured upload limit plus one byte before rejecting an oversized upload.
- Grouped retrieval chunks by original PDF page in the reader API. This prevents a long page split into multiple retrieval chunks from appearing as several separate pages in the reading interface.
- Tightened request schemas: supported response languages are explicitly English, Bengali and Hindi; quiz difficulty is constrained; unexpected request fields are rejected.
- Validated generated quiz structure before returning it to the frontend, including four options and an in-range correct answer index.
- Set the browser speech utterance locale from the selected interface language and added a graceful microphone-start fallback.
- Reset reader navigation when a new PDF is selected and require every quiz question to be answered before scoring.
- Corrected the avatar initials to match LearnBridge AI.

## Current architecture

1. **Frontend:** React 18 + Vite; browser speech synthesis and speech recognition where supported.
2. **API:** FastAPI with Pydantic request validation and CORS.
3. **Document processing:** PyMuPDF text extraction; Tesseract OCR fallback for image-based pages (English, Bengali and Hindi language data must be installed).
4. **Retrieval:** TF-IDF character n-gram similarity as a lightweight multilingual baseline.
5. **Generative AI:** Gemini text generation for chapter tutoring, maths guidance and quizzes; Gemini vision for diagram descriptions.
6. **Prototype persistence:** SQLite stores document metadata and extracted chunks locally.

## Validation status and known limitations

- Python source files pass bytecode compilation (`compileall`).
- Full backend integration tests were not run in this environment because the `google-genai` SDK and live Gemini credentials are not configured.
- The frontend production build was not verified because package installation did not complete in the available environment.
- No learner pilot, accessibility audit or measured learning-outcome study has been completed.
- SQLite is local prototype storage; the current service has no user authentication or per-user document ownership. Do not upload personal student data.
- Gemini calls require network access and a valid API key. Browser speech support varies by browser, device and language. Bengali/Hindi OCR and speech quality must be checked on the actual demo setup.

## Next validation priorities

1. Install dependencies and run backend API tests plus a Vite production build.
2. Test representative text PDFs and scanned PDFs in all three target languages.
3. Verify speech output and voice input on the exact laptop/mobile browser used in the demo.
4. Conduct keyboard and screen-reader checks with people who use assistive technology.
5. Design a small, consent-based evaluation with educators and visually impaired learners before making impact claims.
