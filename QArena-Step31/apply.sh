#!/usr/bin/env bash
set -eu
folder="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
for patch in "$folder/from30.patch" "$folder/from29.patch" "$folder/from28.patch" "$folder/from27.patch" "$folder/from26.patch" "$folder/from25.patch" "$folder/from24.patch"; do
  if git apply --check "$patch" 2>/dev/null; then
    git apply "$patch"
    echo "QArena Step 31 applied using ${patch##*/}"
    git status --short -- frontend/src frontend/public frontend/index.html
    exit 0
  fi
done
if git apply -R --check "$folder/from30.patch" 2>/dev/null; then
  echo "Step 31 is already installed."
  exit 0
fi
echo "No matching version found. Nothing changed. Check local edits to the loading components or frontend files."
exit 1
