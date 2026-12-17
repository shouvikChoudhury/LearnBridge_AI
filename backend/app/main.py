from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .config import CORS_ORIGINS, MAX_UPLOAD_MB
from .db import init_db, save_document, get_document, get_chunks, delete_document
from .processing import extract_pdf, make_chunks, new_id
from .retrieval import retrieve
from .schemas import AskRequest, QuizRequest, EvaluateRequest, MathRequest, DiagramRequest
from .ai import chat, vision, AIConfigurationError

app = FastAPI(
    title="LearnBridge AI API",
    description="A multilingual learning companion for accessible textbook reading, explanations and practice.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup():
    init_db()

@app.exception_handler(AIConfigurationError)
async def ai_config_error_handler(request, exc):
    return JSONResponse(status_code=503, content={"detail": str(exc)})

@app.get("/health")
@app.get("/api/health")
def health():
    return {"status": "ok", "service": "LearnBridge AI API"}

@app.post("/api/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Please upload a PDF file.")
    # Read at most one byte beyond the configured limit so oversized uploads
    # are rejected without loading an arbitrarily large file into memory.
    limit = MAX_UPLOAD_MB * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail=f"File exceeds {MAX_UPLOAD_MB} MB limit.")
    if not data.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="The uploaded file does not appear to be a valid PDF.")
    try:
        pages = extract_pdf(data)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not process PDF: {str(exc)[:200]}")
    chunks = make_chunks(pages)
    if not chunks:
        raise HTTPException(
            status_code=422,
            detail="No readable text was found. Install Tesseract OCR and ensure the PDF pages are clear, or upload a text-based PDF."
        )
    doc_id = new_id()
    save_document(doc_id, file.filename, pages, chunks)
    return {
        "document_id": doc_id,
        "filename": file.filename,
        "page_count": len(pages),
        "readable_pages": len([p for p in pages if p["text"].strip()]),
        "chunk_count": len(chunks),
        "preview": pages[0]["text"][:900] if pages else ""
    }

