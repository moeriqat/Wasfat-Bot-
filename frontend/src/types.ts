export type Role = "user" | "assistant";

export interface RecipeSource {
  title: string;
  ingredients?: string[];
  instructions?: string;
}

export interface ChatTurn {
  role: Role;
  content: string;
  sources?: RecipeSource[];
}

export interface User {
  id: string;
  email: string;
  role: "user" | "admin";
  created_at: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}
