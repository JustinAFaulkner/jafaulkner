#!/usr/bin/env bash
# Refuse a frontend upload when the build is incomplete.
# This site has no required public key today. If src starts reading one,
# the value must be present in the built JS and must not be empty.
set +x
set -euo pipefail

dist="${1:?frontend dist directory}"

if [ -n "${VITE_API_BASE+x}" ]; then
  echo "VITE_API_BASE must be unset so the site keeps its same-host /api path." >&2
  exit 1
fi

if [ ! -f "$dist/index.html" ]; then
  echo "Frontend build is missing index.html." >&2
  exit 1
fi

if grep -R -q -F -- 'portal-preview' "$dist"; then
  echo "The production build contains the local portal preview." >&2
  exit 1
fi

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
"$script_dir/check-frontend-env.sh" "$dist"

echo "Frontend build is ready."
