# Security, privacy and responsible AI checklist

This is a hackathon prototype, not a production-ready service.

## Before a real student pilot
- Obtain school and parent/guardian approval for minors.
- Conduct a privacy and safeguarding review.
- Publish a clear privacy notice and retention/deletion policy.
- Add authentication, authorisation, per-user document ownership and rate limiting.
- Use HTTPS and encrypt data at rest.
- Restrict file types and sizes; malware-scan uploads.
- Isolate PDF/OCR processing and enforce timeouts/resource limits.
- Add a document deletion endpoint and scheduled retention cleanup.
- Avoid collecting names, addresses, biometrics or unnecessary personal information.
- Do not use student conversations to train models without a separate lawful basis and explicit approvals.

## Responsible AI
- Ground answers in retrieved chapter passages; show page references.
- State uncertainty and refuse to invent missing content.
- Review OCR and diagram descriptions with educators and learners with visual disabilities and other accessibility needs.
- For diagrams, describe visible content and avoid unsupported inference.
- Make a transcript available for all generated speech.
- Test pronunciation, language quality, navigation and screen-reader compatibility.
- Ensure students can stop speech and recover from errors.

## Known prototype limitations
- SQLite and local storage are suitable for a demo, not concurrent production use.
- TF-IDF retrieval is a simple baseline; replace with multilingual embeddings and a persistent vector index for scale.
- Browser speech recognition/synthesis varies by browser, operating system and language.
- OCR requires Tesseract installed on the backend host.
- A vision-capable model is required for diagram explanation.

## Gemini configuration and multilingual notes
- The backend uses the `google-genai` SDK. Set `GEMINI_API_KEY` only in the backend environment; never prefix it with `VITE_` or place it in frontend code.
- `GEMINI_MODEL` and `GEMINI_VISION_MODEL` default to `gemini-3.5-flash-lite`, which passed a live text-tutor check. Confirm that both selected model IDs are enabled for the project's Google AI Studio key before a live demo.
- OCR uses `TESSERACT_LANG=eng+ben+hin`; the server must have all three Tesseract trained-data packages installed. The included backend Dockerfile installs them.
- Character n-gram retrieval is a lightweight multilingual baseline, not a semantic multilingual embedding model. Evaluate retrieval quality on real English, Bengali and Hindi textbooks before a student pilot.
- Browser speech recognition and speech synthesis are not guaranteed to support every language on every device. Test Bengali (`bn-IN`) and Hindi (`hi-IN`) on the actual demo devices and retain keyboard/text fallbacks.
