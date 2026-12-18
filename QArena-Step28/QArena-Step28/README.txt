QArena Step 28 • Landing page
Open QArena-Parallax.html in a browser. Scroll from Scout through the challenge cards or choose How it works to jump to the new walkthrough. Try the ticket example. It does not save data or earn XP. The preview shows all five labs and links to production for account and challenge pages. The installed React homepage keeps its existing three featured cards.

Extract the folder QArena-Step28 beside frontend. Open Git Bash at the QArena root.
bash QArena-Step28/apply.sh

The installer checks for a matching Step 24, 25, 26 or 27 layout before applying one patch. You do not need to install earlier patches in order. Earlier versions receive the Step 27 purple theme and challenge artwork too. Keep the extracted package out of your Git commit. No new dependencies or database changes are required.

After installation
cd frontend
npm run build && npm run dev

Check desktop and phone layouts. On a desktop at least 850px wide and 600px high, scroll through Test, Report and Progress. The illustration stays alongside the text and changes as the active step changes. Check that scrolling back reverses the sequence. At smaller sizes the images appear inline. With reduced motion enabled the artwork stays still. Confirm that the cart link opens the lab, and the quiz changes feedback without submitting a report.

To undo before editing, use the exact patch filename printed by the installer. For example, if from27.patch was used, run from the project root
git apply -R --check QArena-Step28/from27.patch && git apply -R QArena-Step28/from27.patch
