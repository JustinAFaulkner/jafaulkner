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

if ! grep -qE '^#[[:space:]]+[^[:space:]]' "$dist/llms.txt"; then
  fail "llms.txt is missing an H1 title."
fi
if ! grep -qE '\[[^]]+\]\([^)]+\)' "$dist/llms.txt"; then
  fail "llms.txt has no Markdown link."
fi
if [ "$(wc -c < "$dist/llms.txt")" -lt 50 ]; then
  fail "llms.txt is too short to describe the site."
fi

for path in / /experience /stack /projects /contact; do
  if ! grep -q "https://jafaulkner.com${path}</loc>" "$dist/sitemap.xml" && ! grep -q "https://jafaulkner.com${path}" "$dist/sitemap.xml"; then
    fail "sitemap.xml is missing https://jafaulkner.com${path}."
  fi
done

if [ -f "$dist/.well-known/ard.json" ] || [ -f "$dist/.well-known/ai-catalog.json" ]; then
  fail "An ARD manifest is present. This site has no agent API to catalog."
fi

if ! grep -q 'rel="describedby"' "$dist/index.html" || ! grep -q 'href="/llms.txt"' "$dist/index.html"; then
  fail "index.html does not point agents at /llms.txt."
fi

echo "Discovery files are ready."
