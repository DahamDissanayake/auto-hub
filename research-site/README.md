# research-site

Public read-only research board (Next.js, standalone).

Environment:
- `BACKEND_URL` - backend base URL (default `http://backend:4000`).
- `RESEARCH_SITE_KEY` - shared secret sent as `X-Research-Site-Key`; server-side only.

Deployment assumption: the reverse proxy in front MUST overwrite (not append to) `X-Forwarded-Host`
with the host the visitor requested; the site picks the project from that header, falling back to `Host`.
