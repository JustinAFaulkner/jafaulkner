# Justin Faulkner

Personal site for Justin Faulkner [jafaulkner.com](https://jafaulkner.com) covering engineering work highlights, experience, and more. Includes a read-only [MCP](https://modelcontextprotocol.io) server that serves the public information for agents.

[![Site](https://img.shields.io/badge/site-jafaulkner.com-6A4DE6)](https://jafaulkner.com)
[![CI](https://img.shields.io/github/actions/workflow/status/JustinAFaulkner/jafaulkner/ci.yml?branch=main&label=CI)](https://github.com/JustinAFaulkner/jafaulkner/actions/workflows/ci.yml?query=branch%3Amain)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

## Start here

| You want to | Do this |
| --- | --- |
| Read the site | Open [jafaulkner.com](https://jafaulkner.com) |
| Run the pages on your machine | [Run the site](#run-the-site). Node.js 22 and npm. |
| Check the PHP endpoints | [Checks](#checks). PHP CLI with `mbstring`, `sodium`, and `pdo_mysql`. |
| Look up the public profile from an agent | Point it at [the profile server](#profile-server) |
| Change the site | Open a pull request against `develop`. |

## Pages

| Path | What it is |
| --- | --- |
| `/` and `/work` | Home; selected engineering snapshots and a short biography. |
| `/experience` | Work and educational history. |
| `/stack` | Language and platform expertise. |
| `/projects` | Independent work and personal projects. |
| `/contact` | Contact page. |
| `/portal` | Client portal. Email sign-in, company accounts, invoices, and contracts. |

`npm run dev` also serves `/portal-preview/admin` and `/portal-preview/client`. Those routes are left out of the production build. The admin preview includes the accounts table, company page, new customer, and new invoice.

## Repository

The browser app is Vite and React. Apache serves the built files and sends unknown paths to `index.html`. Three PHP scripts answer `/api/*`. They have no Composer project and no `vendor` tree.

| Path | Role |
| --- | --- |
| `src/` | React pages, layout, and theme. |
| `content/biography.json` | Home-page biography. `llms.txt` and the MCP profile are generated from it. |
| `public/` | Fonts, images, `robots.txt`, `llms.txt`, `sitemap.xml`, and the agent discovery files. |
| `design/images/` | Source photos. `scripts/images/optimize.mjs` writes the files in `public/images/`. |
| `api/contact.php` | Contact form. Posts a Discord embed. |
| `api/portal.php` | Client portal. Company accounts live in MySQL or MariaDB. Stripe holds the invoices. Resend sends the sign-in mail. |
| `api/schema/accounts.sql` | Account table. Apply it by hand. Deploy does not upload `api/schema/`. |
| `api/schema/contracts.sql` | Contract table. Apply it after the account table. |
| `api/schema/contracts-acceptance.sql` | Adds ready status and acceptance columns to an existing contract table. |
| `api/mcp.php` | Read-only profile server. |
| `api/contact-secrets.example.php` | Key names the live API expects. |
| `e2e/` | Playwright route checks. |
| `scripts/ci/` | PHP contract checks and the discovery-file check. |
| `scripts/deploy/` | Build, upload, and rollback. |
| `.github/workflows/` | CI on every push and pull request. Deploy on `develop` and `main`. A weekly outbound link check. |

The Stack page describes work done on other systems: VB.NET, C#, SQL Server, payment integrations, and Azure. This repository is TypeScript, React, and PHP.

The public biography lives in [`content/biography.json`](content/biography.json). The home page reads that file. `npm run dev` and `npm run build` write the same text into `public/llms.txt` and `api/mcp.php`.

### Frontend

- [Vite](https://vite.dev/) 8, [React](https://react.dev/) 19, TypeScript, [Tailwind CSS](https://tailwindcss.com/) 4, and [React Router](https://reactrouter.com/) 7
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

The script reads `DISCORD_WEBHOOK_URL` from the path in `CONTACT_SECRETS_FILE`. A missing or invalid webhook returns 503. One address may complete one attempt per 10 seconds.

`npm run dev` serves the pages. The form posts to `/api/contact.php` on the host that served the page, so a local Vite session has no contact endpoint unless you put the PHP files behind that path yourself.

### Client portal

`/portal` emails a sign-in link, then lists contracts and Stripe invoices for that company. A client signs in with the active account's main contact email. The admin address can manage company accounts from a compact table, open a company page with that company's contracts and last 5 invoices, start a contract from the website redesign agreement, create an invoice for an active account, add line items from that customer's active contract, copy an invoice into a new draft, and read Resend usage. A customer may have more than one contract. A contract stays a draft until the admin marks it ready. That mark is the admin sign-off, and the signed-in customer can then see the contract. The customer accepts on the portal with a typed name and a checkbox at the bottom of the contract. Acceptance stores the name, time, and accepting account, makes the contract active, and locks it. When the project fee is due on signing, acceptance also creates and sends the first Stripe invoice for the project fee plus the first month of hosting when the provider hosts, and domain management when the provider manages the domain. A 50/50 split invoices half the project fee, rounded to the nearest cent. Payment on delivery does not create an invoice on acceptance. Stripe sends that invoice email. If Stripe cannot create or send it, the contract stays active and the admin still needs to send the invoice. An active contract cannot be edited; terminate it and start a new one. If the end date has arrived, the contract is not shown as active. Clients cannot see drafts. Clients open a contract as a printable page. Inactive accounts cannot sign in, including to contracts. Creating an account creates the Stripe customer. An invoice no longer creates a customer from a new email. A contact email or invoice email cannot match another account's contact email or invoice email. The same account may use one address for both. Card numbers stay on Stripe.

If the account database is missing or unreachable, or the contracts table is missing, the portal returns 503 and does not fall back to files or Stripe-only accounts.

`/api/portal.php` takes an `action` query parameter.

| Action | Method | Who |
| --- | --- | --- |
| `request-link` | POST | A valid email receives `{ "ok": true }`. Mail goes out when the address is the admin or an active account's main contact email. |
| `redeem` | POST | The person who opened the link. Sets the session cookie. |
| `session` | GET | The current cookie, or `{ "authenticated": false }`. |
| `logout` | POST | Clears the session. |
| `invoices` | GET | A signed-in client or the admin. Inactive accounts are omitted. |
| `contract` | GET | `id` returns one contract. A client sees a ready, active, ended, or terminated contract on their active account. Drafts stay hidden. The admin may read any contract, including after inactivation. `invoice` still streams a legacy contract PDF for an invoice the session can see. |
| `contract` | POST | Admin. Creates a draft contract from a template. |
| `contracts` | GET | A signed-in client lists their contracts except drafts. Admin lists every contract for `account`. |
| `templates` | GET | Admin. Lists contract templates. |
| `contract-update` | POST | Admin. Edits a draft contract. |
| `contract-on` | POST | Admin. Marks a draft contract ready. That mark is the admin sign-off. |
| `contract-accept` | POST | A signed-in client. Accepts a ready contract with a typed name and checkbox. Acceptance makes the contract active. When payment is due on signing, Stripe emails the first invoice for the project fee and the first month of included hosting or domain management. A split payment invoices 50% of the project fee only. Payment on delivery creates no invoice. A second accept does not create another invoice. If the contract becomes active and Stripe cannot send the invoice, the contract stays active and the response says the invoice still needs to be sent. |
| `contract-off` | POST | Admin. Terminates an active contract. |
| `invoice` | POST | Admin. Creates a Stripe invoice for an existing active account. |
| `invoice-lines` | GET | Admin. Suggested line items from an active account's currently active contract. `account` is the account id. |
| `usage` | GET | Admin. Resend sending totals. |
| `accounts` | GET | Admin. Lists accounts. `status` is `active` (default), `inactive`, or `all`. |
| `account` | GET | Admin. One account, its contracts, and its last 5 invoices. `id` is the account id. |
| `account` | POST | Admin. Creates a company account and its Stripe customer. |
| `account-update` | POST | Admin. Edits a company account and keeps Stripe in sync. |
| `account-off` | POST | Admin. Inactivates an account. |
| `account-on` | POST | Admin. Reactivates an account. |

The key names and the directory layout are in [`api/contact-secrets.example.php`](api/contact-secrets.example.php). Generate each portal key with:

```bash
php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"
```

Run that twice per environment. Dev and production use different keys. `PORTAL_STATE_DIR` and `PORTAL_CONTRACTS_DIR` are absolute paths outside the document root. PHP must be able to write the state directory.

Create a MySQL or MariaDB database for each environment, apply [`api/schema/accounts.sql`](api/schema/accounts.sql) and then [`api/schema/contracts.sql`](api/schema/contracts.sql), and put the `PORTAL_DB_*` values in that environment's `contact-secrets.php`. If `portal_contracts` already exists from an earlier schema, apply [`api/schema/contracts-acceptance.sql`](api/schema/contracts-acceptance.sql) once instead of re-applying `contracts.sql`. PHP needs `pdo_mysql`. Leave `PORTAL_DB_PORT` empty to use 3306.

### Profile server

[`api/mcp.php`](api/mcp.php) is a stateless JSON-RPC endpoint at `https://jafaulkner.com/api/mcp.php`. It speaks MCP protocol versions `2026-07-28`, `2025-11-25`, and `2025-03-26`. Shared hosting holds no session and no long-lived stream, so each call is one POST and one JSON body.

It returns the public biography. It cannot send a message or store data.

| Tool | Returns |
| --- | --- |
| `get_profile` | Home-page biography. |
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
| `npm run sync:biography` | Write `llms.txt` and the MCP profile from `content/biography.json`. |
| `npm run preview` | Serve `dist/`. |
| `npm run test:e2e` | Playwright checks. Builds first when `CI` is unset. |
| `npm run test:contact` | Contact endpoint contract checks. Needs `bash`. |

The PHP checks are bash scripts, the same ones CI runs. On Windows, run them from Git Bash.

## Checks

CI runs four jobs on every push and pull request: deploy-script guards, the site build, the PHP endpoints, and the Playwright route checks. The workflow is [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

The PHP jobs need the CLI, `mbstring`, `sodium`, and `pdo_mysql`. They start a local server. Contact checks do not call Discord. Portal checks use fixtures for Stripe and Resend, and a MySQL or MariaDB database named by `PORTAL_TEST_DB_*` (defaults match the CI service). Outbound HTTP from those servers is refused.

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

The biography, project write-ups, and client records are personal. Change the biography in `content/biography.json`. Other content changes should match what is already public on the site.

Leave `api/contact-secrets.php`, webhook URLs, portal keys, and database passwords out of commits.

## License

[MIT](LICENSE). Copyright 2026 Justin Faulkner.
