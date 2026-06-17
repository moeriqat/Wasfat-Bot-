# 🍳 Wasfat — Personal Recipe RAG

A retrieval-augmented search and Q&A engine over a personal cookbook. Recipes live in a
relational store (source of truth) and are mirrored into a vector store for **hybrid
semantic search** — dense embeddings + sparse BM25, fused with Reciprocal Rank Fusion and
refined by a reranking model — with an LLM generation layer on top to answer questions
grounded in your own recipes.

## Project layout

```
recipe/
├── backend/    FastAPI API — auth, recipes, RAG pipeline (see below)
├── frontend/   React + Vite chat UI (see frontend/README.md)
└── docker-compose.yaml   Orchestrates Qdrant + the backend API
```

## Backend

### Stack

| Concern | Choice |
|---|---|
| API | FastAPI |
| Relational store (source of truth) | SQLite via SQLAlchemy 2.0 |
| Vector store | Qdrant (hybrid: named `dense` + `sparse` vectors) |
| Dense embeddings | configurable, via an OpenAI-compatible gateway (OpenRouter) |
| Sparse embeddings | BM25 (`fastembed`, runs locally) |
| Reranking & generation | configurable models via the same gateway |
| Auth | Short-lived JWT access tokens + rotating, revocable refresh tokens; bcrypt password hashing |
| Config | `pydantic-settings` (`.env`) |

### Architecture

```
        ┌──────────────┐
HTTP →  │   api/        │  route handlers
        │   /auth       │  register, login, me            ─┐
        │   /recipes    │  CRUD (writes are admin-only)     │
        │   /rag        │  search + chat + history          │
        └──────┬────────┘                                   │
               │                                             │
        ┌──────▼────────┐                 ┌──────────────┐
        │  services/    │  RecipeManager, RagService, auth (security, dependencies)
        └──┬─────────┬──┘
           │         │
   ┌───────▼──┐  ┌───▼──────────┐
   │  db/     │  │ qdrant_manager│
   │ SQLite   │  │   Qdrant      │
   └──────────┘  └───────────────┘
```

**Write path:** a recipe is committed to SQLite, then embedded (dense + sparse) and upserted
into Qdrant under the same UUID, keeping the two stores aligned. Indexing failures roll back
the SQLite write so the two stores never silently diverge.

**Read path:** a query runs hybrid search (RRF over dense + sparse) → reranking → optional
LLM synthesis grounded in the retrieved recipes.

### Roles

| Role | Who | Chat history | Recipes |
|---|---|---|---|
| **Guest** | No account | Stateless — the client resends prior turns in `history`; nothing is stored server-side | Read-only |
| **User** | Registered account | Persisted per-account in the database, loaded automatically on each `/rag/chat` call | Read-only |
| **Admin** | Bootstrapped from `.env` on first startup | Same as User | Full CRUD |

### Setup

