# LearnBridge AI — Render + Vercel demo deployment

This guide deploys the **FastAPI backend to Render** and the **React/Vite frontend to Vercel**. It is a demonstration setup, not production infrastructure.

## 1. Deploy the backend on Render

1. Push the repository to GitHub. Confirm that `.env`, API keys, local databases and uploaded PDFs are not committed.
2. In Render, choose **New → Web Service** and connect the repository.
3. Set the backend root directory to `backend`.
4. Use the settings below (also represented in the repository's `render.yaml`):

| Setting | Value |
|---|---|
| Runtime | Python |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/health` |

`backend/apt.txt` lists Tesseract and its English, Bengali and Hindi language packs for hosts that support Render's `apt.txt` installation mechanism. If OCR is unavailable on the selected runtime, text-based PDFs can still be used; scanned PDFs need OCR.

Set these environment variables in Render:

```env
GEMINI_API_KEY=your_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_VISION_MODEL=gemini-3.5-flash-lite
FRONTEND_URL=https://your-project.vercel.app
MAX_UPLOAD_MB=15
TESSERACT_LANG=eng+ben+hin
```

The default model IDs above were verified with a live text-tutor request. Confirm that both text and vision model IDs are enabled for your Google AI Studio project before the demo. Keep `GEMINI_API_KEY` on the backend only. `FRONTEND_URL` is added to the CORS allow-list by the application; alternatively, add multiple origins to `CORS_ORIGINS` as a comma-separated list.

After deployment, check `https://your-backend.onrender.com/health`. The expected response is a small JSON object with `status: ok`.

## 2. Deploy the frontend on Vercel

1. In Vercel, import the same GitHub repository.
2. Set the root directory to `frontend`.
3. Use build command `npm run build` and output directory `dist` (Vercel usually detects Vite automatically; `frontend/vercel.json` also defines these settings).
4. Add this environment variable:

```env
VITE_API_URL=https://your-backend.onrender.com
```

5. Deploy and copy the Vercel deployment URL.
6. Return to Render and set `FRONTEND_URL` to the exact Vercel origin, then redeploy the backend.

## 3. Verify the demo flow

- Open the Vercel URL and upload a non-sensitive sample PDF.
- Confirm the reader shows original PDF page numbers, including pages split into multiple retrieval chunks.
- Test a chapter-grounded tutor question and verify its cited page numbers.
- Test a diagram image, a maths explanation and quiz generation.
- Check English, Bengali and Hindi response settings and speech on the actual demo browser/device.
- Test the deployed health endpoint after the backend has been idle.

## Free-tier and privacy limits

- Free backend instances may sleep when idle, causing cold starts.
- Local SQLite and uploaded document data may be lost when an ephemeral instance restarts or is redeployed. Re-upload sample material for demos; do not promise durable records.
- AI provider quotas, model availability and free-plan terms can change. Check the current terms and quotas before the demo; do not assume unlimited free requests.
- Do not upload identifiable student data, school records or confidential material. The prototype has no authentication or per-user document ownership. A real pilot requires school/guardian approvals, a privacy and safeguarding review, secure storage, access control and a retention/deletion policy.
