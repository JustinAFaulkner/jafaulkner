# Shared remote-path checks. Sourced by guard.sh and sync.sh.
# shellcheck shell=bash

normalize_path() {
  local path="$1"
  while [ "${path%/}" != "$path" ]; do
    path="${path%/}"
  done
  printf '%s' "$path"
}

dirname_path() {
  local path="${1%/}"
  local parent="${path%/*}"
  if [ -z "$parent" ]; then
    printf '/'
  else
    printf '%s' "$parent"
  fi
}

basename_path() {
  local path="${1%/}"
  printf '%s' "${path##*/}"
}

path_under() {
  local path="$1"
  local root="$2"
  [ "$path" = "$root" ] || [[ "$path" == "$root"/* ]]
}

path_outside() {
  local path="$1"
  shift
  local root
  for root in "$@"; do
    if path_under "$path" "$root"; then
      return 1
    fi
  done
  return 0
}

path_ok() {
  local candidate="$1"
  shift
  local root
  for root in "$@"; do
    if path_under "$candidate" "$root" || path_under "$root" "$candidate"; then
      return 1
    fi
  done
  return 0
}

# Print the sibling backup path for a live directory.
# A nested directory is placed next to the outermost deployed directory
# so the copy is not publicly served. Its name keeps that outer folder,
# so jafaulkner/dev becomes jafaulkner-dev-previous beside jafaulkner
# and does not share dev-previous with another site on the same host.
previous_for() {
  local live="$1"
  shift
  local name parent candidate cursor exited prefix
  name="$(basename_path "$live")-previous"
  parent="$(dirname_path "$live")"
  if [ "$parent" = "/" ]; then
    candidate="/$name"
  else
    candidate="$parent/$name"
  fi
  if path_ok "$candidate" "$@"; then
    printf '%s' "$candidate"
    return 0
  fi
  cursor="$parent"
  exited=""
  while [ "$cursor" != "/" ] && ! path_outside "$cursor" "$@"; do
    exited="$cursor"
    cursor="$(dirname_path "$cursor")"
  done
  if [ -n "$exited" ]; then
    prefix="$(basename_path "$exited")"
    name="${prefix}-${name}"
  fi
  if [ "$cursor" = "/" ]; then
    candidate="/$name"
  else
    candidate="$cursor/$name"
  fi
  if ! path_ok "$candidate" "$@"; then
    return 1
  fi
  printf '%s' "$candidate"
}
