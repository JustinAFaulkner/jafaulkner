#!/usr/bin/env bash
# Local checks for the portfolio deploy. No real secrets and no live SSH.
# rsync runs against local directories. Remote checks go through a fake ssh
# command that refuses any host other than the test prefix.
set +x
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
deploy="$root/scripts/deploy"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

failures=0
pass() { echo "ok: $*"; }
fail() {
  echo "FAIL: $*" >&2
  failures=$((failures + 1))
}

assert_eq() {
  local got="$1"
  local want="$2"
  local label="$3"
  if [ "$got" != "$want" ]; then
    fail "$label"
  else
    pass "$label"
  fi
}

assert_file() {
  local file="$1"
  local want="$2"
  local label="$3"
  if [ ! -f "$file" ]; then
    fail "$label (missing)"
    return
  fi
  local got
  got="$(cat "$file")"
  assert_eq "$got" "$want" "$label"
}

assert_absent() {
  local file="$1"
  local label="$2"
  if [ -e "$file" ]; then
    fail "$label"
  else
    pass "$label"
  fi
}

run_guard() {
  local out="$1"
  shift
  (
    cd "$tmp"
    env -u VITE_API_BASE -u DEPLOY_RSH -u DEPLOY_REMOTE_PREFIX \
      DEPLOY_SSH_KEY="${DEPLOY_SSH_KEY:-not-a-real-key}" \
      "$@" \
      GUARD_OUT_DIR="$out" \
      "$deploy/guard.sh"
  )
}

guard_env=(
  DEPLOY_HOST=sftp.example.test
  DEPLOY_USER=deployer
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
)

out="$tmp/guard-prod-bad"
set +e
err="$(run_guard "$out" TARGET=production CONFIRMATION=deploy "${guard_env[@]}" 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "production rejects a wrong confirmation"
else
  pass "production rejects a wrong confirmation"
fi
case "$err" in
  *deploy-production*) pass "confirmation error names the required phrase" ;;
  *) fail "confirmation error names the required phrase" ;;
esac
assert_absent "$out/api_path" "failed production guard writes no api path"

out="$tmp/guard-prod-blank"
set +e
run_guard "$out" TARGET=production CONFIRMATION= "${guard_env[@]}" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "production rejects a blank confirmation"
else
  pass "production rejects a blank confirmation"
fi

out="$tmp/guard-prod-space"
set +e
run_guard "$out" TARGET=production CONFIRMATION='deploy-production ' "${guard_env[@]}" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "production rejects a padded confirmation"
else
  pass "production rejects a padded confirmation"
fi

set +e
err="$(run_guard "$tmp/guard-prod-first" TARGET=production CONFIRMATION=no DEPLOY_HOST= DEPLOY_USER= 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "confirmation is checked before secrets"
else
  case "$err" in
    *deploy-production*) pass "confirmation is checked before secrets" ;;
    *) fail "confirmation is checked before secrets" ;;
  esac
fi

out="$tmp/guard-prod-ok"
run_guard "$out" TARGET=production CONFIRMATION=deploy-production "${guard_env[@]}" >/dev/null
assert_file "$out/site_path" /htdocs/portfolio "production selects the live site path"
assert_file "$out/api_path" /htdocs/portfolio/api "production selects the live API path"
assert_file "$out/ssh_port" 22 "port defaults to 22"
assert_file "$out/site_previous" /htdocs/portfolio-previous "production site backup sits beside the site"
assert_file "$out/api_previous" /htdocs/portfolio-api-previous "production API backup is not inside the site"

out="$tmp/guard-dev-phrase"
run_guard "$out" TARGET=dev CONFIRMATION=deploy-production "${guard_env[@]}" >/dev/null
assert_file "$out/site_path" /htdocs/portfolio/dev "dev ignores the production phrase"
assert_file "$out/api_path" /htdocs/portfolio/api-dev "dev selects the dev API path"
assert_file "$out/site_previous" /htdocs/portfolio-dev-previous "dev site backup stays outside the live site"
assert_file "$out/api_previous" /htdocs/portfolio-api-dev-previous "dev API backup stays outside the live site"

out="$tmp/guard-dev-slash"
run_guard "$out" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test \
  DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev/ \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev/ \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio/ \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api/ >/dev/null
assert_file "$out/site_path" /htdocs/portfolio/dev "trailing slash is removed from the site path"
assert_file "$out/api_path" /htdocs/portfolio/api-dev "trailing slash is removed from the API path"

expect_guard_fail() {
  local label="$1"
  shift
  set +e
  run_guard "$tmp/guard-fail-$label" "$@" >/dev/null 2>&1
  status=$?
  set -e
  if [ "$status" -eq 0 ]; then
    fail "$label"
  else
    pass "$label"
  fi
}

expect_guard_fail "bad-target" TARGET=staging CONFIRMATION= \
  "${guard_env[@]}"
expect_guard_fail "relative-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=htdocs/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "root-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/ DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "dotdot-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/../dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "newline-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=$'/htdocs/dev\nbad' DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "space-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH='/htdocs/my dev' DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "placeholder-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/CHANGE_ME DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "secrets-path" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev/secrets \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "same-dev-paths" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "same-site-across-targets" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/ \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "same-api-across-targets" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/api \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "site-equals-other-api" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/api \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "missing-host" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST= DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "missing-user" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER= \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "bad-host" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST='not a host' DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "bad-user" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER='bad user' \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "missing-key" TARGET=dev CONFIRMATION= \
  DEPLOY_SSH_KEY= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "bad-port" TARGET=dev CONFIRMATION= \
  DEPLOY_SSH_PORT=nope \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "zero-port" TARGET=dev CONFIRMATION= \
  DEPLOY_SSH_PORT=0 \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api
expect_guard_fail "high-port" TARGET=dev CONFIRMATION= \
  DEPLOY_SSH_PORT=65536 \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev DEPLOY_DEV_API_PATH=/htdocs/portfolio/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio DEPLOY_PROD_API_PATH=/htdocs/portfolio/api

