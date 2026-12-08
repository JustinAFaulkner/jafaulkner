#!/usr/bin/env bash
# Require the public env names this site's source actually reads.
# VITE_API_BASE must stay unset. This script does not print secret values.
# Optional argument: a built dist directory. Each value must appear in that tree.
set +x
set -euo pipefail

if [ -n "${VITE_API_BASE+x}" ]; then
  echo "VITE_API_BASE must be unset so the site keeps its same-host /api path." >&2
  exit 1
fi

src="${FRONTEND_SRC:-src}"
required=()
if [ -d "$src" ]; then
  names="$(grep -RhoE 'import\.meta\.env\.VITE_[A-Za-z0-9_]+' "$src" 2>/dev/null | sort -u || true)"
  if [ -n "$names" ]; then
    while IFS= read -r match; do
      [ -n "$match" ] || continue
      name="${match##*.}"
      if [ "$name" = "VITE_API_BASE" ]; then
        continue
      fi
      required+=("$name")
    done <<< "$names"
  fi
fi

dist="${1:-}"
for name in "${required[@]}"; do
  value="${!name:-}"
  if [ -z "${value//[[:space:]]/}" ]; then
    echo "Set the ${name} repository secret and pass it only to the build step. No files were uploaded." >&2
    exit 1
  fi
  if [ -n "$dist" ] && ! grep -R -q -F -- "$value" "$dist"; then
    echo "${name} was not included in the frontend build. No files were uploaded." >&2
    exit 1
  fi
done

echo "Frontend config is set."
