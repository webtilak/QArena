#!/usr/bin/env bash
# Run from Git Bash with PostgreSQL clients and GnuPG installed. No plaintext dump on disk.
set -euo pipefail
umask 077
: "${PGHOST:?Set PGHOST}" "${PGUSER:?Set PGUSER}" "${PGDATABASE:?Set PGDATABASE}"
: "${PGPORT:?Set PGPORT}" "${BACKUP_ROOT:?Set BACKUP_ROOT to a private directory outside Git}"
for tool in pg_dump pg_restore gpg sha256sum; do command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }; done
[[ $PGPORT == 5432 ]] || { echo 'Choose the direct connection or session pooler on port 5432.' >&2; exit 1; }
export PGSSLMODE="${PGSSLMODE:-require}"
case "$PGSSLMODE" in require|verify-ca|verify-full) ;; *) echo 'TLS required.' >&2; exit 1;; esac
mkdir -p "$BACKUP_ROOT"
cd "$BACKUP_ROOT"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then echo "Choose a directory outside Git." >&2; exit 1; fi
echo "Target: $PGUSER at $PGHOST / $PGDATABASE"
read -r -p "Confirm the database by typing the exact PGUSER: " target
[[ $target == "$PGUSER" ]] || exit 1
dir=$(mktemp -d "qarena-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
cd "$dir"
file=application.dump.gpg
trap 'rm -f application.partial' EXIT
export GPG_TTY=$(tty)
pg_dump -W --format=custom --schema=public --schema=qa_private |
  gpg --symmetric --cipher-algo AES256 --output application.partial
gpg --decrypt application.partial | pg_restore --list |
  awk '/ TABLE DATA public profiles /{p=1} / SCHEMA - qa_private /{s=1} / TABLE DATA qa_private registration /{r=1}
       END {exit !(p && (!s || r))}'
gpg --decrypt application.partial | pg_restore --file=- > /dev/null
mv application.partial "$file"
sha256sum "$file" > SHA256SUMS
sha256sum -c SHA256SUMS
echo "Verified application archive in $PWD. Supabase Auth and Storage are separate."
