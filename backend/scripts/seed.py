"""
Seed / maintenance script for the cookbook.

Loads recipes from a JSON file through the service layer, so both SQLite and
Qdrant stay in sync. Can also clean out junk rows or purge everything.

Usage (from the project root):
    uv run python -m scripts.seed                 # add recipes from the default file
    uv run python -m scripts.seed --clean-junk    # also delete recipes titled "string"
    uv run python -m scripts.seed --clean-only    # only clean junk, don't add
    uv run python -m scripts.seed --purge         # delete ALL recipes, then re-seed
    uv run python -m scripts.seed --file path.json
"""
import argparse
import asyncio
import json
from pathlib import Path

from src.config import settings
from src.db.db import SessionLocal, init_db
from src.db.models import Recipe
from src.services.recipes.recipe_service import RecipeManager
from src import qdrant_manager

DEFAULT_FILE = Path(__file__).parent / "seed_recipes.json"
JUNK_TITLE = "string"


def _remove(session, recipes, manager, label):
    ids = [r.id for r in recipes]
    for recipe_id in ids:
        manager.delete_recipe(recipe_id, session, qdrant_manager=qdrant_manager)
    print(f"Removed {len(ids)} {label} recipe(s).")


async def main():
    parser = argparse.ArgumentParser(description="Seed and maintain the cookbook.")
    parser.add_argument("--file", default=str(DEFAULT_FILE), help="Path to a JSON array of recipes.")
    parser.add_argument("--clean-junk", action="store_true", help='Delete recipes titled "string".')
    parser.add_argument("--clean-only", action="store_true", help="Clean junk and exit (no seeding).")
    parser.add_argument("--purge", action="store_true", help="Delete ALL recipes before seeding.")
    args = parser.parse_args()

    # Ensure schema + collection exist (safe if already created).
    init_db()
    qdrant_manager.create_collection(
        collection_name=settings.QDRANT_COLLECTION_NAME,
        vector_size=settings.COLLECTION_VECTOR_SIZE,
        use_hybrid=True,
    )

    manager = RecipeManager()
    session = SessionLocal()
    try:
        if args.purge:
            _remove(session, session.query(Recipe).all(), manager, "existing")
        elif args.clean_junk or args.clean_only:
            junk = session.query(Recipe).filter(Recipe.title == JUNK_TITLE).all()
            _remove(session, junk, manager, "junk")

        if args.clean_only:
            return

        recipes = json.loads(Path(args.file).read_text())
        for item in recipes:
            created = await manager.create_recipe(dict(item), session, qdrant_manager=qdrant_manager)
            print(f"Added: {created['title']}")
        print(f"\nSeeded {len(recipes)} recipe(s) from {args.file}.")
    finally:
        session.close()


if __name__ == "__main__":
    asyncio.run(main())
