import io
import re
import uuid
import fitz
from PIL import Image
import pytesseract
from .config import TESSERACT_LANG

def extract_pdf(data: bytes):
    doc = fitz.open(stream=data, filetype="pdf")
    pages = []
    for index, page in enumerate(doc):
        text = page.get_text("text").strip()
        if len(text) < 20:
            try:
                pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                image = Image.open(io.BytesIO(pix.tobytes("png")))
                text = pytesseract.image_to_string(image, lang=TESSERACT_LANG).strip()
            except Exception:
                # Keep the page in the result and explain OCR is unavailable at the API layer.
                text = ""
        pages.append({"page": index + 1, "text": text})
    return pages

def make_chunks(pages, max_chars=1100, overlap=140):
    chunks = []
    for page in pages:
        text = re.sub(r"\s+", " ", page["text"]).strip()
        if not text:
            continue
        start = 0
        while start < len(text):
            end = min(start + max_chars, len(text))
            segment = text[start:end].strip()
            if segment:
                chunks.append({"page": page["page"], "text": segment})
            if end == len(text):
                break
            start = max(0, end - overlap)
    return chunks

def new_id():
    return str(uuid.uuid4())
