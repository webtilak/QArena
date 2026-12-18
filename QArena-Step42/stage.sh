#!/usr/bin/env bash
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
git apply --reverse --check "$dir/from41.patch"
files=(
automation-testing/src/test/java/qarena/AccessTest.java
automation-testing/src/test/java/qarena/MemberFixture.java
automation-testing/src/test/java/qarena/MilestonesTest.java
automation-testing/src/test/java/qarena/ReportsTest.java
frontend/src/Members.tsx
frontend/src/components/layout/MemberShell.tsx
frontend/src/components/layout/member.css
frontend/src/features/Analytics.tsx
frontend/src/features/dashboard.css
frontend/src/features/milestoneData.ts
frontend/src/features/reportData.ts
frontend/src/pages/AccountPages.tsx
frontend/src/pages/Milestones.tsx
frontend/src/pages/Profile.tsx
frontend/src/pages/Reports.tsx
frontend/src/pages/milestones.css
frontend/src/pages/reports.css
)
git add -- "${files[@]}"
git diff --cached --check
git diff --cached --stat
