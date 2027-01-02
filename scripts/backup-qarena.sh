#!/usr/bin/env bash
# Git Bash. No plaintext dump on disk. Run without arguments to create a backup.
# Local read-only check: bash scripts/backup-qarena.sh --verify /path/to/backup-directory
set -euo pipefail
umask 077

stop() { echo "STOP - $*" >&2; exit 1; }
for tool in pg_restore gpg sha256sum awk cat git; do
  command -v "$tool" >/dev/null || stop "Missing $tool"
done
GPG_TTY=$(tty) || stop "Use an interactive terminal"
export GPG_TTY
file=application.dump.gpg

# --list can finish after the archive header. Keep the pipe open until GPG
# has finished, including its integrity check. Preserve pg_restore failures.
read_archive() {
  local rc=0
  pg_restore "$@" || rc=$?
  cat >/dev/null || return 1
  return "$rc"
}

check_archive() {
  local archive=$1
  echo "Checking table inventory. Enter the application backup passphrase if prompted."
  if ! gpg --decrypt "$archive" | read_archive --list |
    awk '$1 ~ /^[0-9]+;$/ {
      if ($4=="TABLE" && $5=="DATA" && $6=="public" && $7=="profiles") profiles=1
      if ($4=="SCHEMA" && $5=="-" && $6=="qa_private") private_schema=1
      if ($4=="TABLE" && $5=="DATA" && $6=="qa_private" && $7=="registration") registration=1
    } END {exit !(profiles && (!private_schema || registration))}'; then
    stop "Decryption, table inventory or required section check failed"
  fi
  echo "Reading the full archive locally. Re-enter the same passphrase if prompted."
  if ! gpg --decrypt "$archive" | read_archive --exit-on-error --file=- >/dev/null; then
    stop "Full archive read failed"
  fi
  echo "PASS - Application inventory and full archive read"
}

# This path accepts a directory containing a single or paired checksum file.
# Only the application archive is read. No database or restore target is used.
if [[ $# -gt 0 ]]; then
  [[ $# == 2 && $1 == --verify && -n $2 ]] || stop "Usage: $0 [--verify BACKUP_DIRECTORY]"
  cd -P -- "$2"
  [[ -s $file && -s SHA256SUMS ]] || stop "Missing archive or checksum"
  expected=$(awk -v f="$file" '{sub(/\r$/, "")} $2==f || $2=="*"f {print $1}' SHA256SUMS)
  [[ $expected =~ ^[0-9a-fA-F]{64}$ ]] || stop "Expected one application checksum"
  printf '%s *%s\n' "$expected" "$file" | sha256sum -c -
  check_archive "$file"
  printf '%s *%s\n' "$expected" "$file" | sha256sum -c -
  echo "PASS - Read-only local application check. No database restore or Auth test."
  exit 0
fi

command -v pg_dump >/dev/null || stop "Missing pg_dump"
: "${PGHOST:?Set PGHOST}" "${PGUSER:?Set PGUSER}" "${PGDATABASE:?Set PGDATABASE}"
: "${PGPORT:?Set PGPORT}" "${BACKUP_ROOT:?Set BACKUP_ROOT to a private directory outside Git}"
[[ $PGPORT == 5432 ]] || stop "Choose the direct connection or session pooler on port 5432."
export PGSSLMODE="${PGSSLMODE:-require}"
case "$PGSSLMODE" in require|verify-ca|verify-full) ;; *) stop "TLS required";; esac
mkdir -p -- "$BACKUP_ROOT"
cd -P -- "$BACKUP_ROOT"
if git rev-parse --git-dir >/dev/null 2>&1; then stop "Choose a directory outside Git"; fi
echo "Target: $PGUSER at $PGHOST / $PGDATABASE"
read -r -p "Confirm the database by typing the exact PGUSER: " target
[[ $target == "$PGUSER" ]] || stop "Target mismatch"
dir=$(mktemp -d "qarena-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
cd "$dir"
echo "New folder: $PWD"
trap 'rm -f -- application.partial' EXIT
if ! pg_dump -W --format=custom --schema=public --schema=qa_private |
  gpg --symmetric --cipher-algo AES256 --output application.partial; then
  stop "Dump or encryption failed"
fi
[[ -s application.partial ]] || stop "Empty encrypted archive"
mv application.partial application.unverified.gpg
echo "If verification fails, the encrypted candidate stays marked unverified."
check_archive application.unverified.gpg
mv application.unverified.gpg "$file"
sha256sum "$file" > SHA256SUMS
sha256sum -c SHA256SUMS
echo "Verified application archive in $PWD. Supabase Auth and Storage are separate."