@app.get("/api/documents/{document_id}")
def document_info(document_id: str):
    doc = get_document(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return {
        "document_id": doc["id"], "filename": doc["filename"],
        "page_count": doc["page_count"], "created_at": doc["created_at"]
    }

@app.get("/api/documents/{document_id}/pages")
def document_pages(document_id: str):
    doc = get_document(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    chunks = get_chunks(document_id)
    # The reader is page-oriented. Merge multiple retrieval chunks belonging
    # to the same PDF page before returning them to the frontend.
    by_page = {}
    for chunk in chunks:
        by_page.setdefault(chunk["page"], []).append(chunk["text"])
    pages = [
        {"page": page_number, "text": "\n\n".join(parts)}
        for page_number, parts in sorted(by_page.items())
    ]
    return {"pages": pages}

@app.delete("/api/documents/{document_id}")
def remove_document(document_id: str):
    if not get_document(document_id):
        raise HTTPException(status_code=404, detail="Document not found.")
    delete_document(document_id)
    return {"deleted": True}

@app.post("/api/tutor/ask")
async def ask_tutor(req: AskRequest):
    if not get_document(req.document_id):
        raise HTTPException(status_code=404, detail="Upload a chapter before asking questions.")
    matches = retrieve(req.question, get_chunks(req.document_id), top_k=5)
    if not matches:
        raise HTTPException(status_code=422, detail="No relevant readable text was found for this question.")
    context = "\n\n".join([f"[Page {m['page']}]\n{m['text']}" for m in matches])
    mode_instructions = {
        "explain": "Explain the idea in simple language. Define unfamiliar terms and use a helpful example when the excerpts support one.",
        "summarize": "Summarize the relevant material in 3 to 5 concise points, keeping the key facts and relationships.",
        "steps": "Explain the idea as a clear sequence of numbered steps. Make each step easy to follow when heard aloud.",
    }
    messages = [
        {"role": "system", "content": (
            "You are LearnBridge AI, a patient and encouraging tutor for diverse school learners, including learners facing language, visual, reading or resource barriers. "
            "Answer using only the supplied chapter excerpts. If the answer is not supported, say you cannot find it in this chapter. "
            "Use short, clear sentences suitable for listening. Explain unfamiliar terms. Never invent page references. "
            f"{mode_instructions[req.mode]} Respond in {req.language}, at {req.grade_level} level. "
            "End with Sources: page numbers used."
        )},
        {"role": "user", "content": f"CHAPTER EXCERPTS:\n{context}\n\nSTUDENT QUESTION:\n{req.question}"}
    ]
    answer = await chat(messages)
    return {"answer": answer, "sources": sorted(set(m["page"] for m in matches)), "retrieved_chunks": len(matches)}

@app.post("/api/tutor/quiz")
async def create_quiz(req: QuizRequest):
    doc = get_document(req.document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    chunks = get_chunks(req.document_id)
    context = "\n\n".join([f"[Page {c['page']}] {c['text']}" for c in chunks[:18]])
    messages = [
        {"role": "system", "content": "Create accurate school-level quizzes using only the supplied source. Return valid JSON only, no markdown."},
        {"role": "user", "content": (
            f"Create {req.count} {req.difficulty} multiple-choice questions in {req.language} from this material. "
            "JSON schema: {\"questions\":[{\"question\":\"...\",\"options\":[\"A...\",\"B...\",\"C...\",\"D...\"],"
            "\"correct_index\":0,\"explanation\":\"...\",\"page\":1}]}. "
            "Do not include unsupported facts.\n\nSOURCE:\n" + context
        )}
    ]
    raw = await chat(messages, temperature=0.2)
    import json, re
    try:
        cleaned = re.sub(r"^```(?:json)?|```$", "", raw.strip(), flags=re.MULTILINE).strip()
        payload = json.loads(cleaned)
        questions = payload.get("questions", [])
        if not questions:
            raise ValueError("No questions")
        validated = []
        for q in questions[:req.count]:
            options = q.get("options")
            correct_index = q.get("correct_index")
            if (not isinstance(q.get("question"), str) or not q["question"].strip()
                    or not isinstance(options, list) or len(options) != 4
                    or not all(isinstance(option, str) and option.strip() for option in options)
                    or not isinstance(correct_index, int) or not 0 <= correct_index < 4
                    or not isinstance(q.get("explanation"), str)):
                raise ValueError("Invalid question structure")
            validated.append({
                "question": q["question"].strip(),
                "options": [option.strip() for option in options],
                "correct_index": correct_index,
                "explanation": q["explanation"].strip(),
                "page": q.get("page") if isinstance(q.get("page"), int) else None,
            })
        if not validated:
            raise ValueError("No valid questions")
        return {"questions": validated}
    except Exception:
        raise HTTPException(status_code=502, detail="The AI returned an invalid quiz format. Please try again.")

@app.post("/api/tutor/evaluate")
async def evaluate_answer(req: EvaluateRequest):
    messages = [
        {"role": "system", "content": "Evaluate a school student's answer kindly. Use the expected answer and context. Do not penalise different wording if meaning is correct. Return JSON: {\"correct\":boolean,\"feedback\":\"...\",\"suggested_answer\":\"...\"}."},
        {"role": "user", "content": f"Question: {req.question}\nExpected answer: {req.expected_answer}\nStudent answer: {req.student_answer}\nContext: {req.context}"}
    ]
    raw = await chat(messages, temperature=0.1)
    return {"evaluation": raw}

@app.post("/api/tutor/math")
async def math_helper(req: MathRequest):
    messages = [
        {"role": "system", "content": (
            "You are an accessible school mathematics tutor. Explain each step in order, verbalise symbols in words, "
            "define variables, and include a final check. Do not skip arithmetic steps. Use plain text suitable for text-to-speech. "
            f"Respond in {req.language} at {req.level} level."
        )},
        {"role": "user", "content": req.problem}
    ]
    return {"explanation": await chat(messages, temperature=0.1)}

@app.post("/api/vision/describe")
async def describe_diagram(req: DiagramRequest):
    if not req.image_data_url.startswith("data:image/"):
        raise HTTPException(status_code=400, detail="Provide an image data URL.")
    if len(req.image_data_url) > 12_000_000:
        raise HTTPException(status_code=413, detail="Image is too large. Please use an image under approximately 8 MB.")
    description = await vision(req.image_data_url, req.prompt, req.language)
    return {"description": description}

@app.get("/")
def root():
    return {"message": "LearnBridge AI API is running. Visit /docs for API documentation."}
