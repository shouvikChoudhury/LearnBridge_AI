from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def retrieve(question, chunks, top_k=5):
    """Character n-grams work more reliably than English-only tokenisation for Bengali/Hindi."""
    if not chunks:
        return []
    corpus = [c["text"] for c in chunks]
    vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), min_df=1, sublinear_tf=True)
    try:
        matrix = vectorizer.fit_transform(corpus + [question])
        scores = cosine_similarity(matrix[-1], matrix[:-1]).flatten()
        indices = scores.argsort()[::-1][:top_k]
        return [{**chunks[int(i)], "score": float(scores[i])} for i in indices if scores[i] > 0]
    except ValueError:
        return chunks[:top_k]
