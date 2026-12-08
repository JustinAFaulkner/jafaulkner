# Project memory

## Product intent & audience

- Personal portfolio website for Justin Faulkner, a .NET/Payments software engineer
- Showcases selected work, engineering experience, technical stack, and provides a working contact channel
- Audience: recruiters, engineering managers, potential clients evaluating technical depth
- Also contains an interactive tool with an aircraft-style seating/cargo configuration chart (seat assignment + COG/center-of-gravity plotting)

## Brand personality & voice

- "Obsidian Kinetic" identity — dark, technical, precise, kinetic
- Engineer-first tone: terminal motifs, `whoami` blocks, CV rendered as terminal output
- Content emphasizes metrics, systems thinking, and hands-on engineering tenets
- Honesty in claims — avoid misleading technical labels (e.g., removed "256-bit TLS" messaging)

## Visual design & UX direction

- Dark obsidian base palette with indigo/violet/sky accent gradients
- Typography: Plus Jakarta Sans (headlines), Inter (body), JetBrains Mono (technical labels/code)
- Glassmorphic surfaces with ambient chromatic glows; pill-shaped buttons; primary CTA `bg-primary text-on-primary`
- Bento-grid layouts for stack content; card-based project showcases
- Shared header/footer; nav: Work, Experience, About, Stack, Contact
- Fully responsive; route-based code splitting with lazy-loaded pages

### Background treatment (recurring user sensitivity)
- Background grid/bloom/halo effects must be organic, not procedural — multiple offset bloom sources, gentle drift, layered grids
- No visible edges/clipping: layers must fade fully to transparent/black on all sides
- Favor variability/asymmetry over symmetrical procedural effects
- `prefers-reduced-motion` disables background animation

### Seating chart / COG tool
- Cabin silhouette is slightly cylindrical with rounded ends — user dislikes a strongly elliptical shape
- Cabin uses a fixed seven-column width; Base and Mail configurations keep identical seat sizing — switching configs must NEVER resize elements
- Mail configuration: rows 5+ render as empty, tinted mail-space columns (no seat numbers/passenger info); mail space visually denoted by tint/color, not shrinking
- Configuration selection is a readable toggle (Base/Mail), not a dropdown
- Out-of-limit COG markers must NOT have red highlighting/outlines; out-of-limit status is communicated in the calculation panel instead

### Gateway engine graphic (Work/home hero)
- SVG: three top-labeled elements on one centerline — CARD (Windcave, red-orange ~#EE4B2B), ROUTING (ecrypt, cyan ~#00F0FF), DESTINATION (green ~#0BDA51); labels use `//` variant style
- Only the center line from routing block to gateways remains — upper/lower connector lines removed
- DESTINATION cycles gateway names every 2s (Verifone, Authorize.Net, Ecommpay, Converge, Paydock, Moneris, PayPal, Connected Payments)
- "ONE INTERFACE" text is white; user is hands-on about colors, alignment, micro-copy here

### Panel draw-in animation (gateway engine / encryption library panels)
- Panels have a draw-in effect; reverse "un-draw" on minimize caused partial redraws on quick reopen
- Decision: reset must be instant on close (snap to fully undrawn) so reopen always plays the draw-in from start — never play keyframes in reverse on close

### Page header standard (Contact page is reference)
- `<header>` as `flex flex-col items-start gap-space-sm max-w-3xl mb-space-xl`
- Pill label: colored dot + primary label + `//` + variant
- Headline: `font-display-hero text-headline-lg-mobile md:text-display-hero tracking-tight mt-space-xs`
- Lead: `font-body-lg text-body-md md:text-body-lg max-w-2xl leading-relaxed`
- Avoid: rounded pill container, `font-headline-lg`, `max-w-5xl`/`max-w-4xl` wrapper

## Decisions, constraints & rationale

- Vite + React + TypeScript + Tailwind CSS
- **Supabase fully removed (user decision, completed): database entirely unused; contact form relies ONLY on the Discord webhook**
  - Webhook logic now lives in a dedicated standalone server file (`server/contact-webhook.js`) — user explicitly disliked it residing under Supabase function folder structure
  - Exposes a single `/api/contact` endpoint: validates form fields, posts to Discord
  - `DISCORD_WEBHOOK_URL` read from server env at startup (was previously a Supabase secret — user must set it wherever the server runs)
  - Removed: `supabase` folder, Supabase client dependency, Supabase URL/key env vars, type declarations
  - Server must be hosted somewhere reachable; static host redirect rules needed to route `/api/contact` to it
  - Remote Supabase project (and its Discord secret) left untouched deliberately — decommissioning is user's call
- Design from Stitch files + DESIGN.md
- Five pages; Work is home; Experience page added beyond original designs; Writing & Notes page fully removed
- Removed "256-bit TLS" footer label; all page headers normalized to Contact pattern
- Gateway graphic simplified (single connector line) and panel animation reset made instant-on-close; build passes

## Open questions & assumptions

- Discord webhook server hosting/endpoint routing for `/api/contact` not yet resolved; `DISCORD_WEBHOOK_URL` must be set at the new server
- Remote Supabase project still exists with old deployed function — user may want to decommission it
- Recent changes (Supabase removal, gateway line removal, animation reset fix, cabin tool updates) not yet user-verified in browser; expect iteration
- No analytics or SEO meta configured yet
- Contact form spam protection: no CAPTCHA/rate limiting
- Deployment target not yet specified