#!/usr/bin/env bash
# Contract checks for api/portal.php. Stripe and Resend are fixtures.
# Outbound HTTP from the test server is refused.
set +x
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
client="$root/scripts/ci/http-request.php"
router="$root/scripts/ci/router.php"
prepend="$root/scripts/ci/portal-prepend.php"

if ! command -v php >/dev/null 2>&1; then
  echo "php is required." >&2
  exit 1
fi
if ! php -r 'exit(extension_loaded("mbstring") ? 0 : 1);'; then
  echo "php-mbstring is required." >&2
  exit 1
fi
if ! php -r 'exit(extension_loaded("sodium") ? 0 : 1);'; then
  echo "php-sodium is required." >&2
  exit 1
fi
if ! php -r 'exit(extension_loaded("pdo_mysql") ? 0 : 1);'; then
  echo "php-pdo_mysql is required." >&2
  exit 1
fi

php -l "$root/api/portal.php" >/dev/null
php -l "$root/api/lib/portal_lib.php" >/dev/null
php -l "$root/api/lib/portal_accounts.php" >/dev/null
php -l "$root/api/lib/portal_contracts.php" >/dev/null

if grep -n -E 'Access-Control-Allow-Origin|eval\(' "$root/api/portal.php" "$root/api/lib/portal_lib.php" "$root/api/lib/portal_accounts.php" "$root/api/lib/portal_contracts.php"; then
  echo "portal code allows every origin or evaluates input." >&2
  exit 1
fi
if grep -n -E 'rk_live_|sk_live_' "$root/api/portal.php" "$root/api/lib/portal_lib.php" "$root/api/lib/portal_accounts.php" "$root/api/lib/portal_contracts.php"; then
  echo "portal code contains a live key." >&2
  exit 1
fi
for needle in sodium_crypto_secretbox hash_equals __Host-portal 'follow_location' ; do
  if ! grep -q -F -- "$needle" "$root/api/lib/portal_lib.php"; then
    echo "portal library is missing ${needle}." >&2
    exit 1
  fi
done
if ! grep -q -F -- 'portal_accounts' "$root/api/lib/portal_lib.php" || ! grep -q -F -- 'pdo_mysql' "$root/api/lib/portal_accounts.php"; then
  echo "portal library is missing the account database." >&2
  exit 1
fi

php "$root/scripts/ci/portal-unit.php"

tmp="$(mktemp -d)"
server_pid=""
nodb_pid=""
failures=0
cleanup() {
  if [ -n "$server_pid" ]; then
    kill "$server_pid" >/dev/null 2>&1 || true
    wait "$server_pid" >/dev/null 2>&1 || true
  fi
  if [ -n "$nodb_pid" ]; then
    kill "$nodb_pid" >/dev/null 2>&1 || true
    wait "$nodb_pid" >/dev/null 2>&1 || true
  fi
  rm -rf "$tmp"
}
trap cleanup EXIT

pass() { echo "ok: $*"; }
fail() {
  echo "FAIL: $*" >&2
  failures=$((failures + 1))
}

mkdir -m 700 "$tmp/state" "$tmp/contracts" "$tmp/docroot"
printf '%s\n' '%PDF-1.4 test' > "$tmp/contracts/cus_client.pdf"
outbound="$tmp/outbound.log"
fixture="$tmp/fixture.log"
touch "$outbound" "$fixture"
export CI_OUTBOUND_LOG="$outbound"
export PORTAL_FIXTURE_LOG="$fixture"
export CONTACT_SECRETS_FILE="$tmp/secrets.php"
export PORTAL_CI=1

