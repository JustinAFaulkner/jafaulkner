#!/usr/bin/env bash
# Copy the API into a temp directory.
# contact.php sends the contact form. mcp.php is a read-only profile server.
# portal.php is the client portal. It reads extra keys from contact-secrets.php.
# Neither file has a Composer project or a vendor tree.
# contact-secrets.php stays on the server and is never staged.
set +x
set -euo pipefail

src="${1:?api source directory}"
dest="${2:?staging directory}"
src="$(cd "$src" && pwd)"

tmp_root="${TMPDIR:-/tmp}"
case "$dest" in
  "$tmp_root"/*|/tmp/*|/var/tmp/*) ;;
  *)
    if [ -n "${RUNNER_TEMP:-}" ] && [[ "$dest" == "$RUNNER_TEMP"/* ]]; then
      :
    else
      echo "Refusing to stage outside a temp directory." >&2
      exit 1
    fi
    ;;
esac

rm -rf "$dest"
mkdir -p "$dest"

rsync -a \
  --exclude '/vendor/' \
  --exclude '/tests/' \
  --exclude '/Tests/' \
  --exclude '/test/' \
  --exclude '/tools/' \
  --exclude '/schema/' \
  --exclude '/secrets/' \
  --exclude '/logs/' \
  --exclude '/cache/' \
  --exclude '/uploads/' \
  --exclude '/sync-logs/' \
  --exclude '/.github/' \
  --exclude '/.git/' \
  --exclude 'contact-secrets.php' \
  --exclude 'contact-secrets.example.php' \
  --exclude 'config.local.php' \
  --exclude 'firebase-service-account.json' \
  --exclude '.env' \
  --exclude '*.log' \
  --exclude 'error_log' \
  "$src/" "$dest/"

if find "$dest" \( -name 'contact-secrets.php' -o -name 'config.local.php' -o -name 'firebase-service-account.json' \) -print -quit | grep -q .; then
  echo "Refusing to stage contact-secrets.php or other secret files." >&2
  exit 1
fi
if find "$dest" -type d \( -name '.github' -o -name tests -o -name Tests -o -name test \) -print -quit | grep -q .; then
  echo "Refusing to stage tests or .github directories." >&2
  exit 1
fi

echo "API runtime staged."
