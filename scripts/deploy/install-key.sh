#!/usr/bin/env bash
# Write DEPLOY_SSH_KEY to ~/.ssh/portfolio_deploy.
# The key must be a passphrase-free ed25519 private key, full PEM text.
# This script does not print the key.
set +x
set -euo pipefail

if [ -z "${DEPLOY_SSH_KEY:-}" ]; then
  echo "Set the DEPLOY_SSH_KEY repository secret before dispatch." >&2
  exit 1
fi

install -m 700 -d "$HOME/.ssh"
umask 077
python3 - <<'PY'
import os
import pathlib

key = os.environ["DEPLOY_SSH_KEY"]
key = key.replace("\r\n", "\n").replace("\r", "\n")
if "\\n" in key:
    key = key.replace("\\n", "\n")
if not key.endswith("\n"):
    key += "\n"
path = pathlib.Path.home() / ".ssh" / "portfolio_deploy"
path.write_text(key)
path.chmod(0o600)
PY

key_file="$HOME/.ssh/portfolio_deploy"
reject() {
  rm -f "$key_file"
  echo "DEPLOY_SSH_KEY must be a passphrase-free ed25519 private key." >&2
  exit 1
}

if ! grep -q -- '-----BEGIN ' "$key_file" || ! grep -q -- '-----END ' "$key_file"; then
  reject
fi
if grep -q 'ENCRYPTED' "$key_file"; then
  reject
fi

pub="$(ssh-keygen -y -P '' -f "$key_file" 2>/dev/null || true)"
case "$pub" in
  ssh-ed25519\ *) ;;
  *) reject ;;
esac

echo "Deploy key installed."
