# CLAUDE.md

A small full-stack app: a React front end on GitHub Pages calls a Cloudflare Worker API, which stores its data in Workers KV.

```
Browser ──► GitHub Pages (web/, static React) ──fetch──► Cloudflare Worker (api/, /api/*) ──► Workers KV (HELLO_KV)
```

`api/` and `web/` are separate npm packages, each with its own `package.json`. There is no root package or workspace, so run npm commands inside the folder you are changing.

## Layout

| Path | What it is |
|---|---|
| `api/src/index.js` | The whole Worker: one `fetch` handler that routes by `url.pathname` + `request.method`. Plain JS, ES modules, no framework. |
| `api/wrangler.toml` | Worker config. The KV binding is `HELLO_KV`, with `id = "REPLACE_WITH_KV_ID"`. |
| `web/src/App.jsx` | The whole UI: one component plus a small `api(path, body)` fetch helper. |
| `web/src/App.css` | All styles (plain CSS, no framework). |
| `web/vite.config.js` | Vite + `@vitejs/plugin-react`. `base` is set by CI, not here. |
| `.github/workflows/deploy.yml` | Deploys the Worker, then builds and publishes the web app, on every push to `main`. |

## Commands

```bash
# API: http://localhost:8787 (wrangler simulates KV locally)
cd api && npm install && npm run dev

# Web: http://localhost:5173 (calls http://localhost:8787 unless VITE_API_URL is set)
cd web && npm install && npm run dev

# Production build of the web app
cd web && npm run build
```

There are no tests, linter or formatter configured yet. To check a change: run `npm run build` in `web/`. For the API, run `npm run dev` in `api/` and call the routes with curl:

```bash
curl -s localhost:8787/api/hello
curl -s localhost:8787/api/guests
curl -s -X POST localhost:8787/api/greet -H 'Content-Type: application/json' -d '{"name":"Asha"}'
```

## API contract

| Method | Path | Returns |
|---|---|---|
| GET | `/` | `{ ok, routes }` |
| GET | `/api/hello` | `{ message, visits, servedAt }`, and increments the `visits` KV key |
| GET | `/api/guests` | `{ guests: [{ name, at }] }`, newest first, max 10 |
| POST | `/api/greet` | Body `{ name }` (trimmed, max 40 chars). Returns `{ message, guests }` and saves the name |

Errors are `{ error: "..." }` with a 4xx status. `web/src/App.jsx` relies on this: it throws `data.error` when `!res.ok`. Keep that shape whenever you add routes.

## Conventions

- **Every response goes through `json(data, status)`** in the Worker, so the CORS headers are always set. Don't build a `new Response` by hand. The one exception is the `OPTIONS` preflight.
- **New routes:** add an `if (url.pathname === ... && request.method === ...)` block before the final 404, add the path to the `routes` list in the `/` response, and update the table above and in `README.md`.
- **KV keys** in use: `visits` (a number stored as a string) and `guests` (a JSON array). KV is eventually consistent and has no transactions, so read-modify-write updates such as the counter can lose writes. For data that must be exact, use D1 or a Durable Object instead; `README.md` has the D1 steps.
- **Validate and cap input** in the Worker, as `/api/greet` does: coerce to string, trim, `slice` to a max length, and return 400 with a message.
- **Front end:** a single component using function components and hooks; there is no router or state library. Read the API base URL only from `import.meta.env.VITE_API_URL`; never hard-code a workers.dev URL.
- Keep the code dependency-free unless there's a clear reason to add a package. Add it to the package that uses it, and keep `wrangler` in `api/` only.

## Deployment: things not to break

- **Pushing to `main` deploys to production** (the Worker and Pages). Work on a branch and merge only when you intend to deploy.
- **Leave `id = "REPLACE_WITH_KV_ID"` in `api/wrangler.toml` as it is.** CI finds or creates the namespace whose title ends in `HELLO_KV` and `sed`-replaces the placeholder at deploy time. Committing a real id, or renaming the binding, breaks that step.
- **The binding name `HELLO_KV` is used in three places:** `wrangler.toml`, `env.HELLO_KV` in the Worker, and the `jq` filter in `deploy.yml`. Change all three together, or none.
- CI gets the Worker URL by grepping `wrangler deploy` output for `*.workers.dev`, then builds the web app with `VITE_API_URL=<that url>` and `--base=/<repo-name>/`. Don't set `base` in `vite.config.js`; it would break local dev or Pages paths.
- CI pins `wrangler@3.114.0` (the `WRANGLER` env in `deploy.yml`), while `api/package.json` allows `^3.90.0`. If you depend on a newer wrangler feature, bump both.
- The required secrets are `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, stored as GitHub Actions secrets. Never commit tokens; local Worker secrets go in `api/.dev.vars`, which is gitignored.

## Known follow-ups (from README)

- CORS is `Access-Control-Allow-Origin: *`. Tighten it to the Pages origin before real use.
- There is no rate limiting on the Worker yet.
- No lockfiles are committed, so `npm install` resolves fresh versions each time.
