# Copilot Instructions

## Repository shape
- This is a Node 18–20 static, multi-page application: root HTML pages, vanilla ES modules in `assets/js/`, and CSS in `assets/css/`; there is no frontend framework/build pipeline.
- The API is shared Express code in `api/src/app.js`, launched locally by `api/src/node-server.js` or on Cloudflare Workers by `api/src/cloudflare-worker.js`.
- Supabase owns Auth and PostgreSQL/RLS data. Treat `organization_members` plus `organizations` as the tenant boundary and `profiles` as the 1:1 auth-user profile.
- Data flows generally use browser Supabase Auth → bearer JWT → `api/src/middleware/auth-middleware.js` → organization/RBAC middleware → route controller → Supabase.

## Local workflows
- Run `npm run dev` to start the static site at `http://localhost:4173` and API at `http://localhost:4000`; it manages both child processes.
- Individual commands are `npm run dev:site`, `npm run dev:api`, or `npm --prefix api start`.
- Use Node 18–20 (both package manifests declare that range). From `api/`, use `npm ci` when reproducing locked dependencies.
- Build deployable static output with `npm run build:pages`; it recreates `dist/` by copying public HTML, `assets/`, and `pages/` only.
- Verification is `node tests/verify-platform.mjs`; for complete live HTTP checks, keep `npm run dev` running so `/health` is available on port 4000.

## Frontend conventions
- Add brand values in `assets/js/brand.js`, public runtime settings in `assets/js/config.js` or `assets/js/deployment-config.js`, and never put secrets in these files or HTML.
- Browser modules call APIs through `assets/js/services/api.js`: it adds the Supabase bearer token and `x-organization-id` from `icg_active_org_id`.
- Browser auth and database access use `assets/js/auth.js` and `assets/js/services/supabase.js`; Supabase imports are loaded from jsDelivr as public ESM, not bundled locally.
- Keep public pages in the root and authenticated/dashboard pages under `pages/` when adding features. Root navigation and theme/i18n bootstrap live in `assets/js/app.js`.
- I18n uses `assets/i18n/*.json`, the `I18nEngine` in `assets/js/i18n.js`, and `[data-i18n]` attributes. `en`, `ar`, `ckb`, `fr`, `de`, `tr`, `zh-CN`, `es`, `ru` must retain exact key parity; `ar` and `ckb` are RTL.

## API conventions
- Mount routes by domain in `api/src/app.js` under `/api/v1/...`; implement route middleware in `api/src/routes/`, not inside global Express setup.
- Protected routes normally chain `requireAuthAndOrg` then `requirePermission(...)` from `api/src/policies/rbac-policy.js`, for example procurement routes in `api/src/routes/procurement-routes.js`.
- Controllers in `api/src/controllers/` are direct Supabase service-role operations; scope every tenant query with `req.organizationId` and write important mutations to `audit_logs`.
- The API accepts JSON up to 2 MB, applies CORS/CSP-style Helmet protection, global and route-specific rate limits, and prompt-injection sanitization in `api/src/middleware/security-middleware.js`.
- Treat frontend role checks in `assets/js/permissions.js` as UI convenience only; enforce authorization in middleware, RLS, and server queries.

## Database and deployment
- Edit Supabase schema through ordered files in `supabase/migrations/`; preserve RLS policies and immutable audit-log triggers for every tenant-table change.
- Backend-only secrets are `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, and `OPENAI_API_KEY`; local values come from environment variables and production values use host/Worker secrets.
- Cloudflare Workers settings are in `api/wrangler.jsonc`. Keep production API origins in `ALLOWED_ORIGINS` and set only public API origins in `assets/js/deployment-config.js`.
- GitHub Pages deployment is configured by `.github/workflows/static.yml`; Cloudflare Pages uses `node scripts/build-pages.mjs` and publishes `dist/`.
