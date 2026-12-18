#!/usr/bin/env bash
set -eu
folder="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
node "$folder/install.cjs" --stage
