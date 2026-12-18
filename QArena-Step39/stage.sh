#!/usr/bin/env bash
set -eu
cd "$(git rev-parse --show-toplevel)"
grep -q 'qa-account-help' frontend/src/pages/Profile.tsx || { echo "Apply Step 39 first"; exit 1; }
git add -- frontend/src/pages/Profile.tsx frontend/src/pages/Home.tsx frontend/src/components/landing/WebsiteSupport.tsx frontend/src/components/landing/website-support.css frontend/src/components/landing/publicSupport.ts automation-testing/src/test/java/qarena/AccessTest.java
git diff --cached --stat
