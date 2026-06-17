import { apiFetch } from "./client";
import type { ChatTurn, RecipeSource, Role } from "../types";

interface ChatResponse {
  query: string;
  standalone_query?: string;
  answer: string;
  sources: RecipeSource[];
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return body.detail || fallback;
  } catch {
    return fallback;
  }
}

/**
 * Sends a chat turn. `history` is only used for guests — the backend ignores
 * it and uses persisted history instead when the request is authenticated.
 */
export async function sendChat(query: string, history: ChatTurn[]): Promise<ChatResponse> {
  const res = await apiFetch("/rag/chat", {
    method: "POST",
    body: JSON.stringify({
      query,
      history: history.map(({ role, content }) => ({ role, content })),
    }),
  });
  if (!res.ok) throw new Error(await parseError(res, "Something went wrong. Please try again."));
  return res.json();
}

interface HistoryRow {
  role: Role;
  content: string;
  sources: { title: string }[] | null;
}

export async function getHistory(): Promise<ChatTurn[]> {
  const res = await apiFetch("/rag/history");
  if (!res.ok) return [];
  const rows: HistoryRow[] = await res.json();
  return rows.map((row) => ({
    role: row.role,
    content: row.content,
    sources: row.sources?.map((s) => ({ title: s.title })),
  }));
}
