#!/usr/bin/env bash
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
if git apply --reverse --check "$dir/from42.patch" 2>/dev/null; then
  echo 'Step 43 already installed.'
  exit 0
fi
patch="$dir/from42.patch"
if ! git apply --check "$patch" 2>/dev/null; then
  patch="$dir/from42xp.patch"
  if ! git apply --check "$patch"; then
    echo 'Files differ from Step 42 and 42.1. Nothing applied. Keep your edits and share the Git errors.'
    exit 1
  fi
fi
git apply "$patch"
echo 'Step 43 installed. Run the build and browser tests before staging.'
