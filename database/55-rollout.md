# QArena account security rollout

Keep main and production unchanged until the staging rehearsal passes. The old client cannot complete mandatory MFA. The new client requires the new RPCs.

## 1. Before migration

- Confirm the Supabase project name and reference in the dashboard. Use a separate staging project with steps 01–49 installed. Avoid production data in staging.
- Confirm a restorable platform backup or a documented recovery path covering Auth, user IDs and MFA factors. Copy any Storage object bytes separately. A public-schema dump alone cannot recover sign-ins.
- For an additional encrypted application snapshot, use Git Bash with PostgreSQL 17 clients, sha256sum, GnuPG and a working pinentry prompt. Configure PGHOST, PGPORT (5432), PGUSER and PGDATABASE for the selected project using the direct connection or session pooler. Use PGSSLMODE=verify-full with the project CA where available. Keep credentials out of the repository, command history and screenshots.

```bash
export BACKUP_ROOT=/c/QArena-Backups/security
bash scripts/backup-qarena.sh
```

The script streams the public schema and, once installed, qa_private into an encrypted archive. It checks the inventory, reads the archive and verifies its checksum. Store the encryption passphrase in a password manager separately from the archive. Keep an off-device copy under restricted access. This is an on-demand owner operation. No scheduled backups are enabled by this script.

Rehearse recovery in an isolated compatible environment with matching Auth identities, roles and functions. Check SHA256SUMS inside the snapshot directory, decrypt to a pipe with GnuPG and inventory with pg_restore --list. Use a reviewed restore list that skips only conflicting schema creation entries in a fresh target. Verify counts, identities, policies and a test login after restoration. Do not restore over a running project.

## 2. Staging configuration

1. Enable Supabase TOTP enrollment and verification. Allow at least two factors. Enable email confirmation and configure custom SMTP for users outside the project team. Keep Google sign-in enabled.
2. Use the default Supabase recovery confirmation URL email template. Allow the exact frontend origin followed by /reset-password and /dashboard in Auth redirect URLs. For local staging use http://localhost:5173/reset-password and http://localhost:5173/dashboard. For production use https://q-arena.vercel.app/reset-password and https://q-arena.vercel.app/dashboard. Do not allow arbitrary preview domains. The recovery session is in memory, so refreshing requires another email.
3. Keep qa_private out of exposed schemas. Run 55-security.sql once as project owner on staging and run 55-check.sql. Expect four true flags. The migration requires the existing seven security-definer QArena functions. Review subsequent migrations so they preserve the public wrappers. Legacy SQL checks simulating password-only sessions will now be denied.
4. Run this branch against staging with the frontend environment set to that project. Sign in with an existing member, scan the QR, test a wrong code and then a fresh code. Existing members skip date of birth. Add another device in My Account → Account & security. Log out and verify login using the backup device.
5. Register new email and Google test users. After MFA, check that missing or future birthdays block access. Use synthetic dates. Check that private data is absent from public profiles and leaderboard responses. Confirm member isolation, reports and daily practice.
6. Test password reset by email, link expiry, reuse, wrong and correct MFA, then login with the new password. Resetting an email password does not change a Google password. Test the lost-device support process. If both factors are lost, require independent identity verification before an administrator resets factors. Never accept a birthday as proof.
7. Notify members before enforcement. Plan a maintenance window for coordinated SQL and frontend deployment after backup and staging sign-off. Verify redirects, MFA, sign-in and application actions again. On failure keep access closed while resolving or restoring the matched versions together. Reverting only the frontend leaves members locked out.

## Local regression checks

Run from the repository root. Use an isolated development copy for the local dependencies.

```bash
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend run lint
npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
node database/tests/55-local.mjs
```

For the browser test, install Python Playwright and Chromium, then start a test-only Vite process.

```bash
VITE_SUPABASE_URL=https://qa-security.invalid VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npm --prefix frontend run dev -- --host 127.0.0.1 --port 5185 --strictPort
```

In a second terminal run `python automation-testing/security/account.py`. The browser intercepts API requests. No live mailbox, QR enrollment or hosted database is used. The SQL test emulates Supabase roles and claims locally. Never run files under database/tests against a hosted project.
