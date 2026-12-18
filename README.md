# Hello World: React + Cloudflare Worker + KV

```
Browser ──► GitHub Pages (React, static)  ──fetch──►  Cloudflare Worker (/api/*)  ──►  Workers KV
```

| Folder | What it is |
|---|---|
| `web/` | React 18 + Vite front end, published to `https://<user>.github.io/<repo>/` |
| `api/` | Cloudflare Worker (plain JS, no framework), published to `https://hello-api.<subdomain>.workers.dev` |
| `.github/workflows/deploy.yml` | Deploys both parts on every push to `main` |

## API
| Method | Path | Does |
|---|---|---|
| GET | `/api/hello` | `{ message, visits, servedAt }` and adds 1 to a counter stored in KV |
| GET | `/api/guests` | The last 10 names |
| POST | `/api/greet` | Body `{ "name": "Asha" }`. Saves the name and returns `{ message, guests }` |

## Deploy (one-time setup, about 10 minutes)

1. **Cloudflare** (free plan is fine)
   - Open *Workers & Pages* once so your `*.workers.dev` subdomain is created.
   - Copy your **Account ID** from that page.
   - *My Profile > API Tokens > Create Token > "Edit Cloudflare Workers" template*. This covers Workers and KV. Copy the token.
2. **GitHub**
   - Create an empty repo, for example `hello-cf-react`, and push this folder to `main`:
     ```bash
     git init && git add . && git commit -m "Hello world"
     git branch -M main
     git remote add origin https://github.com/<you>/hello-cf-react.git
     git push -u origin main
     ```
   - Repo *Settings > Secrets and variables > Actions*: add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
   - Repo *Settings > Pages > Source*: **GitHub Actions**.
   - *Actions* tab: re-run **Deploy**. The first push ran before the secrets existed, so it failed.
3. Open `https://<you>.github.io/hello-cf-react/`.

The workflow creates the KV namespace the first time it runs, writes its id into `wrangler.toml`, deploys the Worker, then builds React with `VITE_API_URL` set to the Worker's URL.

## Run locally
```bash
cd api && npm install && npm run dev     # API on http://localhost:8787 (local KV)
cd web && npm install && npm run dev     # UI on http://localhost:5173
```

## Moving from KV to D1 later
KV is a key-value store and is *eventually consistent*. That's fine for config and caches, but a counter or leaderboard can miss updates when many people write at once. For real data, such as entries or picks in an auction game, use **D1** (serverless SQLite):
```bash
npx wrangler d1 create hello-db          # add the [[d1_databases]] block it prints to wrangler.toml
npx wrangler d1 execute hello-db --remote --command "CREATE TABLE guests(id INTEGER PRIMARY KEY, name TEXT, at TEXT)"
```
In the Worker: `await env.DB.prepare("INSERT INTO guests(name, at) VALUES (?, ?)").bind(name, now).run()`.

## Production hardening
- In `api/src/index.js`, change `Access-Control-Allow-Origin: *` to your Pages origin (`https://<you>.github.io`).
- Add rate limiting (Cloudflare WAF rule or the Workers Rate Limiting binding) before you share the link widely.
