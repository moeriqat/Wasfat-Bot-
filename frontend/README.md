# Wasfat — Frontend

A minimal, warm-toned chat UI for the cookbook. React + Vite + TypeScript, styled with
Tailwind CSS v4. No state management library, no router — the whole v1 is a single chat page.

## Setup

```bash
npm install
cp .env.example .env   # VITE_API_BASE_URL, defaults to http://localhost:8000
npm run dev
```

Open http://localhost:5173. The backend (see [../README.md](../README.md)) must be running
for chat to work — CORS is open on the backend by default for local development.

## How auth/chat works

- **Guests** can chat immediately, with no account. The conversation transcript lives only in
  React state (`src/App.tsx`) and is resent as `history` with each request — refreshing the
  page starts a new conversation, matching the backend's stateless guest design.
- **Signing in** (`src/components/AuthModal.tsx`) stores an access + refresh token pair in
  `localStorage` and hydrates the chat window from `GET /rag/history`. From then on, the
  backend persists history server-side per-account; the client no longer needs to track it.
- **Token refresh** is silent: `src/api/client.ts`'s `apiFetch` wrapper retries once on a 401
  by exchanging the refresh token, so a 30-minute access token never interrupts an active chat.

## Structure

```
src/
  api/          client.ts (fetch + token refresh), auth.ts, chat.ts
  components/   Header, MessageBubble, ChatInput, TypingIndicator, AuthModal
  App.tsx       page layout + state
  types.ts      shared types
```

## Design

Warm, calm, low-contrast palette (cream/terracotta, no bright colors) defined as CSS variables
in `src/index.css` via Tailwind's `@theme`. Headings use Fraunces (a warm serif); body text
uses Inter — both loaded via Google Fonts in `index.html`.
