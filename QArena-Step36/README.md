# QArena • Step 36

## Access flow

The old landing page stays in source control but has no active route. The logo opens Dashboard. A guest opening any member link is sent to login. Registration remains available from Login. After login, everyone starts on Dashboard. Returning members may open specific labs directly.

One Supabase listener feeds an account context. During startup the existing loader covers verification. A late response from an earlier login cannot restore a signed-out account. Failed verification offers a retry. The authenticated route tree is loaded only after verification. Logging out removes it and replaces the protected URL with login. Existing browser-only reports stay on the original device and are never assigned to an account.

## Database boundary

The login screen controls the normal browser experience. Built JavaScript can still be downloaded. Never put secrets or confidential question banks in frontend code. The SQL migration removes guest SELECT on the challenge catalog and limits the existing read_catalog policy to signed-in, non-anonymous accounts. It assumes the original QArena schema and owner checks from Steps 13 and 16. Keep Supabase anonymous sign-ins disabled. No data rows are deleted. Review any extra policies added to your own project before deployment.

## Installation

Extract QArena-Step36 beside frontend and automation-testing. Use Git Bash at the repository root. The installer saves originals of changed files under the local Git directory. It replaces App.tsx and useAccount.ts and edits routing and test files. Review the diff before committing.

1. Run `bash QArena-Step36/apply.sh`.
2. With Node 24 run `node QArena-Step36/verify.cjs` and `npm --prefix frontend run build`.
3. In the QArena Supabase SQL Editor run the contents of `database/36-members.sql`. Expect guest_read false and member_read true. Keep the Google and email redirect URL set to your site’s /dashboard. Keep the existing Supabase URL and publishable key configured in Vercel.
4. Start the Vite server once with `npm --prefix frontend run dev -- --host localhost --port 5173 --strictPort`. If already running on 5173 use that server.
5. In a second Git Bash terminal at the root run `mvn -f automation-testing/pom.xml test -Dbrowser=chromium`. The tests intercept the local Vite Supabase module in Playwright only. No live credentials are used. Test a real login, report, refresh, logout and Back separately on a test account.
6. Run `bash QArena-Step36/stage.sh`, then `git diff --cached --stat`. Review any previously staged files. Commit and push when ready.

## Acceptance checks

- Open /challenges/calculator in a private window. Expect /login without a challenge or signed-in navigation.
- Click Create an account and check the registration form. Email confirmation must finish before access if required by Supabase.
- Sign in by Google or email. Expect /dashboard. Open / and /login again and confirm Dashboard.
- Visit a challenge and reload. Confirm that you remain on the same challenge.
- Log out from Dashboard and press Back. Expect login. Sign in with another account and check that reports and XP belong to that account.
