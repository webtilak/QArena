# QArena Step 40

Use this package on the Step 39 session fix. Extract the outer ZIP in the QArena repository so that QArena-Step40/apply.sh sits next to the frontend and automation-testing directories. Run these commands in Git Bash from the repository root.

```bash
git status --short
bash QArena-Step40/apply.sh
npm --prefix frontend run build
```

Keep a single Vite server running. If localhost port 5173 is idle, start it in a separate terminal.

```bash
npm --prefix frontend run dev -- --host localhost --port 5173 --strictPort
```

Wait for Vite to print its local URL. Run the tests in the original terminal.

```bash
mvn -f automation-testing/pom.xml test -Dbrowser=chromium
```

Check Firefox and WebKit too if installed. Replace chromium with firefox or webkit. The updated AccessTest uses the existing mock account and verifies the dashboard, chart, sidebar, account menu, mobile drawer, profile editor and logout. On a real test account, check support on My account, reload an active challenge, open a verified report and check the level and challenge progress. Check desktop and mobile. The offline HTML preview uses sample records and has no database connection.

After a successful build and tests, stage and inspect the changes.

```bash
bash QArena-Step40/stage.sh
git diff --cached --check
git diff --cached --stat
```

The installer saves copies of existing files under the printed Git backup directory. It replaces Analytics.tsx and makes targeted changes to Members.tsx, AccountPages.tsx and AccessTest.java. It adds MemberShell.tsx, member.css and dashboard.css. The staging script stages whole files, including any earlier edits in them. Review your staged changes before committing. Keep the ZIP, preview HTML and installer folder out of the commit. No schema, secrets, dependencies or deployment settings are changed.
