#!/usr/bin/env bash
# Contract checks for api/mcp.php.
# The handler must stay read-only: no outbound HTTP, no other files, no shell.
set +x
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
client="$root/scripts/ci/http-request.php"
router="$root/scripts/ci/router.php"
prepend="$root/scripts/ci/block-outbound.php"
server="$root/api/mcp.php"

if ! command -v php >/dev/null 2>&1; then
  echo "php is required." >&2
  exit 1
fi

php -l "$server" >/dev/null

if grep -E -q 'contact-secrets|DISCORD|getenv|shell_exec|passthru|proc_open|popen|curl_|fsockopen|pfsockopen|\beval\s*\(|\bassert\s*\(|\bexec\s*\(|\bsystem\s*\(|\$_(GET|POST|REQUEST|COOKIE|FILES)\b|\b(include|require|include_once|require_once)\b|__DIR__|dirname\s*\(|file_put_contents|unlink\s*\(|\bfopen\s*\(|readfile\s*\(|\bmail\s*\(|unserialize\s*\(|\bextract\s*\(|parse_str\s*\(|create_function\s*\(' "$server"; then
  echo "mcp.php uses a capability this server is not allowed to have." >&2
  exit 1
fi

reads="$(grep -c 'file_get_contents' "$server" || true)"
if [ "$reads" != "1" ] || ! grep -q "file_get_contents('php://input')" "$server"; then
  echo "mcp.php may only read the request body." >&2
  exit 1
fi

http_keys="$(grep -o 'HTTP_[A-Z0-9_]*' "$server" | sort -u)"
if [ "$http_keys" != "HTTP_MCP_PROTOCOL_VERSION" ]; then
  echo "mcp.php reads an unexpected request header." >&2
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

port=18380
while [ "$port" -lt 18580 ]; do
  if ! (echo >/dev/tcp/127.0.0.1/"$port") >/dev/null 2>&1; then
    break
  fi
  port=$((port + 1))
done

outbound="$tmp/outbound.log"
touch "$outbound"
export CI_OUTBOUND_LOG="$outbound"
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
  echo "The profile test server did not block outbound HTTP." >&2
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
  local absent="${6:-}"
  local extra_headers="${7:--}"
  local code
  code="$(php -d display_errors=0 "$client" "$method" "$data_file" "$base/mcp.php" "$tmp/body" "$tmp/headers" "$extra_headers" 2>>"$tmp/client.err" || true)"
  if [ "$code" != "$want_code" ]; then
    fail "$label"
    echo "  HTTP $code, wanted $want_code" >&2
    cat "$tmp/body" >&2 || true
    return
  fi
  if [ "$want_body" = "-" ]; then
    if [ -s "$tmp/body" ]; then
      fail "$label"
      echo "  expected an empty body" >&2
      cat "$tmp/body" >&2 || true
      return
    fi
  elif [ -n "$want_body" ] && ! grep -q -F -- "$want_body" "$tmp/body"; then
    fail "$label"
    echo "  body missing: $want_body" >&2
    cat "$tmp/body" >&2 || true
    return
  fi
  if [ -n "$absent" ] && grep -q -F -- "$absent" "$tmp/body"; then
    fail "$label"
    echo "  body reflected: $absent" >&2
    cat "$tmp/body" >&2 || true
    return
  fi
  pass "$label"
}

printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25"}}' > "$tmp/init.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' > "$tmp/list.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_profile","arguments":{}}}' > "$tmp/profile.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_contact"}}' > "$tmp/contact.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_profile","arguments":{"cmd":"id"}}}' > "$tmp/args.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"../contact-secrets.php","arguments":{}}}' > "$tmp/path.json"
printf '%s\n' '{"jsonrpc":"2.0","method":"tools/call","params":{"name":"get_profile"}}' > "$tmp/note.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"https://evil.example/x"}}' > "$tmp/evil.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"profile://justin/profile"}}' > "$tmp/resource.json"
printf '%s\n' '[{"jsonrpc":"2.0","id":1,"method":"ping"}]' > "$tmp/batch.json"
printf '%s\n' 'not-json' > "$tmp/bad.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"subscriptions/listen"}' > "$tmp/listen.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"ping","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' > "$tmp/mismatch.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_profile","_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' > "$tmp/current.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' > "$tmp/discover.json"
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"ping"}' > "$tmp/ping.json"
head -c 9000 /dev/zero | tr '\0' 'a' > "$tmp/large.bin"
printf '%s\n' 'MCP-Protocol-Version: 2025-03-26' > "$tmp/old-header.txt"
printf '%s\n' 'MCP-Protocol-Version: 2026-07-28' > "$tmp/current-header.txt"
printf '%s\n' 'MCP-Protocol-Version: 1900-01-01' > "$tmp/bogus-header.txt"
printf '%s\n' 'MCP-Protocol-Version: <script>alert(1)</script>' > "$tmp/script-header.txt"

