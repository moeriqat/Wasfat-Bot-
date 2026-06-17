from qdrant_client import QdrantClient, models
from typing import List, Optional, Union

class QdrantManager:
    def __init__(self, url: str = "http://localhost:6333"):
        self.client = QdrantClient(url=url, prefer_grpc=True)

    def create_collection(self, collection_name: str, vector_size: int, use_hybrid: bool = False):
        """
        Creates a collection. If use_hybrid is True, configures named vectors "dense" and "sparse".
        """
        if self.client.collection_exists(collection_name):
            print(f"Collection '{collection_name}' already exists. Skipping creation.")
            return

        if use_hybrid:
            vectors_config = {
                "dense": models.VectorParams(size=vector_size, distance=models.Distance.COSINE)
            }
            sparse_vectors_config = {
                "sparse": models.SparseVectorParams()
            }
        else:
            vectors_config = models.VectorParams(size=vector_size, distance=models.Distance.COSINE)
            sparse_vectors_config = None

        self.client.recreate_collection(
            collection_name=collection_name,
            vectors_config=vectors_config,
            sparse_vectors_config=sparse_vectors_config,
            shard_number=1,
            on_disk_payload=True,
        )

    def add_points(self, collection_name: str, points: List[models.PointStruct]):
        """
        Adds or updates points in the collection.
        If using hybrid collecton, vector payload should be e.g.:
        {"dense": [...], "sparse": models.SparseVector(indices=[...], values=[...])}
        """
        return self.client.upsert(
            collection_name=collection_name,
            points=points
        )

    def delete_points(self, collection_name: str, point_ids: List[Union[int, str]]):
        """
        Deletes points from a collection by their IDs.
        """
        return self.client.delete(
            collection_name=collection_name,
            points_selector=models.PointIdsList(points=point_ids)
        )

    def retrieve_points(self, collection_name: str, point_ids: List[Union[int, str]], with_payload: bool = True, with_vectors: bool = False):
        """
        Retrieves specific points by their IDs.
        """
        return self.client.retrieve(
            collection_name=collection_name,
            ids=point_ids,
            with_payload=with_payload,
            with_vectors=with_vectors
        )

    def list_points(self, collection_name: str, limit: int = 10, offset: Optional[Union[int, str]] = None):
        """
        Scrolls/lists points in a collection without querying.
        """
        return self.client.scroll(
            collection_name=collection_name,
            limit=limit,
            offset=offset,
            with_payload=True,
            with_vectors=False
        )

    def search_dense(self, collection_name: str, query_vector: List[float], limit: int = 10, vector_name: Optional[str] = None):
        """
        Basic semantic search using dense embeddings.
        """
        # If vector_name is provided, use it (required for hybrid collections)
        query = (vector_name, query_vector) if vector_name else query_vector
        return self.client.search(
            collection_name=collection_name,
            query_vector=query,
            limit=limit
        )

    def search_hybrid(self, collection_name: str, dense_vector: List[float], sparse_indices: List[int], sparse_values: List[float], limit: int = 10):
        """
        Hybrid search using Reciprocal Rank Fusion (RRF).
        Requires collection created with use_hybrid=True (named vectors 'dense' and 'sparse').
        """
        prefetch = [
            models.Prefetch(
                query=models.SparseVector(indices=sparse_indices, values=sparse_values),
                using="sparse",
                limit=limit
            ),
            models.Prefetch(
                query=dense_vector,
                using="dense",
                limit=limit
            )
        ]
        return self.client.query_points(
            collection_name=collection_name,
            prefetch=prefetch,
            query=models.FusionQuery(fusion=models.Fusion.RRF),
            limit=limit
        )

    def delete_collection(self, collection_name: str):
        """
        Deletes a collection completely.
        """
        return self.client.delete_collection(collection_name=collection_name)

    def is_healthy(self) -> bool:
        """Lightweight connectivity check used by the /health endpoint."""
        try:
            self.client.get_collections()
            return True
        except Exception:
            return False