# QArena Step 42 · Milestones

Extract QArena-Step42 into the QArena repository. The installer recognises Step 39.2, Step 40 and Step 41. It includes the earlier dashboard and reports changes when missing. It checks compatibility before applying the patch. No database migration or dependency change is required.

Run in Git Bash at the project root.

```bash
git status --short
bash QArena-Step42/apply.sh
npm --prefix frontend run build
```

Keep one Vite server running on localhost port 5173. If necessary start it in a separate terminal with the following command.

```bash
npm --prefix frontend run dev -- --host localhost --port 5173 --strictPort
```

When Vite is ready, run the suite in the first terminal.

```bash
mvn -f automation-testing/pom.xml test -Dbrowser=chromium
```

Check Firefox and WebKit too if installed. Verify Milestones in the sidebar, dashboard link, mobile drawer and My Account. The old /dashboard#milestones bookmark redirects to /milestones. Guests should reach login. Check the All, Earned and Locked filters and compare badge dates with the account. The existing qa_sync_badges function now runs when opening Milestones. Award dates reflect server awards, which can be later than the qualifying activity. The streak threshold uses the longest verified streak in IST.

After tests pass, stage and review changes. Staging includes complete project files and any previous edits in them. Leave the ZIP and patch folder out of the commit.

```bash
bash QArena-Step42/stage.sh
git diff --cached --stat
```
