# QArena Step 41 · My reports

Extract the ZIP in the QArena root. Run from Git Bash. This update supports the Step 39 session fix and Step 40. The installer checks the patch before writing any files. It also includes Step 40 if the member sidebar is missing. No database or environment changes are needed.

```bash
git status --short
bash QArena-Step41/apply.sh
node QArena-Step41/verify.mjs
npm --prefix frontend run build
```

Use Node 24 for the optional verify script. Keep only one local Vite process running. If needed, start the server in a separate terminal and wait for the local URL.

```bash
npm --prefix frontend run dev -- --host localhost --port 5173 --strictPort
```

In the first terminal run the existing Playwright suite with the additional ReportsTest.

```bash
mvn -f automation-testing/pom.xml test -Dbrowser=chromium
```

Repeat with firefox and webkit if available. After tests pass, review changes before committing. The stage script stages complete project files including any local edits in them. Use git diff --cached to review. Keep the ZIP and installer outside the commit.

```bash
bash QArena-Step41/stage.sh
git diff --cached --stat
```

## Acceptance checks

- Signed out, visiting /reports redirects to login. Sign in and open My reports from the sidebar or the mobile drawer.
- The dashboard shows up to five latest verified reports, ordered by verification time. Click a title to see its details. View all reports opens the full list. Old /dashboard#reports links redirect there too.
- The list includes saved account reports, newest submissions first. It cannot show rejected attempts that were never stored. Status comes from verified_at. BUG codes abbreviate the existing UUID. The full ID is available in details and the CSV.
- Search includes title, ID, challenge, steps, expected and actual results. The expected text is reconstructed from the current rule because the database stores the rule key. Unknown rules show Unavailable.
- Filter by challenge, severity, priority and inclusive IST submission dates. Each page contains up to ten reports. Export CSV includes every matching row across pages. Keep exports private since they contain report text.
- Confirm that clearing filters resets pagination, Esc closes the detail dialog, and narrow screens display stacked records.
