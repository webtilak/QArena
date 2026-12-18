# QArena Step 43

Extract the ZIP at the project root. This update supports Step 42 with or without the XP correction. It includes the correction when missing. No database or dependency changes are required.

Run in Git Bash from QArena.

```bash
bash QArena-Step43/apply.sh
npm --prefix frontend run build
```

Keep one Vite instance running. If port 5173 is idle, run the following in another terminal.

```bash
npm --prefix frontend run dev -- --host localhost --port 5173 --strictPort
```

Wait for the local URL, then run the tests in the original terminal.

```bash
mvn -f automation-testing/pom.xml test -Dbrowser=chromium
```

Check /profile and /leaderboard through the sidebar and on reload. Plain text indicates pending requests. The dashboard and other pages retain their loaders. Confirm that the top-right account dropdown is gone. My account contains profile editing and logout. Support is separate at /support and includes email and copy actions. Check the public landing page contact section while signed out.

After tests pass, review before committing.

```bash
bash QArena-Step43/stage.sh
git diff --cached --stat
git status --short
```

This stages full files for the Step 43 changes and XP fix, including local edits in those files. Keep the ZIP and extracted installer out of the commit. If earlier steps remain uncommitted, review those project files separately.
