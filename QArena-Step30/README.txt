Open QArena-Fullscreen.html. Reload the tab or use the preview loader button to see the overlay again. The preview simulates a dashboard request.

Extract QArena-Step30 beside frontend in the QArena project. In Git Bash at the project root run
bash QArena-Step30/apply.sh
cd frontend
npm run build && npm run dev

The script automatically selects one patch for Steps 24 through 29. Steps 24–28 also receive the prior updates with qarenatest@gmail.com as the public website contact. Step 29 keeps your configured email.

Reload the home page and use a throttled connection to test profile, standings, practice history and saved reports. Fast reads skip the full overlay. Small saves use inline indicators. Escape dismisses the overlay. After 10 seconds the overlay yields to the page while pending requests continue. The startup animation is static with reduced motion. There are no new dependencies. Changes are local until committed and deployed.