request GET - 405 'This endpoint accepts POST.' 'GET is rejected'
if grep -i -q 'mcp-session-id' "$tmp/headers"; then
  fail 'GET does not start a session'
else
  pass 'GET does not start a session'
fi

request OPTIONS - 204 - 'OPTIONS is empty'
request POST "$tmp/init.json" 200 '"protocolVersion":"2025-11-25"' 'initialize speaks the legacy protocol' 'resultType'
if grep -i -q 'set-cookie' "$tmp/headers" || grep -i -q 'mcp-session-id' "$tmp/headers"; then
  fail 'initialize sets no cookie or session'
else
  pass 'initialize sets no cookie or session'
fi
if ! grep -i -q 'access-control-allow-origin: \*' "$tmp/headers"; then
  fail 'initialize allows browser clients'
else
  pass 'initialize allows browser clients'
fi

request POST "$tmp/list.json" 200 '"name":"get_profile"' 'tools/list names the profile tool' 'resultType'
if ! grep -q '"additionalProperties":false' "$tmp/body" || ! grep -q '"readOnlyHint":true' "$tmp/body"; then
  fail 'tools are closed and read-only'
else
  pass 'tools are closed and read-only'
fi

request POST "$tmp/profile.json" 200 "Alaska's demanding aviation tourism sector" 'get_profile returns the public biography' 'discord'
request POST "$tmp/contact.json" 200 'justinaveryfaulkner@gmail.com' 'get_contact returns the public email' 'contact-secrets'
if ! grep -q 'cannot send a message' "$tmp/body"; then
  fail 'get_contact says it cannot send a message'
else
  pass 'get_contact says it cannot send a message'
fi

request POST "$tmp/args.json" 200 'This tool does not take arguments.' 'extra arguments are rejected' 'cmd'
request POST "$tmp/path.json" 200 'Unknown tool.' 'a path is not a tool name' 'contact-secrets'
request POST "$tmp/note.json" 202 - 'a notification returns no profile text' "Alaska's demanding aviation tourism sector"
request POST "$tmp/resource.json" 200 "Alaska's demanding aviation tourism sector" 'resources/read returns the biography'
request POST "$tmp/evil.json" 200 'Unknown resource.' 'an unknown resource is not echoed' 'evil.example'
request POST "$tmp/batch.json" 400 'Batch requests are not supported.' 'batch requests are rejected'
request POST "$tmp/bad.json" 400 'Parse error.' 'invalid JSON is rejected'
request POST "$tmp/large.bin" 413 'Request body is too large.' 'oversized body is rejected'
request POST "$tmp/listen.json" 200 'Method not found.' 'a long-lived stream is not opened'
request POST "$tmp/mismatch.json" 400 'does not match' 'the protocol header must match the body' '' "$tmp/old-header.txt"
request POST "$tmp/current.json" 200 '"resultType":"complete"' 'the current protocol returns a complete result' '' "$tmp/current-header.txt"
if ! grep -q "Alaska's demanding aviation tourism sector" "$tmp/body"; then
  fail 'the current protocol still returns the biography'
else
  pass 'the current protocol still returns the biography'
fi
request POST "$tmp/discover.json" 200 '"supportedVersions"' 'server/discover lists protocol versions' 'discord' "$tmp/current-header.txt"
request POST "$tmp/ping.json" 400 '"code":-32022' 'an unknown protocol version is rejected' '<script>' "$tmp/script-header.txt"
request POST "$tmp/ping.json" 400 '1900-01-01' 'a dated but unsupported version is named' '' "$tmp/bogus-header.txt"

if [ -s "$outbound" ]; then
  fail 'profile handler made no outbound request'
  cat "$outbound" >&2
else
  pass 'profile handler made no outbound request'
fi

if [ "$failures" -ne 0 ]; then
  echo "$failures check(s) failed." >&2
  echo "--- server log ---" >&2
  cat "$tmp/server.log" >&2 || true
  exit 1
fi
echo "All profile checks passed."
