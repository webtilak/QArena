#!/usr/bin/env bash
set -eu
folder="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
patch="$folder/login.patch"
if git apply --reverse --check "$patch" 2>/dev/null; then
  echo "The login test fix is already installed."
else
  git apply --check "$patch"
  git apply "$patch"
  echo "Updated AccessTest.java only."
fi
