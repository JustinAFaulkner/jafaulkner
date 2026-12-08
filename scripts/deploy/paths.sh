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

# Print the backup path for a live directory.
# A directory whose parent is already outside every deployed root keeps a
# sibling name: jafaulkner becomes jafaulkner-previous.
# A directory inside a deployed root is placed beside the outermost deployed
# directory. Its name is the whole path from that outside parent, with
# slashes turned into hyphens, so two folders both named api stay distinct:
#   jafaulkner/api       -> jafaulkner-api-previous
#   jafaulkner/dev       -> jafaulkner-dev-previous
#   jafaulkner/dev/api   -> jafaulkner-dev-api-previous
previous_for() {
  local live="$1"
  shift
  local name parent candidate cursor rel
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
  while [ "$cursor" != "/" ] && ! path_outside "$cursor" "$@"; do
    cursor="$(dirname_path "$cursor")"
  done
  if [ "$cursor" = "/" ]; then
    rel="${live#/}"
  else
    rel="${live#"$cursor"/}"
  fi
  name="${rel//\//-}-previous"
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