Requires [uv](https://docs.astral.sh/uv/) and Docker.

```bash
# 1. Configure environment
cd backend
cp .env.example .env
# fill in OPENAI_API_KEY, valid model IDs, JWT_SECRET_KEY, ADMIN_EMAIL/ADMIN_PASSWORD
cd ..

# 2. Run everything (Qdrant + API)
docker compose up -d --build
```

Or run the API directly on the host instead of in Docker:

```bash
cd backend
uv sync
cd .. && docker compose up -d qdrant && cd backend
uv run uvicorn src.main:app --reload
```

Interactive docs at http://localhost:8000/docs — the "Authorize" button accepts the
`/auth/login` response directly.

> **Model IDs:** `GENERATION_MODEL`, `EMBEDDING_MODEL`, and `RERANKING_MODEL` must be valid
> for your gateway. `COLLECTION_VECTOR_SIZE` must equal the embedding model's output
> dimension. Note that not every gateway serves `/embeddings` and `/rerank` endpoints —
> verify against your provider's catalog.

> **Admin bootstrap:** on first startup, if `ADMIN_EMAIL`/`ADMIN_PASSWORD` are set in `.env`
> and no user with that email exists yet, an admin account is created automatically.

> **Tokens:** `/auth/login` returns a short-lived access token (`ACCESS_TOKEN_EXPIRE_MINUTES`,
> default 30 min) plus a long-lived refresh token (`REFRESH_TOKEN_EXPIRE_DAYS`, default 30
> days). Refresh tokens are stored hashed and rotate on every use via `/auth/refresh` — a
> refresh token that's already been used (e.g. stolen and replayed) is detected and the whole
> session is revoked. `/auth/logout` revokes a refresh token early; the matching access token
> still works until its own short expiry, since it isn't tracked server-side.

### Seeding / maintenance

Run from `backend/`:

```bash
uv run python -m scripts.seed                 # add sample recipes from scripts/seed_recipes.json
uv run python -m scripts.seed --clean-junk     # also delete recipes titled "string" (Swagger test artifacts)
uv run python -m scripts.seed --purge          # delete ALL recipes, then re-seed
```

### Endpoints

#### Auth (`/auth`)
| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Create a user account |
| POST | `/auth/login` | OAuth2 password flow; returns an access + refresh token pair |
| POST | `/auth/refresh` | Exchange a refresh token for a new access token (rotates the refresh token) |
| POST | `/auth/logout` | Revoke a refresh token early, ending that session |
| GET | `/auth/me` | Current authenticated user |

#### Recipes (`/recipes`) — writes require an admin token
| Method | Path | Description |
|---|---|---|
| POST | `/recipes/add` | Add a recipe (writes to SQLite + Qdrant) |
| POST | `/recipes/bulk` | Add many recipes at once |
| PUT | `/recipes/update/{id}` | Update a recipe (re-indexes the vector) |
| GET | `/recipes/get/{id}` | Fetch one recipe |
| GET | `/recipes/list` | List all recipes |
| GET | `/recipes/search?title=` | Title substring search (SQL) |
| DELETE | `/recipes/delete/{id}` | Delete from both stores |

#### RAG (`/rag`)
| Method | Path | Description |
|---|---|---|
| POST | `/rag/search` | Hybrid search + rerank, returns ranked recipes |
| POST | `/rag/chat` | Grounded natural-language answer + source recipes. Guests pass `history`; logged-in users get persisted history automatically |
| GET | `/rag/history` | A logged-in user's persisted chat transcript (requires auth) |

#### Health
| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness probe; reports Qdrant connectivity |

Example — guest chat:

```bash
curl -X POST http://localhost:8000/rag/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "what can I make with chickpeas?"}'
```

Example — register, log in, and use a persisted account:

```bash
curl -X POST http://localhost:8000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "a-strong-password"}'

LOGIN=$(curl -X POST http://localhost:8000/auth/login \
  -d 'username=you@example.com&password=a-strong-password')
TOKEN=$(echo "$LOGIN" | jq -r .access_token)
REFRESH=$(echo "$LOGIN" | jq -r .refresh_token)

curl -X POST http://localhost:8000/rag/chat \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query": "what can I make with chickpeas?"}'

# once the access token expires, get a new one without re-entering a password:
curl -X POST http://localhost:8000/auth/refresh \
  -H "Content-Type: application/json" -d "{\"refresh_token\": \"$REFRESH\"}"
```

## Frontend

A minimal, warm-toned chat UI for the cookbook — React + Vite + TypeScript + Tailwind CSS,
talking directly to the backend's `/auth` and `/rag` endpoints.

```bash
cd frontend
npm install
cp .env.example .env   # VITE_API_BASE_URL, defaults to http://localhost:8000
npm run dev
```

Open http://localhost:5173. Guests can chat immediately (history lives only in the browser
tab); signing in persists chat history to the account via the backend. See
[frontend/README.md](frontend/README.md) for details.

## Deployment

### Railway (recommended for portfolios)

1. **Push to GitHub**: Commit your code and push the `recipe` repo to GitHub
2. **Create Railway project**:
   - Go to [railway.app](https://railway.app)
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your `recipe` repo
   - Railway auto-detects `docker-compose.yaml` and deploys all three services
3. **Set environment variables** in Railway's dashboard:
   - `OPENAI_API_KEY`, `JWT_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, model IDs (see `backend/.env.example`)
4. **Update frontend API URL**:
   - In Railway, find your backend service's domain (e.g., `https://recipe-api-prod.up.railway.app`)
   - In frontend service settings, update `VITE_API_BASE_URL` to that URL
   - Redeploy
5. **Access**:
   - Frontend: Railway-provided URL for frontend service
   - Backend docs: `{backend-url}/docs`

### Fly.io

1. **Install CLI**: `curl -L https://fly.io/install.sh | sh`
2. **Log in**: `flyctl auth login`
3. **Create app**: `flyctl launch` from repo root
4. **Configure secrets**:
   ```bash
   flyctl secrets set OPENAI_API_KEY=... JWT_SECRET_KEY=... ADMIN_EMAIL=... ADMIN_PASSWORD=...
   ```
5. **Deploy**: `flyctl deploy`
6. **Update frontend URL**: Set `VITE_API_BASE_URL` to your app's backend service URL and redeploy

### DigitalOcean App Platform (cheapest, manual control)

1. **Create droplet**: $4/mo Ubuntu droplet (smallest tier)
2. **SSH in** and run:
   ```bash
   curl -fsSL https://get.docker.com | sh
   docker compose up -d --build
   ```
3. **Set up reverse proxy** (nginx) pointing to `:8000` and `:5173`
4. **Enable HTTPS** via Let's Encrypt

### Production checklist

Before deploying:
- [ ] Rotate `OPENAI_API_KEY` (do not use existing key)
- [ ] Generate a strong `JWT_SECRET_KEY`: `openssl rand -base64 32`
- [ ] Set unique `ADMIN_PASSWORD` (not the default)
- [ ] Use `CORS_ORIGINS` to restrict cross-origin access (default is `*`)
- [ ] Seed recipes: `docker exec recipe_app uv run python -m scripts.seed`
- [ ] Test login flow and chat end-to-end
- [ ] Enable backup for SQLite database (mount to persistent storage)

## License

MIT — see [LICENSE](LICENSE).