out="$tmp/guard-port"
run_guard "$out" TARGET=dev CONFIRMATION= DEPLOY_SSH_PORT=2222 "${guard_env[@]}" >/dev/null
assert_file "$out/ssh_port" 2222 "custom SSH port is kept"

out="$tmp/guard-max-port"
run_guard "$out" TARGET=dev CONFIRMATION= DEPLOY_SSH_PORT=65535 "${guard_env[@]}" >/dev/null
assert_file "$out/ssh_port" 65535 "port 65535 is accepted"

set +e
err="$(run_guard "$tmp/guard-inside" TARGET=production CONFIRMATION=deploy-production \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio-previous \
  DEPLOY_DEV_API_PATH=/htdocs/api-dev \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/other-api 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "previous path inside a deployed directory is rejected"
else
  case "$err" in
    *inside\ a\ deployed\ directory*) pass "previous path inside a deployed directory is rejected" ;;
    *) fail "previous path inside a deployed directory is rejected" ;;
  esac
fi
assert_absent "$tmp/guard-inside/site_previous" "rejected previous path writes no site backup"

out="$tmp/guard-nested-api"
run_guard "$out" TARGET=dev CONFIRMATION= \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/dev/api \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api >/dev/null
assert_file "$out/api_path" /htdocs/portfolio/dev/api "dev API may live inside the dev site"
assert_file "$out/api_previous" /htdocs/portfolio-dev-api-previous "dev API backup keeps the dev folder in its name"
assert_file "$out/site_previous" /htdocs/portfolio-dev-previous "nested dev API leaves the dev site backup name"

out="$tmp/guard-nested-api-prod"
run_guard "$out" TARGET=production CONFIRMATION=deploy-production \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/dev/api \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/api >/dev/null
assert_file "$out/api_previous" /htdocs/portfolio-api-previous "production API backup stays distinct from the nested dev API"

set +e
err="$(run_guard "$tmp/guard-collide" TARGET=production CONFIRMATION=deploy-production \
  DEPLOY_HOST=sftp.example.test DEPLOY_USER=deployer \
  DEPLOY_DEV_SITE_PATH=/htdocs/portfolio/dev \
  DEPLOY_DEV_API_PATH=/htdocs/portfolio/dev/api \
  DEPLOY_PROD_SITE_PATH=/htdocs/portfolio \
  DEPLOY_PROD_API_PATH=/htdocs/portfolio/dev-api 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "identical API backup paths are rejected"
else
  case "$err" in
    *previous-copy\ paths\ collide*) pass "identical API backup paths are rejected" ;;
    *) fail "identical API backup paths are rejected" ;;
  esac
fi

out="$tmp/guard-quiet"
quiet="$(run_guard "$out" TARGET=dev CONFIRMATION= DEPLOY_SSH_KEY=unique-test-ssh-key-material "${guard_env[@]}")"
case "$quiet" in
  *unique-test-ssh-key-material*|*htdocs/portfolio*) fail "guard printed a secret or a remote path" ;;
  *) pass "guard did not print a secret or a remote path" ;;
esac

key_dir="$tmp/keys"
mkdir -p "$key_dir"
ssh-keygen -t ed25519 -N '' -C '' -f "$key_dir/id_ed25519" >/dev/null
key_home="$tmp/home"
mkdir -p "$key_home"
key_out="$(HOME="$key_home" DEPLOY_SSH_KEY="$(cat "$key_dir/id_ed25519")" "$deploy/install-key.sh")"
assert_eq "$key_out" "Deploy key installed." "key install message hides the key"
mode="$(stat -c '%a' "$key_home/.ssh/portfolio_deploy")"
assert_eq "$mode" "600" "key file mode is 600"
pub="$(ssh-keygen -y -P '' -f "$key_home/.ssh/portfolio_deploy")"
case "$pub" in
  ssh-ed25519\ *) pass "installed key is ed25519" ;;
  *) fail "installed key is ed25519" ;;
esac
case "$key_out" in
  *OPENSSH\ PRIVATE\ KEY*) fail "key material leaked to stdout" ;;
  *) pass "key material stayed out of stdout" ;;
esac

escaped_home="$tmp/home-escaped"
mkdir -p "$escaped_home"
escaped="$(python3 -c 'import pathlib,sys; print(pathlib.Path(sys.argv[1]).read_text().replace("\n", "\\n"), end="")' "$key_dir/id_ed25519")"
HOME="$escaped_home" DEPLOY_SSH_KEY="$escaped" "$deploy/install-key.sh" >/dev/null
if ssh-keygen -y -P '' -f "$escaped_home/.ssh/portfolio_deploy" | grep -q '^ssh-ed25519 '; then
  pass "escaped newlines become a usable ed25519 key"
else
  fail "escaped newlines become a usable ed25519 key"
fi

ssh-keygen -t rsa -b 2048 -N '' -C '' -f "$key_dir/id_rsa" >/dev/null
rsa_home="$tmp/home-rsa"
mkdir -p "$rsa_home"
set +e
HOME="$rsa_home" DEPLOY_SSH_KEY="$(cat "$key_dir/id_rsa")" "$deploy/install-key.sh" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "key install rejects a key that is not ed25519"
else
  pass "key install rejects a key that is not ed25519"
fi
assert_absent "$rsa_home/.ssh/portfolio_deploy" "rejected key is not left on disk"

ssh-keygen -t ed25519 -N 'not-the-deploy-passphrase' -C '' -f "$key_dir/id_enc" >/dev/null
enc_home="$tmp/home-enc"
mkdir -p "$enc_home"
set +e
HOME="$enc_home" DEPLOY_SSH_KEY="$(cat "$key_dir/id_enc")" "$deploy/install-key.sh" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "key install rejects a passphrase-protected key"
else
  pass "key install rejects a passphrase-protected key"
