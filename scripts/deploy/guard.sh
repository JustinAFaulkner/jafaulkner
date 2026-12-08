#!/usr/bin/env bash
# Check a manual or push deploy before any build or upload.
# Writes the chosen remote paths and their previous-copy paths.
# Does not print secret values.
set +x
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$script_dir/paths.sh"

fail() {
  echo "deploy guard: $*" >&2
  exit 1
}

require_set() {
  local name="$1"
  if [ -z "${!name:-}" ]; then
    fail "Set the ${name} repository secret before dispatch."
  fi
}

validate_path() {
  local name="$1"
  local path="$2"
  if [ -z "$path" ]; then
    fail "Set the ${name} repository secret before dispatch."
  fi
  case "$path" in
    /*) ;;
    *) fail "${name} must be an absolute remote path." ;;
  esac
  if [ "$path" = "/" ]; then
    fail "${name} must not be the filesystem root."
  fi
  case "$path" in
    *..*) fail "${name} must not contain .." ;;
    *$'\n'*|*$'\r'*) fail "${name} must be a single line." ;;
    */secrets|*/secrets/*)
      fail "${name} must not be a secrets directory."
      ;;
  esac
  if ! printf '%s' "$path" | grep -Eq '^[A-Za-z0-9._/-]+$'; then
    fail "${name} may contain only letters, digits, and . _ / -"
  fi
  case "$path" in
    *CHANGE_ME*|*REPLACE_ME*|*PLACEHOLDER*|*placeholder*|*TODO*)
      fail "${name} is still a placeholder."
      ;;
  esac
}

validate_host() {
  local host="$1"
  if ! printf '%s' "$host" | grep -Eq '^[A-Za-z0-9.-]+$'; then
    fail "DEPLOY_HOST must be a hostname."
  fi
  case "$host" in
    -*|*.|.*|*..*) fail "DEPLOY_HOST must be a hostname." ;;
  esac
}

validate_user() {
  local user="$1"
  if ! printf '%s' "$user" | grep -Eq '^[A-Za-z0-9._-]+$'; then
    fail "DEPLOY_USER must be a username."
  fi
}

read_previous() {
  local live="$1"
  local result
  if ! result="$(previous_for "$live" "$DEV_SITE" "$DEV_API" "$PROD_SITE" "$PROD_API")"; then
    return 1
  fi
  if [ -z "$result" ]; then
    return 1
  fi
  printf '%s' "$result"
}

TARGET="${TARGET:-}"
CONFIRMATION="${CONFIRMATION:-}"

case "$TARGET" in
  dev|production) ;;
  *) fail "Target must be dev or production." ;;
esac

if [ "$TARGET" = "production" ] && [ "$CONFIRMATION" != "deploy-production" ]; then
  fail "Production requires the confirmation field to be exactly deploy-production."
fi

require_set DEPLOY_HOST
require_set DEPLOY_USER
require_set DEPLOY_SSH_KEY
validate_host "$DEPLOY_HOST"
validate_user "$DEPLOY_USER"

SSH_PORT="${DEPLOY_SSH_PORT:-}"
if [ -z "$SSH_PORT" ]; then
  SSH_PORT=22
fi
if ! printf '%s' "$SSH_PORT" | grep -Eq '^[0-9]+$'; then
  fail "DEPLOY_SSH_PORT must be a port number."
fi
SSH_PORT=$((10#$SSH_PORT))
if [ "$SSH_PORT" -lt 1 ] || [ "$SSH_PORT" -gt 65535 ]; then
  fail "DEPLOY_SSH_PORT must be a port number."
fi

require_set DEPLOY_DEV_SITE_PATH
require_set DEPLOY_DEV_API_PATH
require_set DEPLOY_PROD_SITE_PATH
require_set DEPLOY_PROD_API_PATH

DEV_SITE="$(normalize_path "$DEPLOY_DEV_SITE_PATH")"
DEV_API="$(normalize_path "$DEPLOY_DEV_API_PATH")"
PROD_SITE="$(normalize_path "$DEPLOY_PROD_SITE_PATH")"
PROD_API="$(normalize_path "$DEPLOY_PROD_API_PATH")"

validate_path DEPLOY_DEV_SITE_PATH "$DEV_SITE"
validate_path DEPLOY_DEV_API_PATH "$DEV_API"
validate_path DEPLOY_PROD_SITE_PATH "$PROD_SITE"
validate_path DEPLOY_PROD_API_PATH "$PROD_API"

if [ "$DEV_SITE" = "$DEV_API" ]; then
  fail "DEPLOY_DEV_SITE_PATH and DEPLOY_DEV_API_PATH must be different directories."
fi
if [ "$PROD_SITE" = "$PROD_API" ]; then
  fail "DEPLOY_PROD_SITE_PATH and DEPLOY_PROD_API_PATH must be different directories."
fi
if [ "$PROD_SITE" = "$DEV_SITE" ]; then
  fail "DEPLOY_DEV_SITE_PATH and DEPLOY_PROD_SITE_PATH must be different directories."
fi
if [ "$PROD_API" = "$DEV_API" ]; then
  fail "DEPLOY_DEV_API_PATH and DEPLOY_PROD_API_PATH must be different directories."
fi
if [ "$PROD_SITE" = "$DEV_API" ] || [ "$PROD_API" = "$DEV_SITE" ]; then
  fail "A site path must not be the other target's API path."
fi

if [ -z "${GUARD_OUT_DIR:-}" ]; then
  fail "GUARD_OUT_DIR is not set."
fi

if ! DEV_SITE_PREV="$(read_previous "$DEV_SITE")" \
  || ! DEV_API_PREV="$(read_previous "$DEV_API")" \
  || ! PROD_SITE_PREV="$(read_previous "$PROD_SITE")" \
  || ! PROD_API_PREV="$(read_previous "$PROD_API")"; then
  fail "The previous-copy path would sit inside a deployed directory. No upload was started."
fi

prevs=("$DEV_SITE_PREV" "$DEV_API_PREV" "$PROD_SITE_PREV" "$PROD_API_PREV")
for previous in "${prevs[@]}"; do
  if path_under "$previous" "$DEV_SITE" || path_under "$previous" "$DEV_API" \
    || path_under "$previous" "$PROD_SITE" || path_under "$previous" "$PROD_API"; then
    fail "The previous-copy path would sit inside a deployed directory. No upload was started."
  fi
done
i=0
for left in "${prevs[@]}"; do
  j=0
  for right in "${prevs[@]}"; do
    if [ "$i" -lt "$j" ] && [ "$left" = "$right" ]; then
      fail "The previous-copy paths collide. No upload was started."
    fi
    j=$((j + 1))
  done
  i=$((i + 1))
done

if [ "$TARGET" = "dev" ]; then
  SITE_PATH="$DEV_SITE"
  API_PATH="$DEV_API"
  SITE_PREVIOUS="$DEV_SITE_PREV"
  API_PREVIOUS="$DEV_API_PREV"
else
  SITE_PATH="$PROD_SITE"
  API_PATH="$PROD_API"
  SITE_PREVIOUS="$PROD_SITE_PREV"
  API_PREVIOUS="$PROD_API_PREV"
fi

mkdir -p "$GUARD_OUT_DIR"
chmod 700 "$GUARD_OUT_DIR"
umask 077
printf '%s\n' "$SITE_PATH" > "$GUARD_OUT_DIR/site_path"
printf '%s\n' "$API_PATH" > "$GUARD_OUT_DIR/api_path"
printf '%s\n' "$SITE_PREVIOUS" > "$GUARD_OUT_DIR/site_previous"
printf '%s\n' "$API_PREVIOUS" > "$GUARD_OUT_DIR/api_previous"
printf '%s\n' "$SSH_PORT" > "$GUARD_OUT_DIR/ssh_port"
echo "deploy guard: ${TARGET} paths accepted."
