#!/usr/bin/env bash
# Contract checks for api/contact.php. No Discord call is made.
# Outbound HTTP from the test server is wrapped and refused.
set +x
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
client="$root/scripts/ci/http-request.php"
router="$root/scripts/ci/router.php"
prepend="$root/scripts/ci/block-outbound.php"

if ! command -v php >/dev/null 2>&1; then
  echo "php is required." >&2
  exit 1
fi
if ! php -r 'exit(extension_loaded("mbstring") ? 0 : 1);'; then
  echo "php-mbstring is required." >&2
  exit 1
fi

tmp="$(mktemp -d)"
server_pid=""
failures=0
cleanup() {
  if [ -n "$server_pid" ]; then
    kill "$server_pid" >/dev/null 2>&1 || true
    wait "$server_pid" >/dev/null 2>&1 || true
  fi
  rm -rf "$tmp"
}
trap cleanup EXIT

pass() { echo "ok: $*"; }
fail() {
  echo "FAIL: $*" >&2
  failures=$((failures + 1))
}

port=18080
while [ "$port" -lt 18280 ]; do
  if ! (echo >/dev/tcp/127.0.0.1/"$port") >/dev/null 2>&1; then
    break
  fi
  port=$((port + 1))
done

outbound="$tmp/outbound.log"
touch "$outbound"
export CI_OUTBOUND_LOG="$outbound"
export CONTACT_SECRETS_FILE="$tmp/secrets.php"
base="http://127.0.0.1:$port"

php \
  -d auto_prepend_file="$prepend" \
  -d display_errors=0 \
  -d log_errors=1 \
  -d opcache.enable_cli=0 \
  -S "127.0.0.1:$port" \
  "$router" \
  >"$tmp/server.log" 2>&1 &
server_pid="$!"

ready=0
for _ in $(seq 1 100); do
  php -d display_errors=0 "$client" GET - "$base/probe" "$tmp/body" >/dev/null 2>>"$tmp/client.err" || true
  if [ -f "$tmp/body" ] && grep -q -F 'blocked' "$tmp/body"; then
    ready=1
    break
  fi
  sleep 0.1
done
if [ "$ready" -ne 1 ]; then
  echo "The contact test server did not block outbound HTTP." >&2
  cat "$tmp/server.log" >&2 || true
  exit 1
fi
: > "$outbound"

request() {
  local method="$1"
  local data_file="$2"
  local want_code="$3"
  local want_body="$4"
  local label="$5"
  local code
  code="$(php -d display_errors=0 "$client" "$method" "$data_file" "$base/contact.php" "$tmp/body" 2>>"$tmp/client.err" || true)"
  if [ "$code" != "$want_code" ]; then
    fail "$label"
    echo "  HTTP $code, wanted $want_code" >&2
    cat "$tmp/body" >&2 || true
    return
  fi
  if [ -n "$want_body" ] && ! grep -q -F -- "$want_body" "$tmp/body"; then
    fail "$label"
    echo "  body missing: $want_body" >&2
    cat "$tmp/body" >&2 || true
    return
  fi
  pass "$label"
}

write_secrets() {
  cat > "$CONTACT_SECRETS_FILE" <<EOF
<?php
return ['DISCORD_WEBHOOK_URL' => '$1'];
EOF
}

printf '%s\n' 'not-json' > "$tmp/bad.json"
printf '%s\n' '{}' > "$tmp/empty.json"
printf '%s\n' '{"name":"Ada","email":"ada@example.com","message":"Hello"}' > "$tmp/valid.json"
printf '%s\n' '{"name":"Ada","email":"ada@example.com","message":"Hello","contact_company_url":"https://example.com"}' > "$tmp/honeypot.json"
head -c 10001 /dev/zero | tr '\0' 'a' > "$tmp/large.bin"

request GET - 405 'Method not allowed' 'GET is rejected'

rm -f "$CONTACT_SECRETS_FILE"
request POST "$tmp/empty.json" 503 'not configured' 'missing secrets file is refused'

write_secrets 'https://example.com/not-discord'
request POST "$tmp/valid.json" 503 'not configured' 'non-Discord webhook host is refused'

write_secrets 'https://discord.com/api/webhooks/ci/blocked'
request POST "$tmp/bad.json" 400 'Invalid request body' 'invalid JSON is rejected'
request POST "$tmp/empty.json" 400 'Missing required fields' 'missing name, email, or message is rejected'
request POST "$tmp/large.bin" 413 'Payload too large' 'oversized body is rejected'

php -r '
foreach (["127.0.0.1", "::1", "unknown"] as $ip) {
    $path = sys_get_temp_dir() . "/contact-" . md5($ip) . ".lock";
    if (is_file($path)) {
        unlink($path);
    }
}
'
request POST "$tmp/honeypot.json" 200 '"success":true' 'honeypot is acknowledged'

if [ -s "$outbound" ]; then
  fail 'contact handler made no outbound request'
  cat "$outbound" >&2
else
  pass 'contact handler made no outbound request'
fi

if [ "$failures" -ne 0 ]; then
  echo "$failures check(s) failed." >&2
  exit 1
fi
echo "All contact checks passed."
