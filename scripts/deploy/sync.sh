#!/usr/bin/env bash
# Upload, snapshot, or roll back with rsync.
# The workflow sets DEPLOY_RSH and DEPLOY_REMOTE_PREFIX=user@host.
# Local tests leave DEPLOY_RSH unset and pass local directories.
#
#   sync.sh api <staging-dir> <api-path> <htaccess-source-dir>
#   sync.sh frontend <dist-dir> <site-path>
#   sync.sh snapshot --site <path> --api <path>
#   sync.sh snapshot --guard-dir <dir>
#   sync.sh rollback --site <path> --api <path>
#   sync.sh rollback --guard-dir <dir>
#
# Never uploads or deletes contact-secrets.php.
set +x
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$script_dir/paths.sh"

fail() {
  echo "deploy sync: $*" >&2
  exit 1
}

q() {
  printf '%q' "$1"
}

remote_exec() {
  local command="$1"
  if [ -z "${DEPLOY_RSH:-}" ]; then
    bash -c "$command"
    return
  fi
  if [ -z "${DEPLOY_REMOTE_PREFIX:-}" ]; then
    fail "DEPLOY_REMOTE_PREFIX is not set."
  fi
  # shellcheck disable=SC2086
  $DEPLOY_RSH "$DEPLOY_REMOTE_PREFIX" "$command"
}

remote_rsync() {
  local cmd="rsync"
  local arg
  for arg in "$@"; do
    cmd+=" $(printf '%q' "$arg")"
  done
  remote_exec "$cmd"
}

rsync_to() {
  if [ -n "${DEPLOY_RSH:-}" ]; then
    rsync -az -e "$DEPLOY_RSH" "$@"
  else
    rsync -a "$@"
  fi
}

remote_spec() {
  local path="$1"
  if [ -n "${DEPLOY_REMOTE_PREFIX:-}" ]; then
    printf '%s:%s' "$DEPLOY_REMOTE_PREFIX" "$path"
  else
    printf '%s' "$path"
  fi
}

remote_isdir() {
  remote_exec "test -d $(q "$1")"
}

secrets_present() {
  local api="$1"
  remote_exec "test -f $(q "$api/contact-secrets.php")"
}

require_secrets() {
  local api="$1"
  local when="${2:-before}"
  if secrets_present "$api"; then
    return 0
  fi
  if [ "$when" = "after" ]; then
    fail "Remote API secrets are missing after upload. contact-secrets.php was expected to remain."
  fi
  fail "Remote API secrets are not in place. contact-secrets.php must already exist. No files were changed."
}

refuse_secret_names() {
  local root="$1"
  if find "$root" \( -name 'contact-secrets.php' -o -name 'config.local.php' -o -name 'firebase-service-account.json' \) -print -quit | grep -q .; then
    fail "Refusing to upload contact-secrets.php or other secret files."
  fi
  if find "$root" -type d \( -name '.github' -o -name tests -o -name Tests -o -name test \) -print -quit | grep -q .; then
    fail "Refusing to upload tests or .github directories."
  fi
}

PROTECT=(
  --filter 'protect secrets/'
  --filter 'protect secrets/***'
  --filter 'protect contact-secrets.php'
  --filter 'protect config.local.php'
  --filter 'protect firebase-service-account.json'
  --filter 'protect uploads/'
  --filter 'protect uploads/***'
  --filter 'protect cache/'
  --filter 'protect cache/***'
  --filter 'protect logs/'
  --filter 'protect logs/***'
  --filter 'protect sync-logs/'
  --filter 'protect sync-logs/***'
  --filter 'protect *.log'
  --filter 'protect error_log'
)
EXCLUDE=(
  --exclude 'secrets/'
  --exclude 'secrets/***'
  --exclude '.github/'
  --exclude '.github/***'
  --exclude 'tests/'
  --exclude 'tests/***'
  --exclude 'Tests/'
  --exclude 'Tests/***'
  --exclude 'test/'
  --exclude 'test/***'
  --exclude 'uploads/'
  --exclude 'uploads/***'
  --exclude 'cache/'
  --exclude 'cache/***'
  --exclude 'logs/'
  --exclude 'logs/***'
  --exclude 'sync-logs/'
  --exclude 'sync-logs/***'
  --exclude 'schema/'
  --exclude 'tools/'
  --exclude '.git/'
  --exclude '.env'
  --exclude '*.log'
  --exclude 'error_log'
  --exclude 'contact-secrets.php'
  --exclude 'contact-secrets.example.php'
  --exclude 'config.local.php'
  --exclude 'firebase-service-account.json'
)

