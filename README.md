# Perfumz documentation site

Static HTML operations manual for the Perfumz Collection platform. This
directory is a self-contained site and its own Git repository
(`github.com/dakidarts/perfumz-docs`). Open `index.html` directly, serve it
with any static server, publish it from Nginx at `/documentations/`, or host
it as a standalone documentation site.

Live at <https://perfumz.dakidarts.com> (Cloudflare Pages).

## Publishing (Cloudflare Pages)

- **Repository:** `git@github.com:dakidarts/perfumz-docs.git` (public, branch
  `main`).
- **Framework preset:** None.
- **Build command:** leave empty — the repository already contains the built
  HTML.
- **Build output directory:** `/` (repository root).
- **Custom domain:** `perfumz.dakidarts.com`.

Every push to `main` deploys. The site uses relative links only, so it works
from any host and from disk.

The sidebar footer links out to the running store. They are absolute
(`https://demo-perfumz.dakidarts.com/` and `.../dashboard/`) so they work on
this host, and come from `DOCS_LIVE_SITE` in `scripts/build_documentation.py`
in the main application repository.

## Serving from the application

```nginx
location ^~ /documentations/ {
    alias /home/dakid/djapps/perfumz/documentations/;
    index index.html;
}
```

The Django project also serves the manual at `/documentations/` through
`django.views.static.serve`, so it is available from `runserver` without an
extra static server. Nginx serves it directly in production. Clone this
repository next to the application checkout if the server needs the manual.

## Structure

```text
.
├── index.html
├── getting-started/       installation, configuration, server setup, deployment
├── operations/            dashboard, Studio, catalog, orders, CMS, media, marketing,
│                          banners, reviews, affiliates, languages, security, analytics, support
├── integrations/          database/storage, email, payments, auth, AI, API/webhooks,
│                          PWA/push, observability
├── reference/             environment, commands/timers, backup/restore, hardening,
│                          troubleshooting
└── assets/
    ├── css/documentation.css
    ├── js/documentation.js
    ├── js/search-index.js
    └── diagrams/          architecture, request flow, release flow
```

- **Theme:** light/dark, persisted in `localStorage` under
  `perfumz-docs-theme`.
- **Search:** entirely client-side; the index is generated into
  `assets/js/search-index.js`. `⌘K` / `Ctrl+K` opens it.
- **Navigation:** sidebar groups, page-to-page previous/next, and an
  auto-generated “On this page” table of contents.
- **Print:** a dedicated print stylesheet hides navigation and search.

## Regenerate the site

The HTML and search index are generated from `scripts/build_documentation.py`
in the main application repository (`perfumz-webapp`). That script is the
source of truth for page content; this repository holds the published output.

```bash
.venv/bin/python scripts/build_documentation.py
```

Edit the page content in that script, then re-run it. The build validates that
every navigation entry has a page, writes every HTML file and regenerates the
search index. Then commit inside this directory and push to `main`.

## Verify

```bash
# Django route and static asset check
.venv/bin/python manage.py test apps.core.tests.CoreSmokeTests.test_documentation_site_is_served

# JS syntax
node --check assets/js/documentation.js
node --check assets/js/search-index.js

# Local route
curl -fsS http://127.0.0.1:8000/documentations/ | head -20
curl -fsS http://127.0.0.1:8000/documentations/getting-started/installation.html | head -20

# Static preview
python3 -m http.server 8080 --directory .
```

The manual is intentionally English-only. The product interface itself is
translated into French, Spanish, Portuguese and Arabic; the operations manual
is an internal reference for the people running the platform.
