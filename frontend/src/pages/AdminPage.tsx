import { useState, useEffect } from "react";
import type { User } from "../types";
import { Header } from "../components/Header";
import { listRecipes, deleteRecipe, addRecipe, updateRecipe, type Recipe } from "../api/recipes";
import { useToast } from "../hooks/useToast";

interface AdminPageProps {
  user: User | null;
  onSignOut: () => void;
}

interface FormState {
  id?: string;
  title: string;
  ingredients: string;
  instructions: string;
}

export function AdminPage({ user, onSignOut }: AdminPageProps) {
  const { showToast } = useToast();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editConfirm, setEditConfirm] = useState(false);
  const [formData, setFormData] = useState<FormState>({
    title: "",
    ingredients: "",
    instructions: "",
  });
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      showToast("Title is required", "error");
      return;
    }
    if (formData.title.length > 200) {
      showToast("Title must be less than 200 characters", "error");
      return;
    }
    if (!formData.ingredients.trim()) {
      showToast("Ingredients are required", "error");
      return;
    }
    if (formData.ingredients.length > 2000) {
      showToast("Ingredients must be less than 2000 characters", "error");
      return;
    }
    if (!formData.instructions.trim()) {
      showToast("Instructions are required", "error");
      return;
    }
    if (formData.instructions.length > 2000) {
      showToast("Instructions must be less than 2000 characters", "error");
      return;
    }

    setSubmitting(true);
    try {
      if (formData.id) {
        await updateRecipe(formData.id, {
          title: formData.title,
          ingredients: formData.ingredients,
          instructions: formData.instructions,
        });
        showToast("Recipe updated successfully", "success");
      } else {
        await addRecipe({
          title: formData.title,
          ingredients: formData.ingredients,
          instructions: formData.instructions,
        });
        showToast("Recipe added successfully", "success");
      }
      setFormData({ title: "", ingredients: "", instructions: "" });
      setShowForm(false);
      setEditConfirm(false);
      await loadRecipes();
    } catch (err) {
      showToast((err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (recipe: Recipe) => {
    setFormData({
      id: recipe.id,
      title: recipe.title,
      ingredients: recipe.ingredients,
      instructions: recipe.instructions,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteRecipe(id);
      setDeleteConfirm(null);
      showToast("Recipe deleted successfully", "success");
      await loadRecipes();
    } catch (err) {
      showToast((err as Error).message, "error");
    }
  };

  const isEditing = !!formData.id;

  return (
    <div className="flex h-screen flex-col bg-cream">
      <Header user={user} onSignInClick={() => {}} onSignOut={onSignOut} />

      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="font-display text-3xl text-ink">Recipes</h1>
            <button
              onClick={() => {
                setFormData({ title: "", ingredients: "", instructions: "" });
                setShowForm(true);
              }}
              className="rounded-full bg-accent px-4 py-2 text-sm text-cream transition-colors hover:bg-accent-hover"
            >
              + Add Recipe
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center text-muted">Loading recipes...</div>
          ) : recipes.length === 0 ? (
            <div className="text-center text-muted">
              No recipes yet. Add one to get started!
            </div>
          ) : (
            <div className="space-y-3">
              {recipes.map((recipe) => (
                <div
                  key={recipe.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-surface p-4"
                >
                  <div>
                    <h3 className="font-semibold text-ink">{recipe.title}</h3>
                    <p className="truncate text-sm text-muted">
                      {recipe.ingredients}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEdit(recipe)}
                      className="rounded px-3 py-1 text-sm text-ink transition-colors hover:bg-muted"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(recipe.id)}
                      className="rounded px-3 py-1 text-sm text-ink transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/20 p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6">
            <h2 className="mb-4 font-display text-xl text-ink">
              {isEditing ? "Edit Recipe" : "Add Recipe"}
            </h2>
            {editConfirm && isEditing ? (
              <div>
                <p className="mb-4 text-sm text-muted">Are you sure you want to update this recipe?</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditConfirm(false)}
                    className="flex-1 rounded border border-border px-4 py-2 text-ink transition-colors hover:bg-surface"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSubmit({ preventDefault: () => {} } as React.FormEvent)}
                    disabled={submitting}
                    className="flex-1 rounded bg-accent px-4 py-2 text-cream transition-colors hover:bg-accent-hover disabled:opacity-50"
                  >
                    {submitting ? "Updating..." : "Confirm"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <div className="flex justify-between">
                    <label className="block text-sm font-medium text-ink">Title</label>
                    <span className="text-xs text-muted">{formData.title.length}/200</span>
                  </div>
                  <input
                    type="text"
                    maxLength={200}
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent"
                    required
                  />
                </div>
                <div>
                  <div className="flex justify-between">
                    <label className="block text-sm font-medium text-ink">Ingredients</label>
                    <span className="text-xs text-muted">{formData.ingredients.length}/2000</span>
                  </div>
                  <textarea
                    maxLength={2000}
                    value={formData.ingredients}
                    onChange={(e) =>
                      setFormData({ ...formData, ingredients: e.target.value })
                    }
                    rows={3}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent"
                    required
                  />
                </div>
                <div>
                  <div className="flex justify-between">
                    <label className="block text-sm font-medium text-ink">Instructions</label>
                    <span className="text-xs text-muted">{formData.instructions.length}/2000</span>
                  </div>
                  <textarea
                    maxLength={2000}
                    value={formData.instructions}
                    onChange={(e) =>
                      setFormData({ ...formData, instructions: e.target.value })
                    }
                    rows={3}
                    className="mt-1 w-full rounded border border-border px-3 py-2 text-ink placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent"
                    required
                  />
                </div>
                <div className="flex gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setEditConfirm(false);
                    }}
                    className="flex-1 rounded border border-border px-4 py-2 text-ink transition-colors hover:bg-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => isEditing ? setEditConfirm(true) : handleSubmit({ preventDefault: () => {} } as React.FormEvent)}
                    disabled={submitting}
                    className="flex-1 rounded bg-accent px-4 py-2 text-cream transition-colors hover:bg-accent-hover disabled:opacity-50"
                  >
                    {submitting ? (isEditing ? "Updating..." : "Adding...") : (isEditing ? "Update" : "Add")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/20 p-4">
          <div className="w-full max-w-sm rounded-lg bg-white p-6">
            <h2 className="mb-2 font-display text-lg text-ink">Delete Recipe?</h2>
            <p className="mb-4 text-muted">This action cannot be undone.</p>
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 rounded border border-border px-4 py-2 text-ink transition-colors hover:bg-surface"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm)}
                className="flex-1 rounded bg-red-600 px-4 py-2 text-white transition-colors hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
