#!/usr/bin/env bash
# The client fallback answers unknown paths with index.html and a 200.
# Crawler files have to be the real text, or Lighthouse treats the app
# shell as an invalid robots.txt, llms.txt, or ARD manifest.
set +x
set -euo pipefail

dist="${1:?frontend dist directory}"

fail() {
  echo "$1" >&2
  exit 1
}

require_text() {
  local file="$1"
  if [ ! -f "$dist/$file" ]; then
    fail "Frontend build is missing $file."
  fi
  if grep -q '<html' "$dist/$file"; then
    fail "$file is the app shell. Serve the real file."
  fi
}

require_text robots.txt
require_text llms.txt
require_text sitemap.xml

if ! grep -q 'User-agent:' "$dist/robots.txt"; then
  fail "robots.txt has no User-agent rule."
fi
if ! grep -q 'Sitemap: https://jafaulkner.com/sitemap.xml' "$dist/robots.txt"; then
  fail "robots.txt does not point at the sitemap."
fi
if ! grep -q 'Allow: /api/mcp.php' "$dist/robots.txt"; then
  fail "robots.txt does not allow the profile server."
fi
if ! grep -q 'Disallow: /api/' "$dist/robots.txt"; then
  fail "robots.txt does not keep the rest of /api/ out of the crawl."
fi
if ! grep -q 'Agentmap: https://jafaulkner.com/.well-known/ard.json' "$dist/robots.txt"; then
  fail "robots.txt does not point at the ARD manifest."
fi

if ! grep -qE '^#[[:space:]]+[^[:space:]]' "$dist/llms.txt"; then
  fail "llms.txt is missing an H1 title."
fi
if ! grep -qE '\[[^]]+\]\([^)]+\)' "$dist/llms.txt"; then
  fail "llms.txt has no Markdown link."
fi
if [ "$(wc -c < "$dist/llms.txt")" -lt 50 ]; then
  fail "llms.txt is too short to describe the site."
fi
if ! grep -q 'https://jafaulkner.com/api/mcp.php' "$dist/llms.txt"; then
  fail "llms.txt does not mention the profile server."
fi
if grep -q 'no agent API' "$dist/llms.txt"; then
  fail "llms.txt still says there is no agent API."
fi

for path in / /experience /stack /projects /contact; do
  if ! grep -q "https://jafaulkner.com${path}</loc>" "$dist/sitemap.xml" && ! grep -q "https://jafaulkner.com${path}" "$dist/sitemap.xml"; then
    fail "sitemap.xml is missing https://jafaulkner.com${path}."
  fi
done

if [ -f "$dist/.well-known/ai-catalog.json" ]; then
  fail "The legacy AI catalog is present. Use .well-known/ard.json."
fi

if ! command -v node >/dev/null 2>&1; then
  fail "node is required to check the ARD manifest."
fi

export DISCOVERY_DIST="$dist"
node --input-type=module <<'EOF'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = process.env.DISCOVERY_DIST
const ard = JSON.parse(readFileSync(join(dist, '.well-known/ard.json'), 'utf8'))
const card = JSON.parse(readFileSync(join(dist, '.well-known/mcp-server-card.json'), 'utf8'))

function die(message) {
  console.error(message)
  process.exit(1)
}

if (!Array.isArray(ard.entries) || ard.entries.length !== 1) {
  die('ard.json must list exactly one entry.')
}
const entry = ard.entries[0]
if (entry.identifier !== 'urn:air:jafaulkner.com:profile') {
  die('ard.json identifier must be urn:air:jafaulkner.com:profile.')
}
if (entry.displayName !== 'Justin Faulkner') {
  die('ard.json displayName is wrong.')
}
if (entry.type !== 'application/mcp-server-card+json') {
  die('ard.json type must be the MCP server card media type.')
}
if (entry.data !== undefined) {
  die('ard.json must point at a URL, not embed the card.')
}
if (entry.url !== 'https://jafaulkner.com/.well-known/mcp-server-card.json') {
  die('ard.json URL must be the MCP server card.')
}
const queries = entry.representativeQueries
if (!Array.isArray(queries) || queries.length < 2 || queries.length > 5) {
  die('ard.json needs 2 to 5 representative queries.')
}
if (queries.some((query) => typeof query !== 'string' || query.trim() === '')) {
  die('ard.json representative queries must be non-empty strings.')
}
const caps = entry.capabilities
const expected = ['get_profile', 'get_experience', 'get_projects', 'get_stack', 'get_contact']
if (!Array.isArray(caps) || caps.join(',') !== expected.join(',')) {
  die('ard.json capabilities do not match the profile tools.')
}
if (card.$schema !== 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json') {
  die('mcp-server-card.json schema URL is wrong.')
}
if (card.name !== 'com.jafaulkner/profile') {
  die('mcp-server-card.json name is wrong.')
}
if (typeof card.description !== 'string' || card.description.length < 1 || card.description.length > 100) {
  die('mcp-server-card.json description must be 1 to 100 characters.')
}
const remote = Array.isArray(card.remotes) ? card.remotes[0] : null
if (!remote || remote.type !== 'streamable-http' || remote.url !== 'https://jafaulkner.com/api/mcp.php') {
  die('mcp-server-card.json must point at /api/mcp.php over streamable HTTP.')
}
const cardText = JSON.stringify(card)
if (/discord|webhook|contact-secrets/i.test(cardText)) {
  die('mcp-server-card.json contains a private term.')
}
EOF

if ! grep -q 'rel="describedby"' "$dist/index.html" || ! grep -q 'href="/llms.txt"' "$dist/index.html"; then
  fail "index.html does not point agents at /llms.txt."
fi
if ! grep -q 'rel="ard"' "$dist/index.html" || ! grep -q 'href="/.well-known/ard.json"' "$dist/index.html"; then
  fail "index.html does not point agents at the ARD manifest."
fi

echo "Discovery files are ready."
