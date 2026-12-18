#!/usr/bin/env bash
set -eu
cd "$(git rev-parse --show-toplevel)"
grep -q 'function AccountLogout(' frontend/src/pages/Profile.tsx || { echo "Apply Step 38 first"; exit 1; }
git add -- frontend/src/features/Analytics.tsx frontend/src/pages/AccountPages.tsx frontend/src/pages/Profile.tsx automation-testing/src/test/java/qarena/AccessTest.java automation-testing/src/test/java/qarena/MemberFixture.java
git diff --cached --stat
