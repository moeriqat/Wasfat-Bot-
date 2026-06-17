from fastapi import HTTPException
from src.db.models import Recipe, Ingredient
from src.utils import get_embeddings, get_sparse_embedding, logger
from src.config import settings
from uuid import uuid4
from qdrant_client.models import PointStruct, SparseVector


class RecipeManager:
    def __init__(self):
        pass

    def _to_dict(self, recipe, ingredients_data=None):
        """Serialize a Recipe ORM object to a clean dict (no SQLAlchemy state)."""
        recipe_dict = {k: v for k, v in recipe.__dict__.items() if not k.startswith('_')}
        recipe_dict["ingredients"] = (
            ingredients_data
            if ingredients_data is not None
            else [ingredient.name for ingredient in recipe.ingredients]
        )
        return recipe_dict

    async def _index_recipe(self, recipe, ingredients_data, qdrant_manager):
        """Embed a recipe and upsert it into Qdrant under its UUID (overwrites on update)."""
        recipe_text = (
            f"Recipe: {recipe.title}\n"
            f"Ingredients: {', '.join(ingredients_data)}\n"
            f"Instructions: {recipe.instructions}"
        )
        dense_emb = await get_embeddings(recipe_text)
        sparse_emb = get_sparse_embedding(recipe_text)

        point = PointStruct(
            id=str(recipe.id),
            vector={
                "dense": dense_emb,
                "sparse": SparseVector(
                    indices=sparse_emb["indices"],
                    values=sparse_emb["values"]
                )
            },
            payload={
                "title": recipe.title,
                "instructions": recipe.instructions,
                "ingredients": ingredients_data
            }
        )
        qdrant_manager.add_points(
            collection_name=settings.QDRANT_COLLECTION_NAME,
            points=[point]
        )

    async def _commit_with_index(self, recipe, ingredients_data, session, qdrant_manager):
        """
        Atomically persist a recipe across both stores: the SQLite row is only
        committed if embedding + Qdrant indexing succeed. On any failure the
        transaction is rolled back so the two stores never silently diverge.
        """
        session.flush()  # persist within the open transaction; no commit yet
        try:
            await self._index_recipe(recipe, ingredients_data, qdrant_manager)
            session.commit()
        except Exception:
            session.rollback()
            logger.exception("Indexing failed for recipe %s; rolled back SQLite", recipe.id)
            raise HTTPException(
                status_code=502,
                detail="Failed to index recipe in the vector store. No changes were saved.",
            )
        session.refresh(recipe)
        return self._to_dict(recipe, ingredients_data)

    async def create_recipe(self, recipe_data, session, qdrant_manager):
        ingredients_data = recipe_data.pop("ingredients", [])
        recipe = Recipe(id=str(uuid4()), **recipe_data)
        recipe.ingredients = [Ingredient(name=name) for name in ingredients_data]
        session.add(recipe)
        return await self._commit_with_index(recipe, ingredients_data, session, qdrant_manager)

    async def update_recipe(self, recipe_id, recipe_data, session, qdrant_manager):
        recipe = session.query(Recipe).filter(Recipe.id == recipe_id).first()
        if not recipe:
            return None

        ingredients_data = recipe_data.pop("ingredients", None)
        if "title" in recipe_data:
            recipe.title = recipe_data["title"]
        if "instructions" in recipe_data:
            recipe.instructions = recipe_data["instructions"]
        if ingredients_data is not None:
            # cascade="all, delete-orphan" removes the old ingredient rows
            recipe.ingredients = [Ingredient(name=name) for name in ingredients_data]
        else:
            ingredients_data = [ingredient.name for ingredient in recipe.ingredients]

        return await self._commit_with_index(recipe, ingredients_data, session, qdrant_manager)

    async def bulk_create(self, recipes_data, session, qdrant_manager):
        """Create many recipes. Each recipe is indexed atomically on its own."""
        created = []
        for data in recipes_data:
            created.append(await self.create_recipe(dict(data), session, qdrant_manager))
        return {"created": len(created), "recipes": created}

    def get_recipe(self, recipe_id, session):
        recipe = session.query(Recipe).filter(Recipe.id == recipe_id).first()
        if not recipe:
            return None
        return self._to_dict(recipe)

    def delete_recipe(self, recipe_id, session, qdrant_manager):
        recipe = session.query(Recipe).filter(Recipe.id == recipe_id).first()

        if recipe:
            recipe_id = str(recipe.id)
            qdrant_manager.delete_points(
                collection_name=settings.QDRANT_COLLECTION_NAME,
                point_ids=[recipe_id]
            )
            session.delete(recipe)
            session.commit()
            return {"message": f"Recipe with ID {recipe_id} deleted successfully."}
        return {"error": "Recipe not found"}

    def list_recipes(self, session):
        recipes = session.query(Recipe).all()
        return [self._to_dict(recipe) for recipe in recipes]

    def search_recipes(self, title, session):
        recipes = session.query(Recipe).filter(Recipe.title.ilike(f"%{title}%")).all()
        return [self._to_dict(recipe) for recipe in recipes]