API_ROOT_FILES=(.htaccess contact.php mcp.php portal.php)

load_roots() {
  ROOTS=()
  local name value
  for name in DEPLOY_DEV_SITE_PATH DEPLOY_DEV_API_PATH DEPLOY_PROD_SITE_PATH DEPLOY_PROD_API_PATH; do
    value="${!name:-}"
    if [ -z "$value" ]; then
      fail "Set the ${name} repository secret before dispatch."
    fi
    ROOTS+=("$(normalize_path "$value")")
  done
}

assert_backup_paths() {
  local path
  for path in "$@"; do
    if ! path_ok "$path" "${ROOTS[@]}"; then
      fail "The previous-copy path would sit inside a deployed directory. No upload was started."
    fi
  done
}

site_excludes_for() {
  local site="$1"
  local root rel
  SITE_EXCLUDES=(
    --exclude 'resources/'
    --exclude 'resources/***'
    --exclude 'secrets/'
    --exclude 'secrets/***'
    --exclude 'api/'
    --exclude 'api/***'
    --exclude 'api-dev/'
    --exclude 'api-dev/***'
    --exclude 'contact-secrets.php'
    --exclude 'config.local.php'
    --exclude 'firebase-service-account.json'
  )
  for root in "${ROOTS[@]}"; do
    if [ "$root" != "$site" ] && path_under "$root" "$site"; then
      rel="${root#"$site"/}"
      SITE_EXCLUDES+=(--exclude "${rel}/" --exclude "${rel}/***")
    fi
  done
}

sync_api() {
  local src="${1%/}"
  local api_path="${2%/}"
  local htaccess_src="${3%/}"
  refuse_secret_names "$src"
  require_secrets "$api_path" before
  if ! remote_isdir "$api_path"; then
    fail "The remote site or API directory is not available. No upload was started."
  fi

  local rel parent
  for rel in "${API_ROOT_FILES[@]}"; do
    if [ ! -f "$src/$rel" ]; then
      fail "Staged API is missing ${rel}. No files were changed."
    fi
  done

  for rel in cache/.htaccess logs/.htaccess uploads/.htaccess sync-logs/.htaccess; do
    if [ ! -f "$htaccess_src/$rel" ]; then
      continue
    fi
    parent="$(dirname "$rel")"
    remote_exec "mkdir -p -- $(q "$api_path/$parent")"
    rsync_to "$htaccess_src/$rel" "$(remote_spec "$api_path/$rel")"
  done

  # Copy the root files by name. This does not delete anything else in the API directory.
  for rel in "${API_ROOT_FILES[@]}"; do
    rsync_to "$src/$rel" "$(remote_spec "$api_path/$rel")"
  done

  local dir
  for dir in endpoints models utils lib vendor; do
    if [ ! -d "$src/$dir" ]; then
      continue
    fi
    remote_exec "mkdir -p -- $(q "$api_path/$dir")"
    local -a delete_flags=(--delete)
    if [ "$dir" = "vendor" ]; then
      delete_flags+=(--delete-excluded)
    fi
    rsync_to \
      "${delete_flags[@]}" \
      "${PROTECT[@]}" \
      "${EXCLUDE[@]}" \
      "$src/$dir/" "$(remote_spec "$api_path/$dir")/"
  done
  require_secrets "$api_path" after
  for rel in "${API_ROOT_FILES[@]}"; do
    if ! remote_exec "test -f $(q "$api_path/$rel")"; then
      fail "API upload finished without ${rel} on the server."
    fi
  done
  echo "API runtime uploaded."
}

