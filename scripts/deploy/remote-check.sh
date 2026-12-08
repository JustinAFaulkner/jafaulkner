#!/usr/bin/env bash
# Remote checks that do not print paths or file contents.
# Usage:
#   remote-check.sh rsync
#   remote-check.sh secrets-before <api-path-file>
#   remote-check.sh secrets-after <api-path-file>
set +x
set -euo pipefail

mode="${1:?mode}"

remote_exec() {
  local command="$1"
  if [ -z "${DEPLOY_RSH:-}" ]; then
    bash -c "$command"
    return
  fi
  if [ -z "${DEPLOY_REMOTE_PREFIX:-}" ]; then
    echo "DEPLOY_REMOTE_PREFIX is not set." >&2
    exit 1
  fi
  # DEPLOY_RSH is a fixed ssh option string set by the workflow, or a fake in tests.
  # shellcheck disable=SC2086
  $DEPLOY_RSH "$DEPLOY_REMOTE_PREFIX" "$command"
}

read_path() {
  local file="$1"
  if [ ! -f "$file" ]; then
    echo "Remote path file is missing." >&2
    exit 1
  fi
  local path
  path="$(head -n 1 "$file" | tr -d '\r')"
  if [ -z "$path" ]; then
    echo "Remote path file is empty." >&2
    exit 1
  fi
  printf '%s' "$path"
}

case "$mode" in
  rsync)
    if ! remote_exec "command -v rsync >/dev/null 2>&1"; then
      echo "The remote host does not have rsync. No upload was started." >&2
      exit 1
    fi
    echo "Remote rsync is available."
    ;;
  secrets-before|secrets-after)
    api_path="$(read_path "${2:?api path file}")"
    secret_q="$(printf '%q' "$api_path/contact-secrets.php")"
    if ! remote_exec "test -f $secret_q"; then
      if [ "$mode" = "secrets-before" ]; then
        echo "Remote API secrets are not in place. contact-secrets.php must already exist. No files were changed." >&2
      else
        echo "Remote API secrets are missing after upload. contact-secrets.php was expected to remain." >&2
      fi
      exit 1
    fi
    if [ "$mode" = "secrets-before" ]; then
      echo "Remote API secrets are present."
    else
      echo "Remote API secrets are still present."
    fi
    ;;
  *)
    echo "Unknown remote check." >&2
    exit 1
    ;;
esac
