# QArena • Step 37

## Release scope

This update separates the public site from the signed-in application. Use it on Step 35 or Step 36. It includes the Step 36 changes if you skipped them. The existing member layout stays in place. This update does not add a sidebar, new tables or a second authentication provider.

| Entry point | Visitor | Verified member |
|---|---|---|
| / | Public home with Scout, parallax, challenge previews, practice example and email support | Dashboard |
| /login and /register | Account forms with a link back home | Dashboard |
| /challenges and all five lab URLs | Login | Requested lab or challenge list |
| /profile, /dashboard, /leaderboard | Login | Requested page |
| Logout from Dashboard | Public home after successful sign-out | Session ends |

## Architecture

App waits for the shared session check. An unsuccessful verification offers a retry without mounting protected pages. The public home, credentials and member routes load on demand. Members can return to an existing lab directly. Logging in from a guest link always starts at Dashboard. Only the public landing page shows the preview example. It never grants XP. Browser-only reports stay on their original device and are not assigned to an account.

The web interface controls navigation. The public previews and downloadable JavaScript are visible to visitors. Keep private information and sensitive scoring checks on the server. The original Supabase schema and Step 16 report RPC are required. The Step 36 SQL migration restricts database catalog reads. Keep anonymous sign-ins disabled in the Supabase project. No existing data is deleted by this migration.

## Installation

Extract QArena-Step37 inside QArena beside frontend. Use Git Bash at the repository root. The installer saves copies of changed files under the Git directory before writing. Review local changes to App.tsx and the authentication hook first as this update replaces those modules.

1. Run `bash QArena-Step37/apply.sh`.
2. Use Node 24 for `node QArena-Step37/verify.cjs`. Run `npm --prefix frontend run build`.
3. If the Step 36 migration has not been applied, run the contents of database/36-members.sql in the QArena Supabase SQL Editor once. Expect guest_read false and member_read true. Keep the existing Google and email callback URLs pointing to /dashboard.
4. Keep one Vite server running at http://localhost:5173. Start it with `npm --prefix frontend run dev -- --host localhost --port 5173 --strictPort` if needed.
5. From a second Git Bash terminal in the repository run `mvn -f automation-testing/pom.xml test -Dbrowser=chromium`. Repeat with firefox and webkit if installed. Browser tests use a simulated account inside the Playwright page. Test with a real account separately.
6. Run `bash QArena-Step37/stage.sh` and review `git diff --cached --stat`. Only commit when the staged files match the intended release. Push the commit to main and verify the corresponding deployment in Vercel.

## Acceptance checklist

- In a private window check the home page, navigation at 320px and desktop, preview cards, How it works and email support.
- Click Start Bug Hunting. Confirm login appears. Direct links to each lab must also require login.
- Test registration, email sign-in and Google sign-in. Check Dashboard, refresh, profile loading and the leaderboard.
- Open a lab in one tab and log out from Dashboard in another. Check that protected content disappears. Test Back and a direct link again.
- Confirm another account sees only its own reports. Review GitHub Actions and the live site after deployment.
