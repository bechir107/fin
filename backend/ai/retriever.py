"""RAGRetriever -- charge le ChromaDB peuple et fait la recherche hybride.

Implementation : on charge UNE FOIS toutes les embeddings + metadonnees
en memoire et on calcule la similarite cosinus en numpy. On evite
ainsi le segfault de l'index HNSW natif de chromadb sur cet
environnement Windows, tout en gardant la meme interface publique
(`find_similar(profile, n)`).

IMPORTANT : on ouvre chromadb AVANT d'importer sentence_transformers
(torch) car le chargement de torch avant l'ouverture du PersistentClient
provoque un crash natif (access violation) sur cette installation.
"""

import numpy as np
import chromadb

EMBEDDING_MODEL = 'BAAI/bge-base-en-v1.5'
COLLECTION_NAME = 'nutrition_patients'


class RAGRetriever:
    """
    Hybrid retrieval: semantic similarity + numerical proximity (age, calories, BMI).
    Le ChromaDB doit etre peuple au prealable via build_index.py.
    """

    def __init__(self, db_path: str):
        # 1) Ouvrir chromadb AVANT de toucher a torch/sentence_transformers
        self.client = chromadb.PersistentClient(path=db_path)
        self.collection = self.client.get_collection(COLLECTION_NAME)
        raw = self.collection.get(include=['embeddings', 'metadatas', 'documents'])

        # 2) Maintenant qu'on a tout en memoire, on libere chroma et on charge torch
        embs = np.asarray(raw['embeddings'], dtype=np.float32)
        norms = np.linalg.norm(embs, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        self._embeddings = embs / norms
        self._metadatas = raw['metadatas']
        self._documents = raw['documents']

        from sentence_transformers import SentenceTransformer
        self.model = SentenceTransformer(EMBEDDING_MODEL)

    def find_similar(self, profile: dict, n: int = 5) -> list[dict]:
        summary = (
            f"{profile['age']}-year-old {profile['gender'].lower()} | "
            f"BMI {profile['bmi']} | {profile['disease']} | "
            f"{profile['diet_type']} diet for {profile['goal']} | "
            f"{profile['target_calories']} kcal/day | {profile['activity_level']} activity"
        )
        q = self.model.encode([f"SUMMARY: {summary}"])[0].astype(np.float32)
        q_norm = np.linalg.norm(q)
        if q_norm == 0:
            return []
        q = q / q_norm

        # Filtrage strict par metadonnees (gender + diet_type + goal)
        matching_idx = [
            i for i, m in enumerate(self._metadatas)
            if m.get('gender') == profile['gender']
            and m.get('diet_type') == profile['diet_type']
            and m.get('goal') == profile['goal']
        ]
        if not matching_idx:
            return []

        sub_embs = self._embeddings[matching_idx]
        sims = sub_embs @ q  # cosine (vecteurs deja normalises)

        candidates = []
        for local_i, dataset_i in enumerate(matching_idx):
            meta = self._metadatas[dataset_i]
            sem = max(0.0, float(sims[local_i]))
            age_sim = max(0.0, 1 - abs(meta['age'] - profile['age']) / 30)
            cal_sim = max(0.0, 1 - abs(meta['calories'] - profile['target_calories']) / 1000)
            bmi_sim = max(0.0, 1 - abs(meta['bmi'] - profile['bmi']) / 15)
            score = 0.40 * sem + 0.25 * age_sim + 0.20 * cal_sim + 0.15 * bmi_sim
            candidates.append({
                'document':     self._documents[dataset_i],
                'metadata':     meta,
                'similarity':   round(score, 3),
                'semantic':     round(sem, 3),
                'age_diff':     abs(meta['age'] - profile['age']),
                'calorie_diff': abs(meta['calories'] - profile['target_calories']),
            })

        candidates.sort(key=lambda x: -x['similarity'])
        return candidates[:n]
