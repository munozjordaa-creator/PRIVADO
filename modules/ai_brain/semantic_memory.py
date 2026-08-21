"""
Local semantic memory / mini vector store — covers design-doc functions
538-541 (embeddings locales, base de datos vectorial local, RAG, búsqueda
semántica local).

V3 implements this with a plain TF-IDF + cosine-similarity vectorizer
instead of a neural embedding model, on purpose:
  - Zero external dependencies (no sentence-transformers download needed,
    and this sandbox has no network to fetch one anyway).
  - Fully deterministic and testable offline, today.
  - Same public API (index_document/search) a real embedding-based store
    would expose, so swapping the vectorizer later doesn't ripple outward.
"""
from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-záéíóúñü0-9]+", text.lower())


@dataclass
class IndexedDocument:
    doc_id: str
    text: str
    term_freq: Counter = field(default_factory=Counter)


class SemanticMemory:
    def __init__(self) -> None:
        self._docs: dict[str, IndexedDocument] = {}
        self._doc_freq: Counter = Counter()  # in how many docs a term appears

    def index_document(self, doc_id: str, text: str) -> None:
        if doc_id in self._docs:
            self._remove_from_doc_freq(self._docs[doc_id])
        tokens = _tokenize(text)
        tf = Counter(tokens)
        doc = IndexedDocument(doc_id=doc_id, text=text, term_freq=tf)
        self._docs[doc_id] = doc
        for term in tf:
            self._doc_freq[term] += 1

    def remove_document(self, doc_id: str) -> bool:
        doc = self._docs.pop(doc_id, None)
        if doc is None:
            return False
        self._remove_from_doc_freq(doc)
        return True

    def _remove_from_doc_freq(self, doc: IndexedDocument) -> None:
        for term in doc.term_freq:
            self._doc_freq[term] -= 1
            if self._doc_freq[term] <= 0:
                del self._doc_freq[term]

    def _tfidf_vector(self, tf: Counter) -> dict[str, float]:
        n_docs = max(len(self._docs), 1)
        vec = {}
        for term, count in tf.items():
            df = self._doc_freq.get(term, 1)
            idf = math.log((n_docs + 1) / (df + 1)) + 1  # smoothed idf
            vec[term] = count * idf
        return vec

    @staticmethod
    def _cosine(a: dict[str, float], b: dict[str, float]) -> float:
        common = set(a) & set(b)
        dot = sum(a[t] * b[t] for t in common)
        norm_a = math.sqrt(sum(v * v for v in a.values()))
        norm_b = math.sqrt(sum(v * v for v in b.values()))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    def search(self, query: str, k: int = 3) -> list[tuple[str, float, str]]:
        """Returns up to k (doc_id, score, text) tuples, best match first."""
        query_tf = Counter(_tokenize(query))
        if not query_tf:
            return []
        query_vec = self._tfidf_vector(query_tf)

        scored = []
        for doc in self._docs.values():
            doc_vec = self._tfidf_vector(doc.term_freq)
            score = self._cosine(query_vec, doc_vec)
            if score > 0:
                scored.append((doc.doc_id, score, doc.text))

        scored.sort(key=lambda x: x[1], reverse=True)
        return scored[:k]

    def __len__(self) -> int:
        return len(self._docs)
