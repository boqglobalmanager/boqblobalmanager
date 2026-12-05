# IRONCREST GLOBAL — Cloudflare & Production Deployment Guide

## 1. Environment Separation
- **Local Development (macOS Big Sur 11.7.11):**
  - Static frontend served locally on `http://localhost:4173`
  - Node.js API server running locally on `http://localhost:4000`
  - Secrets stored only in local `.env` (gitignored)
- **Production Environment:**
  - Static frontend hosted on **Cloudflare Pages** (with `_headers` and `_redirects`)
  - Backend REST API and background workers deployed to a hardened Node.js 18/20 container host behind **Cloudflare Proxy / WAF**
  - Database, Auth, and Storage hosted on **Supabase**

## 2. Production Environment Variables
Configure these in your backend host's encrypted secret manager (never in frontend files):
- `PORT=4000`
- `SUPABASE_URL=https://<your-project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>`
- `OPENAI_API_KEY=<server-only-openai-key>`
- `OPENAI_MODEL=gpt-4o-mini`
- `ALLOWED_ORIGINS=https://<your-confirmed-domain>`

Configure public frontend runtime values via an injected `window.__ICG_ENV__` script or build-time config:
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