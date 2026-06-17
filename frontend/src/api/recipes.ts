import { apiFetch } from "./client";

export interface Recipe {
  id: string;
  title: string;
  ingredients: string;
  instructions: string;
  tags?: string[];
}

export async function listRecipes(): Promise<Recipe[]> {
  const res = await apiFetch("/recipes/list");
  return res.json();
}

export async function getRecipe(id: string): Promise<Recipe> {
  const res = await apiFetch(`/recipes/get/${id}`);
  return res.json();
}

export async function addRecipe(recipe: Omit<Recipe, "id">): Promise<Recipe> {
  const res = await apiFetch("/recipes/add", {
    method: "POST",
    body: JSON.stringify(recipe),
  });
  return res.json();
}

export async function updateRecipe(id: string, recipe: Omit<Recipe, "id">): Promise<Recipe> {
  const res = await apiFetch(`/recipes/update/${id}`, {
    method: "PUT",
    body: JSON.stringify(recipe),
  });
  return res.json();
}

export async function deleteRecipe(id: string): Promise<void> {
  await apiFetch(`/recipes/delete/${id}`, { method: "DELETE" });
}
