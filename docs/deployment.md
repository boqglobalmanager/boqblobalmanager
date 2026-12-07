# BOQ Global Manager — Cloudflare & Production Deployment Guide

## 1. Environment Separation
- **Local Development (macOS Big Sur 11.7.11):**
  - Static frontend served locally on `http://localhost:4173`
  - Node.js API server running locally on `http://localhost:4000`
  - Secrets stored only in local `.env` (gitignored)
- **Production Environment:**
  - Static frontend hosted on **GitHub Pages** or **Cloudflare Pages**
  - Backend REST API deployed to **Cloudflare Workers** or a hardened Node.js 18/20 container host behind **Cloudflare Proxy / WAF**
  - Database, Auth, and Storage hosted on **Supabase**

## 1A. GitHub Pages + Cloudflare Workers Testing (No Custom Domain Required)
GitHub Pages hosts only the static frontend. Supplier discovery and other API features
also need a public API address; `localhost:4000` refers to the visitor's own computer.
The API can run as a Cloudflare Worker and use its `workers.dev` URL, without a custom
domain.

1. From Cloudflare **Workers & Pages**, create a Worker and connect this GitHub repository.
2. Set the Worker root directory to `api`, build command to `npm ci`, and deploy command
   to `npx wrangler deploy`. The API's `wrangler.jsonc` uses Cloudflare's Node HTTP server
   bridge to run the Express routes.
3. Add these Worker secrets in Cloudflare settings: `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, and `OPENAI_API_KEY`. Never commit secret values.
4. Deploy the Worker. Its URL has the form
   `https://ironcrest-global-api.<your-account-subdomain>.workers.dev`.
5. Open that URL plus `/health` and confirm it returns `{"status":"ok", ...}`.
6. Set `PUBLIC_API_BASE_URL` in `assets/js/deployment-config.js` to the Worker origin
   only (without `/api/v1`), then commit and push so GitHub Pages redeploys the frontend.

The Worker allows the GitHub Pages origin `https://boqglobalmanager.github.io` via its
`ALLOWED_ORIGINS` setting. Update it if the frontend uses another Pages host.

## 1B. Host the Frontend on Cloudflare Pages
To publish the same site on Cloudflare, create a separate Pages project and connect this
repository to GitHub. Use production branch `main`, build command `node scripts/build-pages.mjs`,
and build output directory `dist`. The build copies only HTML, assets, and app pages; it
does not publish API source or repository files. Cloudflare assigns a `pages.dev` URL, so
no custom domain or DNS records are required. Add that URL's origin to the API Worker's
`ALLOWED_ORIGINS` setting if using this frontend, and set `PUBLIC_API_BASE_URL` to the
Worker's `workers.dev` origin before deploying the frontend.

## 2. Production Environment Variables
Configure these in your backend host's encrypted secret manager (never in frontend files):
- `PORT=4000`
- `SUPABASE_URL=https://<your-project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>`
- `OPENAI_API_KEY=<server-only-openai-key>`
- `OPENAI_MODEL=gpt-4o-mini`
- `ALLOWED_ORIGINS=https://<your-confirmed-domain>`

Configure public frontend runtime values in `assets/js/deployment-config.js` or via an injected `window.__ICG_ENV__` script:
- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`
- `PUBLIC_API_BASE_URL`
- `PUBLIC_BRAND_DOMAIN`

## 3. Domain & Email DNS Configuration (Once Domain Is Confirmed)
1. Point apex and API subdomains through Cloudflare DNS with SSL/TLS set to **Full (strict)**.
2. Configure **SPF**, **DKIM**, and **DMARC** TXT records for your confirmed sending domain before enabling Option B / Option C outbound RFQ mail.
3. Register OAuth redirect URIs for Gmail / Google Workspace and Microsoft Entra ID (Microsoft 365) using HTTPS production callbacks only.

## 4. Backup & Disaster Recovery
1. Enable **Point-in-Time Recovery (PITR)** and daily automated PostgreSQL backups in Supabase.
2. Version-control all SQL migrations under `supabase/migrations/` in GitHub.
3. Configure Cloudflare WAF rate-limiting rules on `/api/v1/*` and monitor `/health` every 60 seconds.