sync_frontend() {
  local dist="${1%/}"
  local site_path="${2%/}"
  if [ ! -f "$dist/index.html" ]; then
    fail "Frontend build is missing index.html."
  fi
  refuse_secret_names "$dist"
  if ! remote_isdir "$site_path"; then
    fail "The remote site or API directory is not available. No upload was started."
  fi
  # No --delete on the site root. Nested API and media directories stay.
  rsync_to \
    --exclude 'secrets/' \
    --exclude 'secrets/***' \
    --exclude '.github/' \
    --exclude '.github/***' \
    --exclude 'api/' \
    --exclude 'api/***' \
    --exclude 'api-dev/' \
    --exclude 'api-dev/***' \
    --exclude 'resources/' \
    --exclude 'resources/***' \
    --exclude 'contact-secrets.php' \
    --exclude 'config.local.php' \
    --exclude 'firebase-service-account.json' \
    --filter 'protect secrets/' \
    --filter 'protect secrets/***' \
    --filter 'protect api/' \
    --filter 'protect api/***' \
    --filter 'protect api-dev/' \
    --filter 'protect api-dev/***' \
    --filter 'protect resources/' \
    --filter 'protect resources/***' \
    --filter 'protect contact-secrets.php' \
    --filter 'protect config.local.php' \
    --filter 'protect firebase-service-account.json' \
    "$dist/" "$(remote_spec "$site_path")/"

  if [ -d "$dist/assets" ]; then
    remote_exec "mkdir -p -- $(q "$site_path/assets")"
    rsync_to --delete \
      --filter 'protect secrets/' \
      --filter 'protect secrets/***' \
      --filter 'protect contact-secrets.php' \
      --filter 'protect config.local.php' \
      --filter 'protect firebase-service-account.json' \
      --exclude 'contact-secrets.php' \
      --exclude 'config.local.php' \
      --exclude 'firebase-service-account.json' \
      "$dist/assets/" "$(remote_spec "$site_path/assets")/"
  fi
  echo "Frontend build uploaded."
}

read_chosen() {
  local guard_dir="$1"
  SITE="$(head -n 1 "$guard_dir/site_path" | tr -d '\r')"
  API="$(head -n 1 "$guard_dir/api_path" | tr -d '\r')"
  SITE="$(normalize_path "$SITE")"
  API="$(normalize_path "$API")"
}

stage_copy() {
  local live="$1"
  local staging="$2"
  shift 2
  assert_backup_paths "$staging"
  remote_exec "rm -rf $(q "$staging") && mkdir -p -- $(q "$staging")"
  remote_rsync -a "$@" "$live/" "$staging/"
}

move_aside() {
  local final="$1"
  local old="${final}-old"
  assert_backup_paths "$final" "$old"
  remote_exec "rm -rf $(q "$old")"
  if remote_exec "test -e $(q "$final")"; then
    remote_exec "mv $(q "$final") $(q "$old")"
  fi
}

move_in() {
  local staging="$1"
  local final="$2"
  remote_exec "mv $(q "$staging") $(q "$final")"
}

restore_aside() {
  local final="$1"
  local old="${final}-old"
  if remote_exec "test -e $(q "$old")"; then
    remote_exec "rm -rf $(q "$final")" || true
    remote_exec "mv $(q "$old") $(q "$final")" || true
  fi
}

discard_aside() {
  local final="$1"
  remote_exec "rm -rf $(q "${final}-old")" || true
}

snapshot_trees() {
  local site="$1"
  local api="$2"
  load_roots
  local site_prev api_prev
  if ! site_prev="$(previous_for "$site" "${ROOTS[@]}")"; then
    fail "The previous-copy path would sit inside a deployed directory. No upload was started."
  fi
  if ! api_prev="$(previous_for "$api" "${ROOTS[@]}")"; then
    fail "The previous-copy path would sit inside a deployed directory. No upload was started."
  fi
  if [ "$site_prev" = "$api_prev" ]; then
    fail "The previous-copy paths collide. No upload was started."
  fi
  assert_backup_paths "$site_prev" "$api_prev" "${site_prev}-new" "${api_prev}-new" "${site_prev}-old" "${api_prev}-old"
  require_secrets "$api" before
  if ! remote_isdir "$site" || ! remote_isdir "$api"; then
    fail "The remote site or API directory is not available. No upload was started."
  fi
  site_excludes_for "$site"
  local -a api_excludes=(
    --exclude 'secrets/'
    --exclude 'secrets/***'
    --exclude 'uploads/'
    --exclude 'uploads/***'
    --exclude 'cache/'
    --exclude 'cache/***'
    --exclude 'logs/'
    --exclude 'logs/***'
    --exclude 'sync-logs/'
    --exclude 'sync-logs/***'
    --exclude 'contact-secrets.php'
    --exclude 'config.local.php'
    --exclude 'firebase-service-account.json'
    --exclude '*.log'
    --exclude 'error_log'
  )
  stage_copy "$site" "${site_prev}-new" "${SITE_EXCLUDES[@]}"
  stage_copy "$api" "${api_prev}-new" "${api_excludes[@]}"
  move_aside "$site_prev"
  if ! move_in "${site_prev}-new" "$site_prev"; then
    restore_aside "$site_prev"
    remote_exec "rm -rf $(q "${api_prev}-new")" || true
    fail "Could not save the previous copy. No upload was started."
  fi
  move_aside "$api_prev"
  if ! move_in "${api_prev}-new" "$api_prev"; then
    restore_aside "$api_prev"
    restore_aside "$site_prev"
    fail "Could not save the previous copy. No upload was started."
  fi
  discard_aside "$site_prev"
  discard_aside "$api_prev"
  echo "Previous copy saved."
}

