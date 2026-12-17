import sqlite3
from pathlib import Path
from .config import DATABASE_PATH

def connect():
    Path(DATABASE_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with connect() as conn:
        conn.execute('''
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                page_count INTEGER NOT NULL,
                extracted_text TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        conn.execute('''
            CREATE TABLE IF NOT EXISTS chunks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                chunk_text TEXT NOT NULL,
                FOREIGN KEY(document_id) REFERENCES documents(id)
            )
        ''')
        conn.commit()

def save_document(doc_id, filename, pages, chunks):
    all_text = "\n\n".join(p["text"] for p in pages)
    with connect() as conn:
        conn.execute(
            "INSERT INTO documents(id, filename, page_count, extracted_text) VALUES (?, ?, ?, ?)",
            (doc_id, filename, len(pages), all_text)
        )
        conn.executemany(
            "INSERT INTO chunks(document_id, page_number, chunk_text) VALUES (?, ?, ?)",
            [(doc_id, c["page"], c["text"]) for c in chunks]
        )
        conn.commit()

def get_document(doc_id):
    with connect() as conn:
        row = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
        return dict(row) if row else None

def get_chunks(doc_id):
    with connect() as conn:
        rows = conn.execute(
            "SELECT page_number, chunk_text FROM chunks WHERE document_id=?",
            (doc_id,)
        ).fetchall()
        return [{"page": r["page_number"], "text": r["chunk_text"]} for r in rows]

def delete_document(doc_id):
    with connect() as conn:
        conn.execute("DELETE FROM chunks WHERE document_id=?", (doc_id,))
        conn.execute("DELETE FROM documents WHERE id=?", (doc_id,))
        conn.commit()
