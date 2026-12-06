# BOQ Global Manager — Quality Assurance & Production Launch Checklist

## Security & Governance
- [ ] `node tests/verify-platform.mjs` passes with zero errors.
- [ ] `OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and OAuth client secrets exist only in server environment variables.
- [ ] Supabase RLS enabled on every tenant table; cross-organisation read/write tests return `403` / `0 rows`.
- [ ] Outbound email dispatch returns `403` without an `approved` record in `approval_requests`, and returns `409` if edited after approval.
- [ ] Untrusted BOQ notes, supplier pages, and inbound emails pass through prompt-injection sanitization.

## Functional & Multilingual QA
- [ ] Registration, login, logout, password reset, and company creation verified.
- [ ] Language switching tested without page reload across English (`en`), Arabic (`ar` RTL), and Sorani (`ckb` RTL).
- [ ] BOQ upload validates file extensions and size limits, preserves original files, and exports CSV cleanly.
- [ ] Supplier discovery records source URLs and last-checked dates without marking unverified websites as `verified`.
- [ ] Landed-cost calculator distinguishes estimated duty rates from official customs sources.
- [ ] Quotation comparison flags missing payment terms, lead time, and validity without automatically crowning the lowest price.

## Browser & Device Compatibility
- [ ] Tested on Safari (macOS Big Sur), Chrome, Firefox, and Edge.
- [ ] Verified desktop, MacBook, tablet, and mobile viewports have zero horizontal overflow.