fi
assert_absent "$enc_home/.ssh/portfolio_deploy" "encrypted key is not left on disk"

stage="$tmp/stage-real"
"$deploy/prepare-api.sh" "$root/api" "$stage" >/dev/null
assert_file "$stage/contact.php" "$(cat "$root/api/contact.php")" "staged API keeps contact.php"
assert_file "$stage/mcp.php" "$(cat "$root/api/mcp.php")" "staged API keeps mcp.php"
assert_file "$stage/portal.php" "$(cat "$root/api/portal.php")" "staged API keeps portal.php"
assert_file "$stage/lib/portal_lib.php" "$(cat "$root/api/lib/portal_lib.php")" "staged API keeps the portal library"
assert_file "$stage/lib/portal_accounts.php" "$(cat "$root/api/lib/portal_accounts.php")" "staged API keeps the account library"
assert_file "$stage/.htaccess" "$(cat "$root/api/.htaccess")" "staged API keeps the deny rule"
assert_absent "$stage/contact-secrets.php" "staged API omits contact-secrets.php"
assert_absent "$stage/contact-secrets.example.php" "staged API omits the example secrets file"
secret_hits="$(find "$stage" \( -name 'contact-secrets.php' -o -name 'config.local.php' -o -name 'firebase-service-account.json' -o -name '.github' \) -print | wc -l | tr -d ' ')"
assert_eq "$secret_hits" "0" "staged API has no secret files or .github"

planted="$tmp/api-planted"
mkdir -p "$planted/tests" "$planted/.github" "$planted/uploads" "$planted/vendor" "$planted/tools" "$planted/schema"
printf '%s\n' '<?php echo "contact";' > "$planted/contact.php"
printf '%s\n' 'webhook-test-value-not-real' > "$planted/contact-secrets.php"
printf '%s\n' 'example' > "$planted/contact-secrets.example.php"
printf '%s\n' 'upload' > "$planted/uploads/a.txt"
printf '%s\n' 'test' > "$planted/tests/t.php"
printf '%s\n' 'workflow' > "$planted/.github/ci.yml"
printf '%s\n' 'vendor' > "$planted/vendor/old.php"
planted_stage="$tmp/stage-planted"
"$deploy/prepare-api.sh" "$planted" "$planted_stage" >/dev/null
assert_file "$planted_stage/contact.php" '<?php echo "contact";' "planted stage keeps contact.php"
assert_absent "$planted_stage/contact-secrets.php" "planted stage omits the webhook file"
assert_absent "$planted_stage/tests" "planted stage omits tests"
assert_absent "$planted_stage/.github" "planted stage omits .github"
assert_absent "$planted_stage/uploads" "planted stage omits uploads"
assert_absent "$planted_stage/vendor" "planted stage omits vendor"
assert_absent "$planted_stage/tools" "planted stage omits tools"
assert_absent "$planted_stage/schema" "planted stage omits schema"
assert_file "$planted/contact-secrets.php" webhook-test-value-not-real "prepare leaves the source secret file alone"

# API sync keeps the webhook file, deletes removed code, and leaves user data.
api_src="$tmp/api-src"
api_dst="$tmp/api-dst"
htaccess_src="$tmp/htaccess-src"
mkdir -p \
  "$api_src/endpoints" "$api_src/models" "$api_src/utils" "$api_src/lib/stripe" \
  "$api_src/vendor/pkg/src" \
  "$api_dst/uploads" "$api_dst/cache" "$api_dst/logs" "$api_dst/sync-logs" \
  "$api_dst/endpoints" "$api_dst/models" "$api_dst/utils" "$api_dst/lib" \
  "$api_dst/vendor/pkg/tests" "$api_dst/vendor/pkg/.github/workflows" "$api_dst/vendor/pkg/src" \
  "$htaccess_src/cache"
printf '%s\n' '<?php echo "contact";' > "$api_src/contact.php"
printf '%s\n' '<?php echo "mcp";' > "$api_src/mcp.php"
printf '%s\n' '<?php echo "portal";' > "$api_src/portal.php"
printf '%s\n' 'DENY' > "$api_src/.htaccess"
printf '%s\n' 'NOTE' > "$api_src/notes.txt"
printf '%s\n' 'NEW' > "$api_src/endpoints/new.php"
printf '%s\n' 'USER' > "$api_src/models/User.php"
printf '%s\n' 'AUTH' > "$api_src/utils/Auth.php"
printf '%s\n' 'STRIPE' > "$api_src/lib/stripe/init.php"
printf '%s\n' 'VENDOR' > "$api_src/vendor/pkg/src/Ok.php"
printf '%s\n' 'webhook-test-value-not-real' > "$api_dst/contact-secrets.php"
printf '%s\n' 'OLD' > "$api_dst/endpoints/old.php"
printf '%s\n' 'ENDPOINT-LOG' > "$api_dst/endpoints/error_log"
printf '%s\n' 'OLD-MODEL' > "$api_dst/models/old.php"
printf '%s\n' 'OLD-UTIL' > "$api_dst/utils/old.php"
printf '%s\n' 'OLD-LIB' > "$api_dst/lib/old.php"
printf '%s\n' 'OLD-VENDOR' > "$api_dst/vendor/old.php"
printf '%s\n' 'TEST' > "$api_dst/vendor/pkg/tests/Nope.php"
printf '%s\n' 'GH' > "$api_dst/vendor/pkg/.github/workflows/ci.yml"
printf '%s\n' 'IMAGE' > "$api_dst/uploads/a.txt"
printf '%s\n' 'CACHE' > "$api_dst/cache/cards.json"
printf '%s\n' 'LOG' > "$api_dst/logs/app.log"
printf '%s\n' 'SYNC' > "$api_dst/sync-logs/run.log"
printf '%s\n' 'KEEP-STRAY' > "$api_dst/stray.txt"
printf '%s\n' 'CACHE-HT' > "$htaccess_src/cache/.htaccess"

