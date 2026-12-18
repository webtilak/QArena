#!/usr/bin/env bash
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
cd "$(git rev-parse --show-toplevel)"
git apply --reverse --check "$dir/from42xp.patch"
files=(
automation-testing/src/test/java/qarena/AccessTest.java
automation-testing/src/test/java/qarena/MemberFixture.java
automation-testing/src/test/java/qarena/MilestonesTest.java
frontend/index.html
frontend/src/App.tsx
frontend/src/Members.tsx
frontend/src/components/landing/WebsiteSupport.tsx
frontend/src/components/layout/MemberShell.tsx
frontend/src/components/layout/member.css
frontend/src/features/milestoneData.ts
frontend/src/pages/Leaderboard.tsx
frontend/src/pages/Milestones.tsx
frontend/src/pages/Profile.tsx
frontend/src/pages/Support.tsx
)
git add -- "${files[@]}"
git diff --cached --check
git diff --cached --stat
