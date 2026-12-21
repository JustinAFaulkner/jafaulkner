# Justin Faulkner

Personal site for [jafaulkner.com](https://jafaulkner.com). The pages cover engineering work, experience, the stack, independent projects, and a contact form. A client portal lists invoices. A read-only [MCP](https://modelcontextprotocol.io) server repeats the public biography for agents.

[![Site](https://img.shields.io/badge/site-jafaulkner.com-6A4DE6)](https://jafaulkner.com)
[![CI](https://img.shields.io/github/actions/workflow/status/JustinAFaulkner/jafaulkner/ci.yml?branch=develop&label=CI)](https://github.com/JustinAFaulkner/jafaulkner/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

The live site is [jafaulkner.com](https://jafaulkner.com). This repository is the source for that site.

## Start here

| You want | Do this |
| --- | --- |
| Read the site | Open [jafaulkner.com](https://jafaulkner.com) |
| Run the pages on your machine | [Run the site](#run-the-site). Node.js 22 and npm. |
| Check the PHP endpoints | [Checks](#checks). PHP CLI with `mbstring` and `sodium`. |
| Look up the public profile from an agent | Point it at [the profile server](#profile-server) |
| Change the site | Open a pull request against `develop`. A push to `main` deploys production. |

## Pages

| Path | What it is |
| --- | --- |
| `/` and `/work` | Home. Selected systems and a short biography. |
| `/experience` | Work at Takeflite and Portside, and earlier aviation operations work in Alaska. |
| `/stack` | Languages and platforms from that work. |
| `/projects` | Independent work, including [Pikas.info](https://pikas.info/) and the [FFR Perfect Project](https://ffrperfectproject.com/). The route is published. The navigation bar lists Home, Experience, Stack, and Contact. |
| `/contact` | Contact form. Name, email, and message are required. |
| `/portal` | Client portal. Email sign-in, invoices, and contract PDFs. The link sits in the desktop footer. |

`npm run dev` also serves `/portal-preview/admin` and `/portal-preview/client`. Those routes are left out of the production build.

## Repository

The browser app is Vite and React. Apache serves the built files and sends unknown paths to `index.html`. Three PHP scripts answer `/api/*`. They have no Composer project and no `vendor` tree.

| Path | Role |
| --- | --- |
| `src/` | React pages, layout, and theme. |
| `public/` | Fonts, images, `robots.txt`, `llms.txt`, `sitemap.xml`, and the agent discovery files. |
| `design/images/` | Source photos. `scripts/images/optimize.mjs` writes the files in `public/images/`. |
| `api/contact.php` | Contact form. Posts a Discord embed. |
| `api/portal.php` | Client portal. Stripe holds the invoices. Resend sends the sign-in mail. |
| `api/mcp.php` | Read-only profile server. |
| `api/contact-secrets.example.php` | Key names the live API expects. The real file is `api/contact-secrets.php`. It is gitignored and never uploaded. |
| `e2e/` | Playwright route checks. |
| `scripts/ci/` | PHP contract checks and the discovery-file check. |
| `scripts/deploy/` | Build, upload, and rollback. |
| `.github/workflows/` | CI on every push and pull request. Deploy on `develop` and `main`. A weekly outbound link check. |

The Stack page describes work done on other systems: VB.NET, C#, SQL Server, payment integrations, and Azure. This repository is TypeScript, React, and PHP.

The public biography is written in the React pages, in `api/mcp.php`, and in `public/llms.txt`. A wording change belongs in each place that states it.

### Frontend

- [Vite](https://vite.dev/) 8, [React](https://react.dev/) 19, TypeScript, [Tailwind CSS](https://tailwindcss.com/) 3, and [React Router](https://reactrouter.com/) 7
- [Lenis](https://github.com/darkroomengineering/lenis) for smooth scrolling. `prefers-reduced-motion` settles the motion.
- Dark is the default. Light mode sets `data-theme="light"` on the document element and stores the choice in `localStorage` under `theme`.
- The production build inlines the document CSS and preloads the hero image. Hashed JavaScript and CSS are cached for a year. HTML, text, and JSON are revalidated. The rules are in `public/.htaccess`.

### Contact form

`POST /api/contact.php` with a JSON body.

| Field | Rule |
| --- | --- |
| `name` | Required. |
| `email` | Required. The domain must contain a dot. |
| `message` | Required. |
| `organization` | Optional. |
| `scopes` | Optional array of strings. |
| `contact_company_url` | Honeypot. A filled value is acknowledged and is not forwarded. |

The script reads `DISCORD_WEBHOOK_URL` from `contact-secrets.php` next to it, or from the path in `CONTACT_SECRETS_FILE`. A missing or invalid webhook returns 503. One address may complete one attempt per 10 seconds.

`npm run dev` serves the pages. The form posts to `/api/contact.php` on the host that served the page, so a local Vite session has no contact endpoint unless you put the PHP files behind that path yourself.

### Client portal

`/portal` emails a sign-in link, then lists Stripe invoices for that address. The admin address can create an invoice and read Resend usage. A contract PDF is named with the Stripe customer id and is streamed to a signed-in session that can see that invoice. Card numbers stay on Stripe.

`/api/portal.php` takes an `action` query parameter.

| Action | Method | Who |
| --- | --- | --- |
| `request-link` | POST | A valid email receives `{ "ok": true }`. Mail goes out when the address is the admin or a Stripe customer. |
| `redeem` | POST | The person who opened the link. Sets the session cookie. |
| `session` | GET | The current cookie, or `{ "authenticated": false }`. |
| `logout` | POST | Clears the session. |
| `invoices` | GET | A signed-in client or the admin. |
| `contract` | GET | A signed-in client or the admin, for an invoice they can see. |
| `invoice` | POST | Admin. Creates a Stripe invoice. |
| `usage` | GET | Admin. Resend sending totals. |

The key names and the directory layout are in [`api/contact-secrets.example.php`](api/contact-secrets.example.php). Generate each portal key with:

```bash
php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"
```

Run that twice per environment. Dev and production use different keys. `PORTAL_STATE_DIR` and `PORTAL_CONTRACTS_DIR` are absolute paths outside the document root. PHP must be able to write the state directory.

### Profile server

[`api/mcp.php`](api/mcp.php) is a stateless JSON-RPC endpoint at `https://jafaulkner.com/api/mcp.php`. It speaks MCP protocol versions `2026-07-28`, `2025-11-25`, and `2025-03-26`. Shared hosting holds no session and no long-lived stream, so each call is one POST and one JSON body.

It returns the public biography. It cannot send a message or store data.

| Tool | Returns |
| --- | --- |
| `get_profile` | Short biography. |
| `get_experience` | Takeflite, Portside, and Northern Alaska Tour Company. |
| `get_projects` | Pikas.info and the FFR Perfect Project. |
| `get_stack` | Languages and platforms named on the site. |
| `get_contact` | Email, GitHub, LinkedIn, and this site. |

Agents find the server through these files. Each one is served as itself. A missing file returns 404, because the Apache fallback would otherwise answer with `index.html` and a 200.

| File | Role |
| --- | --- |
| [`public/llms.txt`](public/llms.txt) | Short description and links. `index.html` points at it with `rel="describedby"`. |
| [`public/.well-known/mcp-server-card.json`](public/.well-known/mcp-server-card.json) | MCP server card. Name `com.jafaulkner/profile`. |
| [`public/.well-known/ard.json`](public/.well-known/ard.json) | Agent resource directory entry for that card. |
| [`public/robots.txt`](public/robots.txt) | Allows `/api/mcp.php`. Disallows the rest of `/api/` and `/portal`. |
| [`public/sitemap.xml`](public/sitemap.xml) | Home, experience, stack, projects, and contact. |

## Run the site

Node.js 22 and npm. CI uses that Node version.

```bash
git clone https://github.com/JustinAFaulkner/jafaulkner.git
cd jafaulkner
npm ci
npm run dev
```

Vite prints a local URL. `npm run build` typechecks and writes `dist/`. `npm run preview` serves that folder.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server, including the portal preview routes. |
| `npm run build` | Typecheck and production build. |
| `npm run preview` | Serve `dist/`. |
| `npm run test:e2e` | Playwright checks. Builds first when `CI` is unset. |
| `npm run test:contact` | Contact endpoint contract checks. Needs `bash`. |

The PHP checks are bash scripts, the same ones CI runs. On Windows, run them from Git Bash.

## Checks

CI runs four jobs on every push and pull request: deploy-script guards, the site build, the PHP endpoints, and the Playwright route checks. The workflow is [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

The PHP jobs need the CLI, `mbstring`, and `sodium`. They start a local server. Contact checks do not call Discord. Portal checks use fixtures for Stripe and Resend. Outbound HTTP from those servers is refused.

```bash
bash scripts/ci/test-contact.sh
bash scripts/ci/test-mcp.sh
bash scripts/ci/test-portal.sh
bash scripts/deploy/test-deploy.sh
```

After a build, `bash scripts/ci/check-discovery.sh dist` confirms the crawler files in `dist/` are the real text.

Playwright uses Chromium. The first local run needs `npx playwright install chromium`. The suite opens each public route, reads the discovery files, opens the portal sign-in form, and toggles the theme.

A weekly workflow checks outbound links in `index.html`, `src/`, and `public/` with [lychee](https://github.com/lycheeverse/lychee). It stays off pull requests so a third-party timeout does not block a merge. The config is [`lychee.toml`](lychee.toml).

Dependabot opens npm and GitHub Actions updates against `develop`.

## Deploy

A push to `develop` deploys the dev site. A push to `main` deploys production. A pull request uploads nothing. Rollback is a manual run of the Deploy workflow. Rolling back production requires the confirmation `deploy-production`.

The build leaves `VITE_API_BASE` unset. The browser calls `/api/contact.php` and `/api/portal.php` on the host that served the page. Upload is `rsync` over SSH. `contact-secrets.php` is placed on each API directory by hand and stays there across deploys and rollbacks.

| Secret | Use |
| --- | --- |
| `DEPLOY_HOST` | SSH host. |
| `DEPLOY_USER` | SSH user. |
| `DEPLOY_SSH_KEY` | Passphrase-free ed25519 private key, full PEM. |
| `DEPLOY_SSH_PORT` | Optional. Defaults to 22. |
| `DEPLOY_DEV_SITE_PATH` | Dev document root. |
| `DEPLOY_DEV_API_PATH` | Dev API directory. |
| `DEPLOY_PROD_SITE_PATH` | Production document root. |
| `DEPLOY_PROD_API_PATH` | Production API directory. |

Dev and production use different directories on the same host. The API paths differ from each other and from both site paths. The site upload leaves `api/` alone. The path rules, the previous-copy layout, and what an upload may delete are written in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). That file is the contract. `scripts/deploy/test-deploy.sh` locks it.

## Contributing

Issues and pull requests are welcome for the site: a broken route, a failing check, a clearer comment. Open them against `develop`.

The biography, project write-ups, and client records are personal. A content change should match what is already public on the site.

Leave `api/contact-secrets.php`, webhook URLs, and portal keys out of commits.

## License

[MIT](LICENSE). Copyright 2026 Justin Faulkner.
