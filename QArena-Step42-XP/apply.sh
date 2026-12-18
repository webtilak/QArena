#!/usr/bin/env bash
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
if git apply --reverse --check "$dir/fix.patch" 2>/dev/null; then
  echo 'XP fix already installed.'
  exit 0
fi
git apply --check "$dir/fix.patch"
git apply "$dir/fix.patch"
echo 'Milestones XP fix applied. Restart Vite if necessary and reload /milestones.'
