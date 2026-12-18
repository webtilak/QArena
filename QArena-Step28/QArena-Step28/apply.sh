#!/usr/bin/env bash
set -eu
folder="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
for patch in "$folder/from27.patch" "$folder/from26.patch" "$folder/from25.patch" "$folder/from24.patch"; do
  if git apply --check "$patch" 2>/dev/null; then
    git apply "$patch"
    echo "QArena Step 28 applied using ${patch##*/}"
    git status --short -- frontend/src
    exit 0
  fi
done
if git apply -R --check "$folder/from24.patch" 2>/dev/null; then
  echo "Step 28 is already installed."
  exit 0
fi
echo "No matching version found. Nothing changed. Check local edits to the landing page, cards or index.css."
exit 1
