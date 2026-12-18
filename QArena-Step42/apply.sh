#!/usr/bin/env bash
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
if git apply --reverse --check "$dir/from41.patch" 2>/dev/null; then
  echo 'Step 42 already installed.'
  exit 0
fi
version=39
if [ -f frontend/src/components/layout/MemberShell.tsx ]; then version=40; fi
if [ -f frontend/src/pages/Reports.tsx ]; then version=41; fi
patch="$dir/from$version.patch"
if ! git apply --check "$patch"; then
  echo "Files differ from the supported version. Nothing applied. Keep your edits and share the error."
  exit 1
fi
git apply "$patch"
echo "Step 42 applied from Step $version. Run the build and browser tests."