sync_log="$tmp/api-sync.log"
"$deploy/sync.sh" api "$api_src" "$api_dst" "$htaccess_src" >"$sync_log"
if grep -q 'webhook-test-value-not-real' "$sync_log"; then
  fail "api sync printed the webhook file"
else
  pass "api sync did not print the webhook file"
fi
assert_file "$api_dst/contact-secrets.php" webhook-test-value-not-real "contact-secrets.php is unchanged"
assert_file "$api_dst/contact.php" '<?php echo "contact";' "contact.php is uploaded"
assert_file "$api_dst/mcp.php" '<?php echo "mcp";' "mcp.php is uploaded"
assert_file "$api_dst/portal.php" '<?php echo "portal";' "portal.php is uploaded"
assert_file "$api_dst/.htaccess" DENY "API htaccess is uploaded"
assert_absent "$api_dst/notes.txt" "root sync does not upload extra files"
assert_file "$api_dst/stray.txt" KEEP-STRAY "root sync does not delete extra files"
assert_file "$api_dst/endpoints/new.php" NEW "new endpoint is uploaded"
assert_absent "$api_dst/endpoints/old.php" "removed endpoint is deleted"
assert_file "$api_dst/endpoints/error_log" ENDPOINT-LOG "endpoint error_log is left in place"
assert_absent "$api_dst/models/old.php" "removed model is deleted"
assert_absent "$api_dst/utils/old.php" "removed util is deleted"
assert_absent "$api_dst/lib/old.php" "removed lib file is deleted"
assert_file "$api_dst/lib/stripe/init.php" STRIPE "lib file is uploaded"
assert_absent "$api_dst/vendor/old.php" "removed vendor file is deleted"
assert_absent "$api_dst/vendor/pkg/tests" "vendor tests are not uploaded"
assert_absent "$api_dst/vendor/pkg/.github" "vendor .github is not uploaded"
assert_file "$api_dst/vendor/pkg/src/Ok.php" VENDOR "vendor runtime file is updated"
assert_file "$api_dst/uploads/a.txt" IMAGE "upload file is unchanged"
assert_file "$api_dst/cache/cards.json" CACHE "cache file is unchanged"
assert_file "$api_dst/cache/.htaccess" CACHE-HT "cache deny rule is uploaded"
assert_file "$api_dst/logs/app.log" LOG "log file is unchanged"
assert_file "$api_dst/sync-logs/run.log" SYNC "sync log is unchanged"

bad_src="$tmp/bad-src"
bad_dst="$tmp/bad-dst"
mkdir -p "$bad_src" "$bad_dst"
printf '%s\n' '<?php echo "new";' > "$bad_src/contact.php"
printf '%s\n' 'webhook-test-value-not-real' > "$bad_src/contact-secrets.php"
printf '%s\n' 'webhook-test-value-not-real' > "$bad_dst/contact-secrets.php"
printf '%s\n' 'OLD' > "$bad_dst/contact.php"
set +e
"$deploy/sync.sh" api "$bad_src" "$bad_dst" "$htaccess_src" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "sync refuses a staged contact-secrets.php"
else
  pass "sync refuses a staged contact-secrets.php"
fi
assert_file "$bad_dst/contact.php" OLD "refused sync does not replace contact.php"
assert_file "$bad_dst/contact-secrets.php" webhook-test-value-not-real "refused sync leaves the webhook file"

tests_src="$tmp/tests-src"
tests_dst="$tmp/tests-dst"
mkdir -p "$tests_src/tests" "$tests_dst"
printf '%s\n' '<?php echo "new";' > "$tests_src/contact.php"
printf '%s\n' 'test' > "$tests_src/tests/t.php"
printf '%s\n' 'webhook-test-value-not-real' > "$tests_dst/contact-secrets.php"
printf '%s\n' 'OLD' > "$tests_dst/contact.php"
set +e
"$deploy/sync.sh" api "$tests_src" "$tests_dst" "$htaccess_src" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "sync refuses a staged tests directory"
else
  pass "sync refuses a staged tests directory"
fi
assert_file "$tests_dst/contact.php" OLD "refused tests upload changes nothing"

gh_src="$tmp/gh-src"
gh_dst="$tmp/gh-dst"
mkdir -p "$gh_src/vendor/pkg/.github" "$gh_dst"
printf '%s\n' 'workflow' > "$gh_src/vendor/pkg/.github/ci.yml"
printf '%s\n' '<?php echo "new";' > "$gh_src/contact.php"
printf '%s\n' 'OLD' > "$gh_dst/contact.php"
printf '%s\n' 'webhook-test-value-not-real' > "$gh_dst/contact-secrets.php"
set +e
"$deploy/sync.sh" api "$gh_src" "$gh_dst" "$htaccess_src" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "sync refuses a staged .github directory"
else
  pass "sync refuses a staged .github directory"
fi
assert_file "$gh_dst/contact.php" OLD "refused .github upload changes nothing"

empty_api="$tmp/empty-api"
empty_src="$tmp/empty-src"
mkdir -p "$empty_api" "$empty_src"
printf '%s\n' '<?php echo "new";' > "$empty_src/contact.php"
set +e
empty_err="$("$deploy/sync.sh" api "$empty_src" "$empty_api" "$htaccess_src" 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "missing secrets block the upload"
else
  pass "missing secrets block the upload"
fi
assert_absent "$empty_api/contact.php" "missing secrets uploads nothing"
case "$empty_err" in
  *must\ already\ exist*) pass "missing secrets explain the failure" ;;
  *) fail "missing secrets explain the failure" ;;
esac
case "$empty_err" in
  *webhook-test-value-not-real*) fail "missing-secrets error printed a webhook" ;;
  *) pass "missing-secrets error did not print a webhook" ;;
esac