export PORTAL_TEST_HMAC="$(php -r 'echo base64_encode(random_bytes(32));')"
export PORTAL_TEST_BOX="$(php -r 'echo base64_encode(random_bytes(32));')"
export PORTAL_TEST_STATE="$tmp/state"
export PORTAL_TEST_CONTRACTS="$tmp/contracts"
export PORTAL_TEST_SECRETS="$CONTACT_SECRETS_FILE"
export PORTAL_TEST_DB_HOST="${PORTAL_TEST_DB_HOST:-127.0.0.1}"
export PORTAL_TEST_DB_NAME="${PORTAL_TEST_DB_NAME:-portal_ci}"
export PORTAL_TEST_DB_USER="${PORTAL_TEST_DB_USER:-portal_ci}"
export PORTAL_TEST_DB_PASSWORD="${PORTAL_TEST_DB_PASSWORD:-ci-portal}"
export PORTAL_TEST_DB_PORT="${PORTAL_TEST_DB_PORT:-3306}"
php -r '
$secrets = [
  "DISCORD_WEBHOOK_URL" => "https://discord.com/api/webhooks/ci/blocked",
  "STRIPE_SECRET_KEY" => "sk_test_ci",
  "RESEND_API_KEY" => "re_test_ci_key",
  "PORTAL_FROM_EMAIL" => "Justin Faulkner <portal@example.com>",
  "PORTAL_BASE_URL" => "https://portal.example",
  "PORTAL_ADMIN_EMAIL" => "admin@example.com",
  "PORTAL_HMAC_KEY" => getenv("PORTAL_TEST_HMAC"),
  "PORTAL_BOX_KEY" => getenv("PORTAL_TEST_BOX"),
  "PORTAL_STATE_DIR" => getenv("PORTAL_TEST_STATE"),
  "PORTAL_CONTRACTS_DIR" => getenv("PORTAL_TEST_CONTRACTS"),
  "PORTAL_DB_HOST" => getenv("PORTAL_TEST_DB_HOST"),
  "PORTAL_DB_NAME" => getenv("PORTAL_TEST_DB_NAME"),
  "PORTAL_DB_USER" => getenv("PORTAL_TEST_DB_USER"),
  "PORTAL_DB_PASSWORD" => getenv("PORTAL_TEST_DB_PASSWORD"),
  "PORTAL_DB_PORT" => getenv("PORTAL_TEST_DB_PORT"),
];
file_put_contents(getenv("PORTAL_TEST_SECRETS"), "<?php\nreturn " . var_export($secrets, true) . ";\n");
'
php -r '
$dsn = sprintf("mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4", getenv("PORTAL_TEST_DB_HOST"), getenv("PORTAL_TEST_DB_PORT"), getenv("PORTAL_TEST_DB_NAME"));
$pdo = new PDO($dsn, getenv("PORTAL_TEST_DB_USER"), getenv("PORTAL_TEST_DB_PASSWORD"), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$sql = file_get_contents($argv[1]);
$pdo->exec($sql);
$pdo->exec("SET FOREIGN_KEY_CHECKS=0");
$pdo->exec("DROP TABLE IF EXISTS portal_contracts");
$pdo->exec("SET FOREIGN_KEY_CHECKS=1");
$pdo->exec(file_get_contents($argv[2]));
$pdo->exec("SET FOREIGN_KEY_CHECKS=0");
$pdo->exec("TRUNCATE TABLE portal_contracts");
$pdo->exec("TRUNCATE TABLE portal_accounts");
$pdo->exec("SET FOREIGN_KEY_CHECKS=1");
$statement = $pdo->prepare("INSERT INTO portal_accounts (company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status) VALUES (?, ?, ?, ?, ?, ?)");
$statement->execute(["Client Co", "Client Person", "client@example.com", "client@example.com", "cus_client", "active"]);
' "$root/api/schema/accounts.sql" "$root/api/schema/contracts.sql"

port=18180
while [ "$port" -lt 18380 ]; do
  if ! (echo >/dev/tcp/127.0.0.1/"$port") >/dev/null 2>&1; then
    break
  fi
  port=$((port + 1))
done

base="http://127.0.0.1:$port"
php \
  -d auto_prepend_file="$prepend" \
  -d display_errors=0 \
  -d log_errors=1 \
  -d opcache.enable_cli=0 \
  -S "127.0.0.1:$port" \
  -t "$tmp/docroot" \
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
  echo "The portal test server did not block outbound HTTP." >&2
  cat "$tmp/server.log" >&2 || true
  exit 1
fi
: > "$outbound"
: > "$fixture"

call() {
  local method="$1"
  local data_file="$2"
  local query="$3"
  local header_file="${4:-}"
  code="$(php -d display_errors=0 "$client" "$method" "$data_file" "$base/portal.php?${query}" "$tmp/body" "$tmp/headers" "${header_file:-}" 2>>"$tmp/client.err" || true)"
}

expect() {
  local label="$1"
  local want_code="$2"
  local want_body="${3:-}"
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

printf '%s\n' '{"email":"not-an-email"}' > "$tmp/bad-email.json"
printf '%s\n' '{"email":"nobody@example.com","company_url":""}' > "$tmp/nobody.json"
printf '%s\n' '{"email":"client@example.com","company_url":"https://spam.example"}' > "$tmp/honeypot.json"
printf '%s\n' '{"email":"client@example.com","company_url":""}' > "$tmp/client.json"
printf '%s\n' '{"email":"admin@example.com","company_url":""}' > "$tmp/admin.json"
printf '%s\n' '{"email":"down@example.com","company_url":""}' > "$tmp/down.json"
printf '%s\n' '{"token":"not-a-token"}' > "$tmp/bad-token.json"
printf '%s\n' '{}' > "$tmp/empty.json"
printf '%s\n' 'Origin: https://evil.example' > "$tmp/evil.headers"
printf '%s\n' 'Sec-Fetch-Site: cross-site' > "$tmp/cross.headers"
cat > "$tmp/invoice.json" <<'EOF'
{"account_id":1,"memo":"Homepage","days_until_due":14,"idempotency_key":"11111111-1111-4111-8111-111111111111","lines":[{"description":"Homepage refresh","quantity":1,"amount":"1500.00"}]}
EOF
cat > "$tmp/invoice-email.json" <<'EOF'
{"name":"New Client","email":"newclient@example.com","memo":"Homepage","days_until_due":14,"idempotency_key":"11111111-1111-4111-8111-111111111111","lines":[{"description":"Homepage refresh","quantity":1,"amount":"1500.00"}]}
EOF
cat > "$tmp/account.json" <<'EOF'
{"company_name":"New Co","contact_name":"New Contact","contact_email":"newcontact@example.com","invoice_email":"billing@newco.example"}
EOF
cat > "$tmp/account-taken.json" <<'EOF'
{"company_name":"Taken Co","contact_name":"Taken Contact","contact_email":"taken-contact@example.com","invoice_email":"taken@example.com"}
EOF
printf '%s\n' '{"id":1}' > "$tmp/account-id.json"

call GET - 'action=session'
expect 'signed-out session is not an error' 200 '"authenticated":false'
if grep -i -q 'access-control-allow-origin' "$tmp/headers"; then
  fail 'portal response has no cross-origin header'
else
  pass 'portal response has no cross-origin header'
fi
if grep -i -q 'no-store' "$tmp/headers"; then
  pass 'portal response is not stored'
else
  fail 'portal response is not stored'
fi

call POST "$tmp/bad-email.json" 'action=request-link'
expect 'bad email is rejected' 400 'Invalid email address'
if [ -s "$fixture" ]; then
  fail 'bad email makes no upstream call'
else
  pass 'bad email makes no upstream call'
fi

: > "$fixture"
call POST "$tmp/client.json" 'action=request-link' "$tmp/evil.headers"
expect 'cross-origin sign-in is rejected' 403 'Forbidden'
if grep -q 'api.resend.com' "$fixture"; then
  fail 'cross-origin sign-in sends no mail'
else
  pass 'cross-origin sign-in sends no mail'
fi

: > "$fixture"
call POST "$tmp/client.json" 'action=request-link' "$tmp/cross.headers"
expect 'cross-site sign-in is rejected' 403 'Forbidden'

: > "$fixture"
call POST "$tmp/honeypot.json" 'action=request-link'
expect 'honeypot is acknowledged' 200 '"ok":true'
if [ -s "$fixture" ]; then
  fail 'honeypot makes no upstream call'
else
  pass 'honeypot makes no upstream call'
fi

: > "$fixture"
call POST "$tmp/nobody.json" 'action=request-link'
expect 'unknown address gets the same acknowledgement' 200 '"ok":true'
if ! grep -q 'api.resend.com' "$fixture" && ! grep -q 'api.stripe.com' "$fixture"; then
  pass 'unknown address is checked and not emailed'
else
  fail 'unknown address is checked and not emailed'
  cat "$fixture" >&2 || true
fi

: > "$fixture"
call POST "$tmp/client.json" 'action=request-link'
expect 'known client is acknowledged' 200 '"ok":true'
token="$(php -r '
$log = file_get_contents($argv[1]);
if (!preg_match("@https://portal\\.example/portal#t=([A-Za-z0-9_.~%-]+)@", $log, $matches)) {
  exit(1);
}
echo rawurldecode($matches[1]);
' "$fixture" || true)"
if [ -n "$token" ]; then
  pass 'sign-in link uses the portal origin and a fragment'
else
  fail 'sign-in link uses the portal origin and a fragment'
  cat "$fixture" >&2 || true
fi

printf '%s\n' "{\"token\":\"${token}\"}" > "$tmp/redeem.json"
call POST "$tmp/redeem.json" 'action=redeem'
expect 'sign-in link opens a session' 200 '"role":"client"'
cookie="$(php -r '
$headers = file_get_contents($argv[1]);
if (!preg_match("/__Host-portal=([^;]+)/", $headers, $matches)) exit(1);
echo $matches[1];
' "$tmp/headers" || true)"
if [ -n "$cookie" ] && php -r '
$headers = file_get_contents($argv[1]);
if (!preg_match("/^Set-Cookie: __Host-portal=([^;]*)(.*)$/mi", $headers, $matches)) exit(1);
$attrs = strtolower($matches[2]);
$ok = str_contains($attrs, "secure")
  && str_contains($attrs, "httponly")
  && str_contains($attrs, "samesite=lax")
  && str_contains($attrs, "path=/")
  && !str_contains($attrs, "domain=");
exit($ok ? 0 : 1);
' "$tmp/headers"; then
  pass 'session cookie is host-only, secure, and hidden from script'
else
  fail 'session cookie is host-only, secure, and hidden from script'
  cat "$tmp/headers" >&2 || true
fi

call POST "$tmp/redeem.json" 'action=redeem'
expect 'spent sign-in link is rejected' 400 'no longer valid'

printf '%s\n' "Cookie: __Host-portal=${cookie}" > "$tmp/client.headers"
call GET - 'action=session' "$tmp/client.headers"
expect 'client session reads the sealed cookie' 200 '"role":"client"'

call GET - 'action=invoices' "$tmp/client.headers"
expect 'client invoice list comes from stripe' 200 'Homepage refresh'
if grep -q 'INV-0001' "$tmp/body" && grep -q 'invoice.stripe.com' "$tmp/body" && ! grep -q 'cus_client' "$tmp/body"; then
  pass 'client invoice list hides the customer id'
else
  fail 'client invoice list hides the customer id'
  cat "$tmp/body" >&2 || true
fi

call GET - 'action=contract&invoice=in_123' "$tmp/client.headers"
expect 'client can read their contract' 200 '%PDF-1.4'
if grep -i -q 'application/pdf' "$tmp/headers" && grep -i -q 'no-store' "$tmp/headers"; then
  pass 'contract is a private pdf'
else
  fail 'contract is a private pdf'
fi

call GET - 'action=contract&invoice=in_other' "$tmp/client.headers"
expect 'client cannot read another contract' 404 'Not found'
if grep -q '%PDF' "$tmp/body"; then
  fail 'denied contract does not return a pdf'
else
  pass 'denied contract does not return a pdf'
fi

call GET - 'action=contract&invoice=in_123/../../contact-secrets' "$tmp/client.headers"
expect 'contract invoice id cannot be a path' 400 'Not found'

: > "$fixture"
call GET - 'action=accounts' "$tmp/client.headers"
expect 'client cannot list accounts' 403 'Forbidden'

: > "$fixture"
call POST "$tmp/invoice.json" 'action=invoice' "$tmp/client.headers"
expect 'client cannot create an invoice' 403 'Forbidden'
if [ -s "$fixture" ]; then
  fail 'forbidden create makes no upstream call'
else
  pass 'forbidden create makes no upstream call'
fi

: > "$fixture"
call GET - 'action=usage' "$tmp/client.headers"
expect 'client cannot read the email quota' 403 'Forbidden'
if [ -s "$fixture" ]; then
  fail 'client quota check makes no upstream call'
else
  pass 'client quota check makes no upstream call'
fi

if [ "${cookie:0:1}" = "A" ]; then
  flipped="B${cookie:1}"
else
  flipped="A${cookie:1}"
fi
printf '%s\n' "Cookie: __Host-portal=${flipped}" > "$tmp/tamper.headers"
call GET - 'action=session' "$tmp/tamper.headers"
expect 'tampered cookie is signed out' 200 '"authenticated":false'
call GET - 'action=invoices' "$tmp/tamper.headers"
expect 'tampered cookie cannot list invoices' 401 'Sign in required'

: > "$fixture"
call POST "$tmp/admin.json" 'action=request-link'
expect 'admin sign-in is acknowledged' 200 '"ok":true'
admin_token="$(php -r '
$log = file_get_contents($argv[1]);
if (!preg_match("@https://portal\\.example/portal#t=([A-Za-z0-9_.~%-]+)@", $log, $matches)) exit(1);
echo rawurldecode($matches[1]);
' "$fixture" || true)"
printf '%s\n' "{\"token\":\"${admin_token}\"}" > "$tmp/admin-redeem.json"
call POST "$tmp/admin-redeem.json" 'action=redeem'
expect 'admin link opens an admin session' 200 '"role":"admin"'
admin_cookie="$(php -r '
$headers = file_get_contents($argv[1]);
if (!preg_match("/__Host-portal=([^;]+)/", $headers, $matches)) exit(1);
echo $matches[1];
' "$tmp/headers" || true)"
printf '%s\n' "Cookie: __Host-portal=${admin_cookie}" > "$tmp/admin.headers"

: > "$fixture"
call GET - 'action=usage' "$tmp/admin.headers"
expect 'admin can read the email quota' 200 '"remaining":90'
if grep -q 'GET https://api.resend.com/usage' "$fixture" && ! grep -q 'contacts' "$tmp/body" && ! grep -q 'domains' "$tmp/body"; then
  pass 'admin quota omits the rest of the Resend account'
else
  fail 'admin quota omits the rest of the Resend account'
  cat "$tmp/body" >&2 || true
fi

call GET - 'action=account&id=1' "$tmp/client.headers"
expect 'client cannot read an account page' 403 'Forbidden'

call GET - 'action=account&id=1' "$tmp/admin.headers"
expect 'admin can open an account page' 200 'Client Co'
if grep -q 'INV-0001' "$tmp/body" && grep -q 'Homepage refresh' "$tmp/body" && grep -q '"contracts":' "$tmp/body" && grep -q '"memo":"Homepage"' "$tmp/body" && grep -q '"days_until_due":14' "$tmp/body" && grep -q '"unit_amount":150000' "$tmp/body" && ! grep -q 'cus_client' "$tmp/body"; then
  pass 'account page lists that company invoices and hides the Stripe customer id'
else
  fail 'account page lists that company invoices and hides the Stripe customer id'
  cat "$tmp/body" >&2 || true
fi
if php -r '
$body = json_decode(file_get_contents($argv[1]), true);
$lines = $body["invoices"][0]["lines"] ?? null;
if (!is_array($lines) || count($lines) < 4) exit(1);
$byName = [];
foreach ($lines as $line) {
    if (!is_array($line) || !isset($line["description"])) exit(1);
    $byName[$line["description"]] = $line;
}
$even = $byName["Even split"] ?? null;
$odd = $byName["Odd split"] ?? null;
$priced = $byName["Priced split"] ?? null;
if (!is_array($even) || ($even["quantity"] ?? null) !== 2 || ($even["unit_amount"] ?? null) !== 3000) exit(1);
if (!is_array($odd) || ($odd["quantity"] ?? null) !== 3 || ($odd["amount"] ?? null) !== 10000 || array_key_exists("unit_amount", $odd)) exit(1);
if (!is_array($priced) || ($priced["quantity"] ?? null) !== 3 || ($priced["unit_amount"] ?? null) !== 3333) exit(1);
exit(0);
' "$tmp/body"; then
  pass 'copy keeps quantity and unit amount without turning a line total into the unit price'
else
  fail 'copy keeps quantity and unit amount without turning a line total into the unit price'
  cat "$tmp/body" >&2 || true
fi

call GET - 'action=invoice-lines&account=1' "$tmp/admin.headers"
expect 'invoice lines are empty without an active contract' 200 '"lines":[]'
call GET - 'action=invoice-lines&account=1' "$tmp/client.headers"
expect 'client cannot read contract invoice lines' 403 'Forbidden'
call GET - 'action=invoice-lines&account=1'
expect 'signed-out invoice lines require sign-in' 401 'Sign in required'

call GET - 'action=templates' "$tmp/admin.headers"
expect 'admin can list contract templates' 200 'Website redesign agreement'
if grep -q 'Tennessee' "$tmp/body" && grep -q '"refresh_cents":50000' "$tmp/body"; then
  pass 'website redesign template keeps Tennessee and the default rates'
else
  fail 'website redesign template keeps Tennessee and the default rates'
  cat "$tmp/body" >&2 || true
fi

call GET - 'action=templates' "$tmp/client.headers"
expect 'client cannot list contract templates' 403 'Forbidden'

cat > "$tmp/contract.json" <<'EOF'
{"account_id":1,"template_id":"website-redesign","company_name":"Client Co","contact_name":"Client Person","contact_email":"client@example.com","provider_name":"Justin Faulkner","provider_email":"admin@example.com","effective_date":"2026-06-01","end_date":"2027-06-01","hosting":"provider","domain":"managed","project_payment":"upfront","refresh":"500.00","hosting_rate":"20.00","domain_rate":"5.00","hourly":"30.00"}
EOF
call POST "$tmp/contract.json" 'action=contract' "$tmp/client.headers"
expect 'client cannot create a contract' 403 'Forbidden'

call POST "$tmp/contract.json" 'action=contract' "$tmp/admin.headers"
expect 'admin can create a draft contract' 200 '"status":"draft"'
contract_id="$(php -r '
$body = json_decode(file_get_contents($argv[1]), true);
$id = is_array($body) ? ($body["contract"]["id"] ?? null) : null;
if (!is_int($id) && !(is_string($id) && preg_match("/^[1-9][0-9]*$/", $id))) exit(1);
echo $id;
' "$tmp/body" || true)"
if [ -n "$contract_id" ] && grep -q 'Tennessee' "$tmp/body" && grep -q 'Client Co' "$tmp/body"; then
  pass 'draft contract snapshots the customer and Tennessee'
else
  fail 'draft contract snapshots the customer and Tennessee'
  cat "$tmp/body" >&2 || true
fi

call GET - 'action=contracts' "$tmp/client.headers"
expect 'client contract list hides drafts' 200 '"contracts":[]'

if [ -n "$contract_id" ]; then
  call GET - "action=contract&id=${contract_id}" "$tmp/client.headers"
  expect 'client cannot read a draft contract' 404 'Not found'

  php -r '
  $payload = json_decode(file_get_contents($argv[1]), true);
  $payload["id"] = (int) $argv[2];
  $payload["hourly"] = "35.00";
  file_put_contents($argv[3], json_encode($payload));
  ' "$tmp/contract.json" "$contract_id" "$tmp/contract-edit.json"
  call POST "$tmp/contract-edit.json" 'action=contract-update' "$tmp/admin.headers"
  expect 'admin can edit a draft contract' 200 '"hourly_cents":3500'

  printf '%s\n' "{\"id\":${contract_id}}" > "$tmp/contract-id.json"
  call POST "$tmp/contract-id.json" 'action=contract-on' "$tmp/admin.headers"
  expect 'admin can mark a draft contract ready' 200 '"display_status":"ready"'

  call POST "$tmp/contract-edit.json" 'action=contract-update' "$tmp/admin.headers"
  expect 'ready contract cannot be modified' 409 'cannot be modified'

  call GET - 'action=contracts' "$tmp/client.headers"
  expect 'client can list a ready contract' 200 'Website redesign agreement'
  if grep -q '"display_status":"ready"' "$tmp/body" && ! grep -q '"status":"draft"' "$tmp/body"; then
    pass 'client contract list shows ready contracts and hides drafts'
  else
    fail 'client contract list shows ready contracts and hides drafts'
    cat "$tmp/body" >&2 || true
  fi

  call GET - "action=contract&id=${contract_id}" "$tmp/client.headers"
  expect 'client can read their ready contract' 200 'Tennessee'

  call POST "$tmp/contract-id.json" 'action=contract-on' "$tmp/client.headers"
  expect 'client cannot mark a contract ready' 403 'Forbidden'

  printf '%s\n' "{\"id\":${contract_id},\"name\":\"Client Person\",\"accepted\":true}" > "$tmp/contract-accept.json"
  call POST "$tmp/contract-accept.json" 'action=contract-accept' "$tmp/admin.headers"
  expect 'admin cannot accept a contract' 403 'Forbidden'

  printf '%s\n' "{\"id\":${contract_id},\"name\":\"Client Person\",\"accepted\":false}" > "$tmp/contract-accept-unchecked.json"
  call POST "$tmp/contract-accept-unchecked.json" 'action=contract-accept' "$tmp/client.headers"
  expect 'acceptance requires the checkbox' 400 'Check the box to accept this contract.'

  printf '%s\n' "{\"id\":${contract_id},\"name\":\"\",\"accepted\":true}" > "$tmp/contract-accept-noname.json"
  call POST "$tmp/contract-accept-noname.json" 'action=contract-accept' "$tmp/client.headers"
  expect 'acceptance requires a typed name' 400 'Type your name to accept this contract.'

  call GET - 'action=invoice-lines&account=1' "$tmp/admin.headers"
  expect 'ready contract does not supply invoice lines' 200 '"lines":[]'

  : > "$fixture"
  call POST "$tmp/contract-accept.json" 'action=contract-accept' "$tmp/client.headers"
  expect 'client can accept a ready contract' 200 '"display_status":"active"'
  if grep -q '"accepted_name":"Client Person"' "$tmp/body" && grep -q '"accepted_account_id":1' "$tmp/body" && grep -q '"accepted_at":"' "$tmp/body"; then
    pass 'acceptance stores the typed name, time, and accepting account'
  else
    fail 'acceptance stores the typed name, time, and accepting account'
    cat "$tmp/body" >&2 || true
  fi
  if grep -q 'collection_method=send_invoice' "$fixture" && grep -q 'days_until_due=14' "$fixture" && grep -q 'unit_amount=50000' "$fixture" && grep -q 'unit_amount=2000' "$fixture" && grep -q 'unit_amount=500' "$fixture" && grep -q '/v1/invoices/in_new/send' "$fixture" && ! grep -q 'unit_amount=3500' "$fixture" && ! grep -q 'api.resend.com' "$fixture"; then
    pass 'upfront acceptance sends the project fee and first month of hosting and domain management'
  else
    fail 'upfront acceptance sends the project fee and first month of hosting and domain management'
    cat "$fixture" >&2 || true
  fi

  call POST "$tmp/contract-edit.json" 'action=contract-update' "$tmp/admin.headers"
  expect 'active contract cannot be modified' 409 'cannot be modified'

  : > "$fixture"
  call POST "$tmp/contract-accept.json" 'action=contract-accept' "$tmp/client.headers"
  expect 'an accepted contract cannot be accepted again' 409 'Only a ready contract can be accepted.'
  if grep -q 'POST https://api.stripe.com/v1/invoices' "$fixture"; then
    fail 'a second accept does not create another invoice'
    cat "$fixture" >&2 || true
  else
    pass 'a second accept does not create another invoice'
  fi

  call GET - 'action=contracts' "$tmp/client.headers"
  expect 'client can list an active contract' 200 'Website redesign agreement'
  if grep -q '"display_status":"active"' "$tmp/body" && ! grep -q '"status":"paid"' "$tmp/body"; then
    pass 'client contract list has no paid or unpaid status'
  else
    fail 'client contract list has no paid or unpaid status'
    cat "$tmp/body" >&2 || true
  fi

  call GET - "action=contract&id=${contract_id}" "$tmp/client.headers"
  expect 'client can read their active contract' 200 'Tennessee'

  call GET - 'action=contracts&account=1' "$tmp/admin.headers"
  expect 'admin can list contracts for a customer' 200 'Website redesign agreement'

  call GET - 'action=invoice-lines&account=1' "$tmp/admin.headers"
  expect 'admin can read contract invoice lines' 200 'Website refresh'
  if grep -q 'Hosting' "$tmp/body" && grep -q 'Domain management' "$tmp/body" && grep -q 'Additional work' "$tmp/body" && grep -q '"amount":"35.00"' "$tmp/body" && ! grep -qi 'renewal' "$tmp/body"; then
    pass 'active contract invoice lines include hosting, domain management, and the hourly rate'
  else
    fail 'active contract invoice lines include hosting, domain management, and the hourly rate'
    cat "$tmp/body" >&2 || true
  fi
  call GET - 'action=invoice-lines&account=1' "$tmp/client.headers"
  expect 'client still cannot read contract invoice lines' 403 'Forbidden'

  cat > "$tmp/contract-ended.json" <<'EOF'
{"account_id":1,"template_id":"website-redesign","effective_date":"2025-01-01","end_date":"2026-01-01","hosting":"self","domain":"self","project_payment":"on_delivery","refresh":"500.00","hosting_rate":"20.00","domain_rate":"5.00","hourly":"30.00"}
EOF
  call POST "$tmp/contract-ended.json" 'action=contract' "$tmp/admin.headers"
  expect 'admin can draft a second contract for the same customer' 200 '"status":"draft"'
  ended_id="$(php -r '
  $body = json_decode(file_get_contents($argv[1]), true);
  $id = is_array($body) ? ($body["contract"]["id"] ?? null) : null;
  if (!is_int($id) && !(is_string($id) && preg_match("/^[1-9][0-9]*$/", $id))) exit(1);
  echo $id;
  ' "$tmp/body" || true)"
  if [ -n "$ended_id" ]; then
    printf '%s\n' "{\"id\":${ended_id}}" > "$tmp/ended-id.json"
    call POST "$tmp/ended-id.json" 'action=contract-on' "$tmp/admin.headers"
    expect 'a contract whose end date has arrived cannot be marked ready' 400 'end date has arrived'
  fi

  call POST "$tmp/contract-id.json" 'action=contract-off' "$tmp/admin.headers"
  expect 'admin can terminate an active contract' 200 '"status":"terminated"'
  call GET - 'action=invoice-lines&account=1' "$tmp/admin.headers"
  expect 'terminated contract no longer supplies invoice lines' 200 '"lines":[]'

  cat > "$tmp/contract-split.json" <<'EOF'
{"account_id":1,"template_id":"website-redesign","effective_date":"2026-07-01","end_date":"2027-07-01","hosting":"provider","domain":"managed","project_payment":"split","refresh":"500.01","hosting_rate":"20.00","domain_rate":"5.00","hourly":"30.00"}
EOF
  call POST "$tmp/contract-split.json" 'action=contract' "$tmp/admin.headers"
  expect 'admin can draft a split-payment contract' 200 '"status":"draft"'
  split_id="$(php -r '
  $body = json_decode(file_get_contents($argv[1]), true);
  $id = is_array($body) ? ($body["contract"]["id"] ?? null) : null;
  if (!is_int($id) && !(is_string($id) && preg_match("/^[1-9][0-9]*$/", $id))) exit(1);
  echo $id;
  ' "$tmp/body" || true)"
  if [ -n "$split_id" ]; then
    printf '%s\n' "{\"id\":${split_id}}" > "$tmp/split-id.json"
    call POST "$tmp/split-id.json" 'action=contract-on' "$tmp/admin.headers"
    expect 'admin can mark a split-payment contract ready' 200 '"display_status":"ready"'
    printf '%s\n' "{\"id\":${split_id},\"name\":\"Client Person\",\"accepted\":true}" > "$tmp/split-accept.json"
    : > "$fixture"
    call POST "$tmp/split-accept.json" 'action=contract-accept' "$tmp/client.headers"
    expect 'client can accept a split-payment contract' 200 '"display_status":"active"'
    if grep -q 'unit_amount=25001' "$fixture" && grep -q 'collection_method=send_invoice' "$fixture" && grep -q '/v1/invoices/in_new/send' "$fixture" && ! grep -q 'unit_amount=2000' "$fixture" && ! grep -q 'unit_amount=500[^0-9]' "$fixture" && ! grep -q 'unit_amount=3000' "$fixture"; then
      pass 'split acceptance invoices half the project fee and no recurring costs'
    else
      fail 'split acceptance invoices half the project fee and no recurring costs'
      cat "$fixture" >&2 || true
    fi
    call POST "$tmp/split-id.json" 'action=contract-off' "$tmp/admin.headers"
    expect 'admin can terminate the split-payment contract' 200 '"status":"terminated"'
  fi

  cat > "$tmp/contract-delivery.json" <<'EOF'
{"account_id":1,"template_id":"website-redesign","effective_date":"2026-08-01","end_date":"2027-08-01","hosting":"provider","domain":"managed","project_payment":"on_delivery","refresh":"500.00","hosting_rate":"20.00","domain_rate":"5.00","hourly":"30.00"}
EOF
  call POST "$tmp/contract-delivery.json" 'action=contract' "$tmp/admin.headers"
  expect 'admin can draft an on-delivery contract' 200 '"status":"draft"'
  delivery_id="$(php -r '
  $body = json_decode(file_get_contents($argv[1]), true);
  $id = is_array($body) ? ($body["contract"]["id"] ?? null) : null;
  if (!is_int($id) && !(is_string($id) && preg_match("/^[1-9][0-9]*$/", $id))) exit(1);
  echo $id;
  ' "$tmp/body" || true)"
  if [ -n "$delivery_id" ]; then
    printf '%s\n' "{\"id\":${delivery_id}}" > "$tmp/delivery-id.json"
    call POST "$tmp/delivery-id.json" 'action=contract-on' "$tmp/admin.headers"
    expect 'admin can mark an on-delivery contract ready' 200 '"display_status":"ready"'
    printf '%s\n' "{\"id\":${delivery_id},\"name\":\"Client Person\",\"accepted\":true}" > "$tmp/delivery-accept.json"
    : > "$fixture"
    call POST "$tmp/delivery-accept.json" 'action=contract-accept' "$tmp/client.headers"
    expect 'client can accept an on-delivery contract' 200 '"display_status":"active"'
    if grep -q 'POST https://api.stripe.com/v1/invoices' "$fixture"; then
      fail 'on-delivery acceptance does not create an invoice'
      cat "$fixture" >&2 || true
    else
      pass 'on-delivery acceptance does not create an invoice'
    fi
    call POST "$tmp/delivery-id.json" 'action=contract-off' "$tmp/admin.headers"
    expect 'admin can terminate the on-delivery contract' 200 '"status":"terminated"'
  fi

  cat > "$tmp/contract-fail.json" <<'EOF'
{"account_id":1,"template_id":"website-redesign","effective_date":"2026-09-01","end_date":"2027-09-01","hosting":"self","domain":"self","project_payment":"upfront","refresh":"500.00","hosting_rate":"20.00","domain_rate":"5.00","hourly":"30.00"}
EOF
  call POST "$tmp/contract-fail.json" 'action=contract' "$tmp/admin.headers"
  expect 'admin can draft a contract for a failed acceptance invoice' 200 '"status":"draft"'
  fail_id="$(php -r '
  $body = json_decode(file_get_contents($argv[1]), true);
  $id = is_array($body) ? ($body["contract"]["id"] ?? null) : null;
  if (!is_int($id) && !(is_string($id) && preg_match("/^[1-9][0-9]*$/", $id))) exit(1);
  echo $id;
  ' "$tmp/body" || true)"
  if [ -n "$fail_id" ]; then
    printf '%s\n' "{\"id\":${fail_id}}" > "$tmp/fail-id.json"
    call POST "$tmp/fail-id.json" 'action=contract-on' "$tmp/admin.headers"
    expect 'admin can mark the failed-invoice contract ready' 200 '"display_status":"ready"'
    printf '%s\n' "{\"id\":${fail_id},\"name\":\"Client Person\",\"accepted\":true}" > "$tmp/fail-accept.json"
    touch "$tmp/state/ci-invoice-fail"
    call POST "$tmp/fail-accept.json" 'action=contract-accept' "$tmp/client.headers"
    expect 'acceptance stays active when Stripe cannot send the invoice' 200 '"display_status":"active"'
    if grep -q 'The first invoice still needs to be sent' "$tmp/body"; then
      pass 'failed acceptance invoice tells the admin it still needs to be sent'
    else
      fail 'failed acceptance invoice tells the admin it still needs to be sent'
      cat "$tmp/body" >&2 || true
    fi
    rm -f "$tmp/state/ci-invoice-fail"
    call GET - "action=contract&id=${fail_id}" "$tmp/admin.headers"
    expect 'failed invoice does not roll acceptance back' 200 '"status":"active"'
    : > "$fixture"
    call POST "$tmp/fail-accept.json" 'action=contract-accept' "$tmp/client.headers"
    expect 'retry after a failed invoice does not accept again' 409 'Only a ready contract can be accepted.'
    if grep -q 'POST https://api.stripe.com/v1/invoices' "$fixture"; then
      fail 'retry after a failed invoice does not create a second invoice'
      cat "$fixture" >&2 || true
    else
      pass 'retry after a failed invoice does not create a second invoice'
    fi
    call POST "$tmp/fail-id.json" 'action=contract-off' "$tmp/admin.headers"
    expect 'admin can terminate the failed-invoice contract' 200 '"status":"terminated"'
  fi
fi

call GET - 'action=accounts' "$tmp/admin.headers"
expect 'admin account list defaults to active' 200 'Client Co'
if grep -q '"status":"active"' "$tmp/body" && ! grep -q 'cus_client' "$tmp/body"; then
  pass 'admin account list hides the Stripe customer id'
else
  fail 'admin account list hides the Stripe customer id'
  cat "$tmp/body" >&2 || true
fi
if grep -q '"balance":"unpaid"' "$tmp/body"; then
  pass 'admin account list shows an unpaid balance'
else
  fail 'admin account list shows an unpaid balance'
  cat "$tmp/body" >&2 || true
fi
if grep -q 'starting_after=in_p09i099' "$fixture"; then
  pass 'admin unpaid balances page past the first 1,000 open invoices'
else
  fail 'admin unpaid balances page past the first 1,000 open invoices'
  cat "$fixture" >&2 || true
fi

: > "$fixture"
call POST "$tmp/account-taken.json" 'action=account' "$tmp/admin.headers"
expect 'account create fails when the Stripe email exists' 409 'already exists in Stripe'

: > "$fixture"
call POST "$tmp/account.json" 'action=account' "$tmp/admin.headers"
expect 'admin can create an account' 200 'New Co'
if grep -q 'POST https://api.stripe.com/v1/customers' "$fixture" && grep -q 'billing%40newco.example' "$fixture"; then
  pass 'account create makes the Stripe customer'
else
  fail 'account create makes the Stripe customer'
  cat "$fixture" >&2 || true
fi

new_id="$(php -r '
$body = json_decode(file_get_contents($argv[1]), true);
$id = is_array($body) ? ($body["account"]["id"] ?? null) : null;
if (!is_int($id) && !(is_string($id) && preg_match("/^[1-9][0-9]*$/", $id))) exit(1);
echo $id;
' "$tmp/body" || true)"

call GET - 'action=accounts&status=all' "$tmp/admin.headers"
expect 'admin can list every account' 200 'New Co'

cat > "$tmp/account-overlap-contact.json" <<'EOF'
{"company_name":"Overlap Contact Co","contact_name":"Overlap Contact","contact_email":"billing@newco.example","invoice_email":"overlap-contact@example.com"}
EOF
cat > "$tmp/account-overlap-invoice.json" <<'EOF'
{"company_name":"Overlap Invoice Co","contact_name":"Overlap Invoice","contact_email":"overlap-invoice@example.com","invoice_email":"newcontact@example.com"}
EOF
: > "$fixture"
call POST "$tmp/account-overlap-contact.json" 'action=account' "$tmp/admin.headers"
expect 'create rejects a contact email that matches another invoice email' 409 'That email is already used by another account.'
if grep -q 'POST https://api.stripe.com/v1/customers' "$fixture"; then
  fail 'overlapping contact email does not create a Stripe customer'
else
  pass 'overlapping contact email does not create a Stripe customer'
fi

: > "$fixture"
call POST "$tmp/account-overlap-invoice.json" 'action=account' "$tmp/admin.headers"
expect 'create rejects an invoice email that matches another contact email' 409 'That email is already used by another account.'
if grep -q 'POST https://api.stripe.com/v1/customers' "$fixture"; then
  fail 'overlapping invoice email does not create a Stripe customer'
else
  pass 'overlapping invoice email does not create a Stripe customer'
fi

if [ -z "$new_id" ]; then
  fail 'created account id is available for email checks'
else
  pass 'created account id is available for email checks'
fi

if [ -n "$new_id" ]; then
  php -r '
  $payload = [
    "id" => (int) $argv[1],
    "company_name" => "New Co",
    "contact_name" => "New Contact",
    "contact_email" => "billing@newco.example",
    "invoice_email" => "billing@newco.example",
  ];
  file_put_contents($argv[2], json_encode($payload));
  ' "$new_id" "$tmp/account-same-email.json"
  call POST "$tmp/account-same-email.json" 'action=account-update' "$tmp/admin.headers"
  expect 'edit allows one account to use the same address for both emails' 200 'billing@newco.example'

  php -r '
  $payload = [
    "id" => (int) $argv[1],
    "company_name" => "New Co",
    "contact_name" => "New Contact",
    "contact_email" => "client@example.com",
    "invoice_email" => "billing@newco.example",
  ];
  file_put_contents($argv[2], json_encode($payload));
  ' "$new_id" "$tmp/account-overlap-edit.json"
  : > "$fixture"
  call POST "$tmp/account-overlap-edit.json" 'action=account-update' "$tmp/admin.headers"
  expect 'edit rejects an email that matches another account' 409 'That email is already used by another account.'
  if grep -q 'POST https://api.stripe.com/v1/customers/' "$fixture"; then
    fail 'overlapping edit does not update Stripe'
  else
    pass 'overlapping edit does not update Stripe'
  fi
fi

: > "$fixture"
call POST "$tmp/invoice-email.json" 'action=invoice' "$tmp/admin.headers"
expect 'invoice create rejects a bare email' 400 'Choose an active account.'
if grep -q 'POST https://api.stripe.com/v1/customers' "$fixture"; then
  fail 'invoice create does not create a Stripe customer'
else
  pass 'invoice create does not create a Stripe customer'
fi

: > "$fixture"
call POST "$tmp/invoice.json" 'action=invoice' "$tmp/admin.headers"
expect 'admin can send an invoice' 200 'INV-0002'
if grep -q 'unit_amount=150000' "$fixture" && grep -q '/v1/invoices/in_new/send' "$fixture" && grep -q 'customer=cus_client' "$fixture" && ! grep -q 'POST https://api.stripe.com/v1/customers' "$fixture"; then
  pass 'admin invoice is created, itemized, and sent'
else
  fail 'admin invoice is created, itemized, and sent'
  cat "$fixture" >&2 || true
fi

call POST "$tmp/account-id.json" 'action=account-off' "$tmp/admin.headers"
expect 'admin can inactivate an account' 200 '"status":"inactive"'

call GET - 'action=accounts' "$tmp/admin.headers"
expect 'default account list hides inactive accounts' 200 'New Co'
if grep -q 'Client Co' "$tmp/body"; then
  fail 'default account list hides inactive accounts'
else
  pass 'default account list hides inactive accounts'
fi

call GET - 'action=accounts&status=inactive' "$tmp/admin.headers"
expect 'inactive filter shows the inactivated account' 200 'Client Co'

call GET - 'action=account&id=1' "$tmp/admin.headers"
expect 'admin can still open an inactive account page' 200 '"status":"inactive"'
if [ -n "${contract_id:-}" ]; then
  call GET - 'action=contracts&account=1' "$tmp/admin.headers"
  expect 'admin can still list contracts after inactivation' 200 'Website redesign agreement'
  call GET - "action=contract&id=${contract_id}" "$tmp/admin.headers"
  expect 'admin can still read a contract after inactivation' 200 'Tennessee'
fi

: > "$fixture"
call POST "$tmp/client.json" 'action=request-link'
expect 'inactive account gets the same acknowledgement' 200 '"ok":true'
if grep -q 'api.resend.com' "$fixture"; then
  fail 'inactive account is not emailed'
else
  pass 'inactive account is not emailed'
fi

call GET - 'action=session' "$tmp/client.headers"
expect 'inactive account cookie is signed out' 200 '"authenticated":false'
call GET - 'action=contracts' "$tmp/client.headers"
expect 'inactive account cannot list contracts' 401 'Sign in required'

: > "$fixture"
call POST "$tmp/invoice.json" 'action=invoice' "$tmp/admin.headers"
expect 'inactive account cannot receive a new invoice' 400 'Choose an active account.'
call GET - 'action=invoice-lines&account=1' "$tmp/admin.headers"
expect 'inactive account has no contract invoice lines' 400 'Choose an active account.'

call POST "$tmp/account-id.json" 'action=account-on' "$tmp/admin.headers"
expect 'admin can reactivate an account' 200 '"status":"active"'

call POST "$tmp/empty.json" 'action=logout' "$tmp/admin.headers"
expect 'sign-out succeeds' 200 '"ok":true'
if php -r '
$headers = file_get_contents($argv[1]);
if (!preg_match("/^Set-Cookie: __Host-portal=([^;]*)(.*)$/mi", $headers, $matches)) exit(1);
if (!preg_match("/max-age=(-?\d+)/i", $matches[2], $age)) exit(1);
exit(((int) $age[1]) <= 0 ? 0 : 1);
' "$tmp/headers"; then
  pass 'sign-out clears the host cookie'
else
  fail 'sign-out clears the host cookie'
  cat "$tmp/headers" >&2 || true
fi

call POST "$tmp/bad-token.json" 'action=redeem'
expect 'garbage sign-in link is rejected' 400 'no longer valid'

if [ -s "$outbound" ]; then
  fail 'portal handler made no outbound request'
  cat "$outbound" >&2 || true
else
  pass 'portal handler made no outbound request'
fi

export PORTAL_TEST_NODB_SECRETS="$tmp/secrets-nodb.php"
php -r '
$secrets = [
  "DISCORD_WEBHOOK_URL" => "https://discord.com/api/webhooks/ci/blocked",
  "STRIPE_SECRET_KEY" => "sk_test_ci",
  "RESEND_API_KEY" => "re_test_ci_key",
  "PORTAL_FROM_EMAIL" => "Justin Faulkner <portal@example.com>",
  "PORTAL_BASE_URL" => "https://portal.example",
  "PORTAL_ADMIN_EMAIL" => "admin@example.com",
  "PORTAL_HMAC_KEY" => getenv("PORTAL_TEST_HMAC"),
  "PORTAL_BOX_KEY" => getenv("PORTAL_TEST_BOX"),
  "PORTAL_STATE_DIR" => getenv("PORTAL_TEST_STATE"),
  "PORTAL_CONTRACTS_DIR" => getenv("PORTAL_TEST_CONTRACTS"),
];
file_put_contents(getenv("PORTAL_TEST_NODB_SECRETS"), "<?php\nreturn " . var_export($secrets, true) . ";\n");
'

nodb_port=$((port + 1))
while [ "$nodb_port" -lt 18380 ]; do
  if ! (echo >/dev/tcp/127.0.0.1/"$nodb_port") >/dev/null 2>&1; then
    break
  fi
  nodb_port=$((nodb_port + 1))
done
if [ "$nodb_port" -ge 18380 ]; then
  echo "No free port for the missing-database server." >&2
  exit 1
fi

nodb_base="http://127.0.0.1:$nodb_port"
CONTACT_SECRETS_FILE="$tmp/secrets-nodb.php" php \
  -d auto_prepend_file="$prepend" \
  -d display_errors=0 \
  -d log_errors=1 \
  -d opcache.enable_cli=0 \
  -S "127.0.0.1:$nodb_port" \
  -t "$tmp/docroot" \
  "$router" \
  >"$tmp/nodb-server.log" 2>&1 &
nodb_pid="$!"

nodb_ready=0
for _ in $(seq 1 100); do
  php -d display_errors=0 "$client" GET - "$nodb_base/probe" "$tmp/body" >/dev/null 2>>"$tmp/client.err" || true
  if [ -f "$tmp/body" ] && grep -q -F 'blocked' "$tmp/body"; then
    nodb_ready=1
    break
  fi
  sleep 0.1
done
if [ "$nodb_ready" -ne 1 ]; then
  echo "The missing-database test server did not start." >&2
  cat "$tmp/nodb-server.log" >&2 || true
  exit 1
fi

saved_base="$base"
base="$nodb_base"
call GET - 'action=session'
expect 'missing database fails closed' 503 'database is not configured'
base="$saved_base"

if [ "$failures" -ne 0 ]; then
  echo "$failures portal check(s) failed." >&2
  cat "$tmp/server.log" >&2 || true
  exit 1
fi
echo "All portal checks passed."
