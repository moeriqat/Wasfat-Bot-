from fastapi import APIRouter, Depends, HTTPException
from src.services.recipes.recipe_service import RecipeManager
from src.db.db import get_db
from src.api.recipes.models import Recipe
from src import qdrant_manager
from sqlalchemy.orm import Session
from typing import Optional

router = APIRouter(prefix="/recipes", tags=["recipes"])

recipe_manager = RecipeManager()

@router.post("/add")
async def add_recipe(recipe: Recipe, db: Session = Depends(get_db)):
    return await recipe_manager.create_recipe(recipe.model_dump(), db, qdrant_manager=qdrant_manager)

@router.post("/bulk")
async def bulk_add_recipes(recipes: list[Recipe], db: Session = Depends(get_db)):
    payload = [r.model_dump() for r in recipes]
    return await recipe_manager.bulk_create(payload, db, qdrant_manager=qdrant_manager)

@router.put("/update/{recipe_id}")
async def update_recipe(recipe_id: str, recipe: Recipe, db: Session = Depends(get_db)):
    result = await recipe_manager.update_recipe(
        recipe_id, recipe.model_dump(), db, qdrant_manager=qdrant_manager
    )
    if result is None:
        raise HTTPException(status_code=404, detail="Recipe not found")
    return result

@router.get("/get/{recipe_id}")
async def get_recipe(recipe_id: str, db: Session = Depends(get_db)):
    recipe = recipe_manager.get_recipe(recipe_id, db)
    if not recipe:
        raise HTTPException(status_code=404, detail="Recipe not found")
    return recipe

@router.delete("/delete/{recipe_id}")
async def delete_recipe(recipe_id: str, db: Session = Depends(get_db)):
    result = recipe_manager.delete_recipe(recipe_id, db, qdrant_manager=qdrant_manager)
    if "error" in result:
        raise HTTPException(status_code=404, detail="Recipe not found")
    return result

@router.get("/list")
async def list_recipes(db: Session = Depends(get_db)):
    return recipe_manager.list_recipes(db)

@router.get("/search")
async def search_recipes(title: str, db: Session = Depends(get_db)):
    return recipe_manager.search_recipes(title, db)
