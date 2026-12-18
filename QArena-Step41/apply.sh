#!/usr/bin/env bash
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
if git apply --reverse --check "$dir/from40.patch" 2>/dev/null; then
  echo 'Step 41 already installed.'
  exit 0
fi
patch="$dir/from40.patch"
if [ ! -f frontend/src/components/layout/MemberShell.tsx ]; then
  patch="$dir/from39.patch"
fi
if ! git apply --check "$patch"; then
  echo "Your files differ from the expected version. Nothing was applied. Keep your changes and share the errors."
  exit 1
fi
git apply "$patch"
echo 'Step 41 installed. Run the frontend build and tests before staging.'
