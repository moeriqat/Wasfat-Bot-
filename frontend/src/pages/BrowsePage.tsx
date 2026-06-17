import { useState, useEffect } from "react";
import type { User } from "../types";
import { Header } from "../components/Header";
import { listRecipes, type Recipe } from "../api/recipes";

interface BrowsePageProps {
  user: User | null;
  onSignOut: () => void;
}

export function BrowsePage({ user, onSignOut }: BrowsePageProps) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);

  useEffect(() => {
    loadRecipes();
  }, []);

  const loadRecipes = async () => {
    try {
      setLoading(true);
      const data = await listRecipes();
      setRecipes(data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const filteredRecipes = recipes.filter((recipe) =>
    recipe.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex h-screen flex-col bg-cream">
      <Header user={user} onSignInClick={() => {}} onSignOut={onSignOut} />

      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8">
            <h1 className="mb-2 font-display text-4xl text-ink">Recipes</h1>
            <p className="text-muted">Browse your personal cookbook</p>
          </div>

          <div className="mb-6">
            <input
              type="text"
              placeholder="Search recipes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center text-muted">Loading recipes...</div>
          ) : filteredRecipes.length === 0 ? (
            <div className="text-center text-muted">
              {search ? "No recipes match your search" : "No recipes yet"}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRecipes.map((recipe) => (
                <button
                  key={recipe.id}
                  onClick={() => setSelectedRecipe(recipe)}
                  className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface p-4 text-left transition-all hover:border-accent hover:shadow-md"
                >
                  <h3 className="mb-2 font-semibold text-ink line-clamp-2">
                    {recipe.title}
                  </h3>
                  <p className="text-xs text-muted line-clamp-3">
                    {recipe.ingredients}
                  </p>
                  <p className="mt-3 text-xs text-muted">
                    View details →
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedRecipe && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/20 p-4">
          <div className="w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-lg bg-white p-6">
            <h2 className="mb-4 font-display text-2xl text-ink">
              {selectedRecipe.title}
            </h2>

            <div className="space-y-4">
              <div>
                <h3 className="mb-2 font-semibold text-ink">Ingredients</h3>
                <p className="whitespace-pre-wrap text-sm text-ink">
                  {selectedRecipe.ingredients}
                </p>
              </div>

              <div>
                <h3 className="mb-2 font-semibold text-ink">Instructions</h3>
                <p className="whitespace-pre-wrap text-sm text-ink">
                  {selectedRecipe.instructions}
                </p>
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              <button
                onClick={() => setSelectedRecipe(null)}
                className="flex-1 rounded border border-border px-4 py-2 text-ink transition-colors hover:bg-surface"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