rollback_trees() {
  local site="$1"
  local api="$2"
  load_roots
  local site_prev api_prev
  if ! site_prev="$(previous_for "$site" "${ROOTS[@]}")"; then
    fail "The previous-copy path would sit inside a deployed directory. No files were changed."
  fi
  if ! api_prev="$(previous_for "$api" "${ROOTS[@]}")"; then
    fail "The previous-copy path would sit inside a deployed directory. No files were changed."
  fi
  require_secrets "$api" before
  if ! remote_isdir "$site_prev" || ! remote_isdir "$api_prev"; then
    fail "No previous deploy is available. No files were changed."
  fi
  if ! remote_isdir "$site" || ! remote_isdir "$api"; then
    fail "The remote site or API directory is not available. No files were changed."
  fi
  site_excludes_for "$site"
  # -I replaces same-size files. A rollback must restore bytes, not skip on mtime.
  remote_rsync -aI "${SITE_EXCLUDES[@]}" "$site_prev/" "$site/"
  if remote_isdir "$site_prev/assets"; then
    remote_exec "mkdir -p -- $(q "$site/assets")"
    remote_rsync -aI --delete \
      --filter 'protect contact-secrets.php' \
      --filter 'protect config.local.php' \
      --filter 'protect firebase-service-account.json' \
      --exclude 'contact-secrets.php' \
      --exclude 'config.local.php' \
      --exclude 'firebase-service-account.json' \
      "$site_prev/assets/" "$site/assets/"
  fi
  local rel
  local -a api_root_includes=()
  for rel in "${API_ROOT_FILES[@]}"; do
    api_root_includes+=(--include "$rel")
  done
  remote_rsync -aI \
    "${api_root_includes[@]}" \
    --exclude '*' \
    "$api_prev/" "$api/"
  local dir
  for dir in endpoints models utils lib vendor; do
    if ! remote_isdir "$api_prev/$dir"; then
      continue
    fi
    remote_exec "mkdir -p -- $(q "$api/$dir")"
    remote_rsync -aI --delete \
      "${PROTECT[@]}" \
      "${EXCLUDE[@]}" \
      "$api_prev/$dir/" "$api/$dir/"
  done
  require_secrets "$api" after
  echo "Rollback finished."
}

parse_tree_args() {
  SITE=""
  API=""
  local guard_dir=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --site)
        SITE="$(normalize_path "${2:?}")"
        shift 2
        ;;
      --api)
        API="$(normalize_path "${2:?}")"
        shift 2
        ;;
      --guard-dir)
        guard_dir="${2:?}"
        shift 2
        ;;
      *)
        fail "Unknown option."
        ;;
    esac
  done
  if [ -n "$guard_dir" ]; then
    read_chosen "$guard_dir"
  fi
  if [ -z "$SITE" ] || [ -z "$API" ]; then
    fail "The remote site or API directory is not available. No upload was started."
  fi
}

resolve_arg() {
  local value="$1"
  if [[ "$value" == @* ]]; then
    head -n 1 "${value#@}" | tr -d '\r'
  else
    printf '%s' "$value"
  fi
}

mode="${1:?mode}"
shift
case "$mode" in
  api)
    sync_api "${1:?staging dir}" "$(resolve_arg "${2:?api path}")" "${3:?htaccess source}"
    ;;
  frontend)
    sync_frontend "${1:?dist dir}" "$(resolve_arg "${2:?site path}")"
    ;;
  snapshot)
    parse_tree_args "$@"
    snapshot_trees "$SITE" "$API"
    ;;
  rollback)
    parse_tree_args "$@"
    rollback_trees "$SITE" "$API"
    ;;
  *)
    fail "Mode must be api, frontend, snapshot, or rollback."
    ;;
esac