# Frontend sync does not delete nested API, api-dev, resources, or secrets.
dist="$tmp/dist"
site="$tmp/site"
mkdir -p "$dist/assets" "$dist/images" "$dist/resources/images" \
  "$site/assets" "$site/api" "$site/api-dev" "$site/resources/images" "$site/secrets"
printf '%s\n' '<html>portfolio</html>' > "$dist/index.html"
printf '%s\n' 'NEWJS' > "$dist/assets/new.js"
printf '%s\n' 'IMG' > "$dist/images/logo.png"
printf '%s\n' 'COPIED' > "$dist/resources/images/should-not-upload.png"
printf '%s\n' 'OLDHTML' > "$site/index.html"
printf '%s\n' 'KEEP-ROOT' > "$site/keep.html"
printf '%s\n' 'OLDJS' > "$site/assets/old.js"
printf '%s\n' '<?php echo "live";' > "$site/api/contact.php"
printf '%s\n' 'webhook-test-value-not-real' > "$site/api/contact-secrets.php"
printf '%s\n' 'webhook-test-value-not-real' > "$site/api-dev/contact-secrets.php"
printf '%s\n' 'LOGO' > "$site/resources/images/logo.png"
printf '%s\n' 'SECRET' > "$site/secrets/local.txt"
printf '%s\n' 'webhook-test-value-not-real' > "$site/assets/contact-secrets.php"
"$deploy/sync.sh" frontend "$dist" "$site" >/dev/null
assert_file "$site/index.html" '<html>portfolio</html>' "frontend index is updated"
assert_file "$site/keep.html" KEEP-ROOT "site root sync does not delete extra files"
assert_file "$site/assets/new.js" NEWJS "frontend asset is uploaded"
assert_absent "$site/assets/old.js" "old hashed asset is deleted"
assert_file "$site/images/logo.png" IMG "site image is uploaded"
assert_file "$site/api/contact.php" '<?php echo "live";' "site sync leaves the nested API"
assert_file "$site/api/contact-secrets.php" webhook-test-value-not-real "site sync leaves api secrets"
assert_file "$site/api-dev/contact-secrets.php" webhook-test-value-not-real "site sync leaves api-dev secrets"
assert_file "$site/resources/images/logo.png" LOGO "site sync leaves resources"
assert_absent "$site/resources/images/should-not-upload.png" "site sync does not copy resources"
assert_file "$site/secrets/local.txt" SECRET "site sync leaves secrets"
assert_file "$site/assets/contact-secrets.php" webhook-test-value-not-real "asset delete does not remove a protected secret name"

missing_index="$tmp/missing-index"
missing_site="$tmp/missing-site"
mkdir -p "$missing_index" "$missing_site"
printf '%s\n' 'KEEP' > "$missing_site/index.html"
set +e
"$deploy/sync.sh" frontend "$missing_index" "$missing_site" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "frontend sync refuses a build without index.html"
else
  pass "frontend sync refuses a build without index.html"
fi
assert_file "$missing_site/index.html" KEEP "refused frontend sync changes nothing"

# Fake ssh. It never opens a network connection.
fake_log="$tmp/fake-ssh.log"
: > "$fake_log"
cat > "$tmp/fake-ssh" << 'EOF'
#!/usr/bin/env bash
set +x
set -euo pipefail
prefix="${1:?}"
command="${2:?}"
printf '%s\n' "$prefix" >> "${FAKE_SSH_LOG:?}"
case "$prefix" in
  deployer@local.test) ;;
  *)
    echo "fake ssh refused a live host" >&2
    exit 97
    ;;
esac
bash -c "$command"
EOF
chmod +x "$tmp/fake-ssh"

secret_api="$tmp/secret-api"
mkdir -p "$secret_api"
printf '%s\n' 'webhook-test-value-not-real' > "$secret_api/contact-secrets.php"
printf '%s\n' "$secret_api" > "$tmp/secret-api-path"
fake_out="$(
  FAKE_SSH_LOG="$fake_log" \
    DEPLOY_RSH="$tmp/fake-ssh" \
    DEPLOY_REMOTE_PREFIX="deployer@local.test" \
    "$deploy/remote-check.sh" secrets-before "$tmp/secret-api-path"
)"
assert_eq "$fake_out" "Remote API secrets are present." "fake ssh can see the webhook file"
assert_file "$fake_log" deployer@local.test "fake ssh recorded only the test prefix"
if grep -q 'webhook-test-value-not-real' "$fake_log"; then
  fail "fake ssh log printed the webhook file"
else
  pass "fake ssh log did not print the webhook file"
fi
set +e
refused="$(
  FAKE_SSH_LOG="$fake_log" \
    DEPLOY_RSH="$tmp/fake-ssh" \
    DEPLOY_REMOTE_PREFIX="root@real.example" \
    "$deploy/remote-check.sh" rsync 2>&1
)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "fake ssh refuses a live host"
else
  case "$refused" in
    *refused\ a\ live\ host*) pass "fake ssh refuses a live host" ;;
    *) fail "fake ssh refuses a live host" ;;
  esac
fi

rm -f "$secret_api/contact-secrets.php"
set +e
after_err="$(
  FAKE_SSH_LOG="$fake_log" \
    DEPLOY_RSH="$tmp/fake-ssh" \
    DEPLOY_REMOTE_PREFIX="deployer@local.test" \
    "$deploy/remote-check.sh" secrets-after "$tmp/secret-api-path" 2>&1
)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "secrets check after upload notices a missing webhook file"
else
  case "$after_err" in
    *missing\ after\ upload*) pass "secrets check after upload notices a missing webhook file" ;;
    *) fail "secrets check after upload notices a missing webhook file" ;;
  esac
fi

# Snapshot and rollback on the nested webspace layout.
prefix="$tmp/prefix"
live_site="$prefix/portfolio"
live_api="$prefix/portfolio/api"
layout_env=(
  DEPLOY_DEV_SITE_PATH="$prefix/portfolio/dev"
  DEPLOY_DEV_API_PATH="$prefix/portfolio/api-dev"
  DEPLOY_PROD_SITE_PATH="$live_site"
  DEPLOY_PROD_API_PATH="$live_api"
)
rb="$tmp/rollback-guard"
run_guard "$rb" TARGET=production CONFIRMATION=deploy-production \
  DEPLOY_HOST=local.test DEPLOY_USER=deployer \
  "${layout_env[@]}" >/dev/null
site_prev="$(cat "$rb/site_previous")"
api_prev="$(cat "$rb/api_previous")"
assert_eq "$site_prev" "$prefix/portfolio-previous" "rollback guard keeps the site backup beside portfolio"
assert_eq "$api_prev" "$prefix/portfolio-api-previous" "rollback guard keeps the API backup outside portfolio"
case "$site_prev" in
  "$live_site"/*|"$live_site") fail "site previous is inside the live site" ;;
  *) pass "site previous is outside the live site" ;;
esac
case "$api_prev" in
  "$live_site"/*|"$live_site") fail "API previous is inside the live site" ;;
  *) pass "API previous is outside the live site" ;;
esac

mkdir -p \
  "$live_api/endpoints" "$live_api/uploads" \
  "$live_site/resources/images" "$live_site/assets" "$live_site/dev" "$live_site/api-dev"
printf '%s\n' 'webhook-test-value-not-real' > "$live_api/contact-secrets.php"
printf '%s\n' '<?php echo "old";' > "$live_api/contact.php"
printf '%s\n' '<?php echo "oldmcp";' > "$live_api/mcp.php"
printf '%s\n' '<?php echo "oldportal";' > "$live_api/portal.php"
printf '%s\n' 'OLDPHP' > "$live_api/endpoints/old.php"
printf '%s\n' 'IMAGE' > "$live_api/uploads/a.txt"
printf '%s' 'OLDJS' > "$live_site/assets/app.js"
printf '%s\n' '<html>old</html>' > "$live_site/index.html"
printf '%s\n' 'LOGO' > "$live_site/resources/images/logo.png"
printf '%s\n' 'DEV' > "$live_site/dev/index.html"
printf '%s\n' 'API-DEV' > "$live_site/api-dev/contact.php"

env -u DEPLOY_RSH -u DEPLOY_REMOTE_PREFIX "${layout_env[@]}" \
  "$deploy/sync.sh" snapshot --site "$live_site" --api "$live_api" >/dev/null
assert_file "$api_prev/contact.php" '<?php echo "old";' "API previous keeps the pre-deploy contact.php"
assert_file "$api_prev/mcp.php" '<?php echo "oldmcp";' "API previous keeps mcp.php"
assert_file "$api_prev/portal.php" '<?php echo "oldportal";' "API previous keeps portal.php"
assert_file "$api_prev/endpoints/old.php" OLDPHP "API previous keeps the pre-deploy endpoint"
assert_absent "$api_prev/contact-secrets.php" "API previous does not copy contact-secrets.php"
assert_file "$site_prev/index.html" '<html>old</html>' "site previous keeps the pre-deploy index"
assert_file "$site_prev/assets/app.js" OLDJS "site previous keeps the pre-deploy asset"
assert_absent "$site_prev/resources/images/logo.png" "site previous does not copy resources"
assert_absent "$site_prev/api/contact.php" "site previous does not copy the nested API"
assert_absent "$site_prev/dev/index.html" "site previous does not copy the nested dev site"
assert_absent "$site_prev/api-dev/contact.php" "site previous does not copy api-dev"
assert_file "$live_api/contact-secrets.php" webhook-test-value-not-real "snapshot leaves the live webhook file"

printf '%s\n' '<?php echo "new";' > "$live_api/contact.php"
printf '%s\n' '<?php echo "newmcp";' > "$live_api/mcp.php"
printf '%s\n' '<?php echo "newportal";' > "$live_api/portal.php"
printf '%s\n' 'NEWPHP' > "$live_api/endpoints/new.php"
rm -f "$live_api/endpoints/old.php"
printf '%s\n' '<html>new</html>' > "$live_site/index.html"
printf '%s' 'NEWJS' > "$live_site/assets/app.js"
touch -r "$site_prev/assets/app.js" "$live_site/assets/app.js"
printf '%s\n' 'EXTRA' > "$live_site/assets/extra.js"
env -u DEPLOY_RSH -u DEPLOY_REMOTE_PREFIX "${layout_env[@]}" \
  "$deploy/sync.sh" rollback --site "$live_site" --api "$live_api" >/dev/null
assert_file "$live_api/contact.php" '<?php echo "old";' "rollback restores contact.php"
assert_file "$live_api/mcp.php" '<?php echo "oldmcp";' "rollback restores mcp.php"
assert_file "$live_api/portal.php" '<?php echo "oldportal";' "rollback restores portal.php"
assert_file "$live_api/endpoints/old.php" OLDPHP "rollback restores the removed endpoint"
assert_absent "$live_api/endpoints/new.php" "rollback removes an endpoint added after the snapshot"
assert_file "$live_site/index.html" '<html>old</html>' "rollback restores the site index"
assert_file "$live_site/assets/app.js" OLDJS "rollback restores same-size asset bytes"
assert_absent "$live_site/assets/extra.js" "rollback removes an asset added after the snapshot"
assert_file "$live_api/contact-secrets.php" webhook-test-value-not-real "rollback leaves contact-secrets.php"
assert_file "$live_api/uploads/a.txt" IMAGE "rollback leaves uploads"
assert_file "$live_site/resources/images/logo.png" LOGO "rollback leaves resources"
assert_file "$live_site/dev/index.html" DEV "rollback leaves the nested dev site"
assert_file "$live_site/api-dev/contact.php" API-DEV "rollback leaves api-dev"
assert_file "$api_prev/contact.php" '<?php echo "old";' "rollback does not replace the previous API copy"
assert_file "$site_prev/index.html" '<html>old</html>' "rollback does not replace the previous site copy"

printf '%s\n' '<?php echo "third";' > "$live_api/contact.php"
printf '%s\n' 'MARKER' > "$api_prev/marker.txt"
env -u DEPLOY_RSH -u DEPLOY_REMOTE_PREFIX "${layout_env[@]}" \
  "$deploy/sync.sh" snapshot --site "$live_site" --api "$live_api" >/dev/null
assert_file "$api_prev/contact.php" '<?php echo "third";' "a new snapshot replaces the only previous copy"
assert_absent "$api_prev/marker.txt" "the old previous copy is not kept"
assert_absent "$api_prev-old" "snapshot does not leave the displaced previous copy"
assert_file "$live_api/contact-secrets.php" webhook-test-value-not-real "replacement snapshot leaves the webhook file"

rm -rf "$site_prev" "$api_prev"
printf '%s\n' '<?php echo "still";' > "$live_api/contact.php"
set +e
rollback_err="$(env -u DEPLOY_RSH -u DEPLOY_REMOTE_PREFIX "${layout_env[@]}" \
  "$deploy/sync.sh" rollback --site "$live_site" --api "$live_api" 2>&1)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "rollback without a previous copy fails"
else
  pass "rollback without a previous copy fails"
fi
assert_file "$live_api/contact.php" '<?php echo "still";' "rollback without a previous copy changes nothing"
case "$rollback_err" in
  *No\ previous\ deploy*) pass "rollback explains that no previous copy exists" ;;
  *) fail "rollback explains that no previous copy exists" ;;
esac
case "$rollback_err" in
  *webhook-test-value-not-real*) fail "rollback error printed the webhook file" ;;
  *) pass "rollback error did not print the webhook file" ;;
esac

nosec_site="$prefix/nosec-site"
nosec_api="$prefix/nosec-api"
mkdir -p "$nosec_site" "$nosec_api"
printf '%s\n' '<?php echo "index";' > "$nosec_api/contact.php"
printf '%s\n' '<html>x</html>' > "$nosec_site/index.html"
set +e
env -u DEPLOY_RSH -u DEPLOY_REMOTE_PREFIX \
  DEPLOY_DEV_SITE_PATH="$prefix/nosec-dev" \
  DEPLOY_DEV_API_PATH="$prefix/nosec-api-dev" \
  DEPLOY_PROD_SITE_PATH="$nosec_site" \
  DEPLOY_PROD_API_PATH="$nosec_api" \
  "$deploy/sync.sh" snapshot --site "$nosec_site" --api "$nosec_api" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "snapshot fails when the webhook file is missing"
else
  pass "snapshot fails when the webhook file is missing"
fi
assert_absent "$prefix/nosec-api-previous" "failed snapshot does not save an API previous copy"
assert_absent "$prefix/nosec-site-previous" "failed snapshot does not save a site previous copy"
assert_file "$nosec_api/contact.php" '<?php echo "index";' "failed snapshot leaves the API unchanged"

frontend_src="$tmp/frontend-src"
mkdir -p "$frontend_src" "$tmp/check-dist"
printf '%s\n' 'const key = import.meta.env.VITE_MAP_TOKEN' > "$frontend_src/map.ts"
printf '%s\n' 'const other = import.meta.env.VITE_OTHER_TOKEN' > "$frontend_src/other.ts"
printf '%s\n' '<html></html>' > "$tmp/check-dist/index.html"
printf '%s\n' 'map-test-value other-test-value' > "$tmp/check-dist/app.js"
frontend_quiet="$(
  unset VITE_API_BASE
  env \
    FRONTEND_SRC="$frontend_src" \
    VITE_MAP_TOKEN=map-test-value \
    VITE_OTHER_TOKEN=other-test-value \
    "$deploy/check-frontend-env.sh"
)"
assert_eq "$frontend_quiet" "Frontend config is set." "frontend check does not print config values"
case "$frontend_quiet" in
  *map-test-value*|*other-test-value*) fail "frontend check printed a config value" ;;
  *) pass "frontend check output has no config value" ;;
esac
(
  unset VITE_API_BASE
  env \
    FRONTEND_SRC="$frontend_src" \
    VITE_MAP_TOKEN=map-test-value \
    VITE_OTHER_TOKEN=other-test-value \
    "$deploy/check-frontend-build.sh" "$tmp/check-dist" >/dev/null
)
pass "build check accepts a bundle that contains the public values"

set +e
missing_public="$(
  unset VITE_API_BASE VITE_MAP_TOKEN
  env \
    FRONTEND_SRC="$frontend_src" \
    VITE_OTHER_TOKEN=other-test-value \
    "$deploy/check-frontend-env.sh" 2>&1
)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "frontend check rejects a missing public value"
else
  pass "frontend check rejects a missing public value"
fi
case "$missing_public" in
  *VITE_MAP_TOKEN*) pass "missing public value names the secret" ;;
  *) fail "missing public value names the secret" ;;
esac
case "$missing_public" in
  *other-test-value*) fail "missing public value printed another config value" ;;
  *) pass "missing public value did not print config values" ;;
esac

set +e
blank_public="$(
  unset VITE_API_BASE
  env \
    FRONTEND_SRC="$frontend_src" \
    VITE_MAP_TOKEN='   ' \
    VITE_OTHER_TOKEN=other-test-value \
    "$deploy/check-frontend-env.sh" 2>&1
)"
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "frontend check rejects a blank public value"
else
  pass "frontend check rejects a blank public value"
fi

bare_dist="$tmp/bare-dist"
mkdir -p "$bare_dist"
printf '%s\n' '<html></html>' > "$bare_dist/index.html"
printf '%s\n' 'no values here' > "$bare_dist/app.js"
set +e
env -u VITE_API_BASE \
  FRONTEND_SRC="$frontend_src" \
  VITE_MAP_TOKEN=map-test-value \
  VITE_OTHER_TOKEN=other-test-value \
  "$deploy/check-frontend-build.sh" "$bare_dist" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "build check rejects a bundle that dropped a public value"
else
  pass "build check rejects a bundle that dropped a public value"
fi

empty_src="$tmp/empty-frontend-src"
empty_dist="$tmp/empty-frontend-dist"
mkdir -p "$empty_src" "$empty_dist"
printf '%s\n' '<html></html>' > "$empty_dist/index.html"
(
  unset VITE_API_BASE
  env FRONTEND_SRC="$empty_src" "$deploy/check-frontend-build.sh" "$empty_dist" >/dev/null
)
pass "build check accepts this site when it reads no public keys"

preview_dist="$tmp/preview-dist"
mkdir -p "$preview_dist"
printf '%s\n' '<html></html>' > "$preview_dist/index.html"
printf '%s\n' 'portal-preview' > "$preview_dist/app.js"
set +e
env -u VITE_API_BASE FRONTEND_SRC="$empty_src" \
  "$deploy/check-frontend-build.sh" "$preview_dist" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "build check rejects a local portal preview"
else
  pass "build check rejects a local portal preview"
fi
real_quiet="$(
  unset VITE_API_BASE
  env FRONTEND_SRC="$root/src" "$deploy/check-frontend-env.sh"
)"
assert_eq "$real_quiet" "Frontend config is set." "the portfolio source reads no public keys"

set +e
env VITE_API_BASE=https://example.test FRONTEND_SRC="$empty_src" \
  "$deploy/check-frontend-build.sh" "$empty_dist" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "build check rejects a set VITE_API_BASE"
else
  pass "build check rejects a set VITE_API_BASE"
fi
set +e
env VITE_API_BASE= FRONTEND_SRC="$empty_src" \
  "$deploy/check-frontend-build.sh" "$empty_dist" >/dev/null 2>&1
status=$?
set -e
if [ "$status" -eq 0 ]; then
  fail "build check rejects an empty VITE_API_BASE"
else
  pass "build check rejects an empty VITE_API_BASE"
fi

if grep -q '/index.html' "$root/public/.htaccess" && grep -q 'RewriteBase /' "$root/public/.htaccess"; then
  pass "site htaccess falls client routes back to index.html"
else
  fail "site htaccess falls client routes back to index.html"
fi
if grep -q 'R=404' "$root/public/.htaccess" && grep -q 'well-known' "$root/public/.htaccess"; then
  pass "site htaccess 404s a missing crawler file"
else
  fail "site htaccess 404s a missing crawler file"
fi
if grep -q 'contact-secrets.php' "$root/api/.htaccess"; then
  pass "API htaccess denies the webhook file"
else
  fail "API htaccess denies the webhook file"
fi

wf="$root/.github/workflows/deploy.yml"
push_branches="$(awk '
  /^  push:$/ { in_push = 1; next }
  in_push && /^  [^ ]/ { in_push = 0 }
  in_push && /^      - / { print }
' "$wf")"
assert_eq "$push_branches" "$(printf '%s\n' '      - develop' '      - main')" "push deploys develop and main"
if grep -Eq '^  (schedule|pull_request|workflow_call):' "$wf"; then
  fail "deploy workflow has no schedule or pull request trigger"
else
  pass "deploy workflow has no schedule or pull request trigger"
fi
if grep -q '^  workflow_dispatch:$' "$wf"; then
  pass "rollback stays on workflow_dispatch"
else
  fail "rollback stays on workflow_dispatch"
fi
if awk '/^  workflow_dispatch:$/,/^permissions:/' "$wf" | grep -Eq '^[[:space:]]*- deploy[[:space:]]*$'; then
  fail "the manual run is not a deploy"
else
  pass "the manual run is not a deploy"
fi
if grep -q 'contents: read' "$wf" && grep -q 'cancel-in-progress: false' "$wf" && grep -q 'timeout-minutes: 30' "$wf"; then
  pass "deploy job is read-only, uncancelled, and limited to 30 minutes"
else
  fail "deploy job is read-only, uncancelled, and limited to 30 minutes"
fi
if grep -q 'deploy-${{' "$wf"; then
  pass "concurrency group is per target"
else
  fail "concurrency group is per target"
fi
confirm_line="$(grep 'CONFIRMATION:' "$wf")"
case "$confirm_line" in
  *"github.event_name == 'push' && github.ref_name == 'main' && 'deploy-production'"*)
    pass "only a push to main supplies the production confirmation"
    ;;
  *) fail "only a push to main supplies the production confirmation" ;;
esac
if grep -q 'runner\.' "$wf"; then
  fail "workflow does not use the runner context"
else
  pass "workflow does not use the runner context"
fi
if grep -q 'RUNNER_TEMP' "$wf" && grep -q 'unset VITE_API_BASE' "$wf" && grep -q 'node-version: 22' "$wf"; then
  pass "build uses Node 22, an unset API base, and RUNNER_TEMP"
else
  fail "build uses Node 22, an unset API base, and RUNNER_TEMP"
fi
if grep -q 'portfolio_deploy' "$wf" && grep -q 'if: always()' "$wf"; then
  pass "the deploy key is removed even when a step fails"
else
  fail "the deploy key is removed even when a step fails"
fi
if grep -Eq 'setup-php|composer install|VITE_FIREBASE|mysqldump|refresh-dev' "$wf"; then
  fail "workflow does not install Composer, Firebase config, or a database copy"
else
  pass "workflow does not install Composer, Firebase config, or a database copy"
fi
if grep -q 'IdentitiesOnly=yes' "$wf" && grep -q 'BatchMode=yes' "$wf" && grep -q 'StrictHostKeyChecking=yes' "$wf"; then
  pass "ssh options stay non-interactive"
else
  fail "ssh options stay non-interactive"
fi

if [ "$failures" -ne 0 ]; then
  echo "$failures check(s) failed." >&2
  exit 1
fi
echo "All deploy checks passed."
