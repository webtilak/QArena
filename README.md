# QArena · Part 16
Requires Parts 13 and 14. Works with the Google sign-in update. No new npm dependencies.

1. Save a Git checkpoint. Run database/16-reports.sql as a new Supabase SQL Editor query on the same project. It replaces direct browser inserts into bug_reports with authenticated calls to qa_submit. Other clients using direct inserts must switch too. Existing records remain. Run 16-check.sql to inspect grants and totals.
2. Merge frontend into your frontend, replacing src/features/ChallengeLab.tsx from Part 10. Preserve any custom changes. In src/pages/AccountPages.tsx add

    import ProgressSummary from "../features/ProgressSummary"

Inside Profile replace the paragraph starting “Practice XP and reports still belong” with

    <ProgressSummary id={id} />

3. From frontend run node verify-progress.mjs then npm run build and npm run dev.

## Acceptance tests
- Sign in. A fresh account starts at zero even when guest reports exist. Submit 5 minus 10 in Calculator. Capture the incorrect positive result and file it under Keep the sign of the subtraction result. Check the dashboard for 1 bug and 20 XP. Reload, try the same defect again and confirm no extra points.
- Sign out. Guest reports use only this browser. Sign into another account and confirm the first account's reports are absent. Use a second browser with the first account to check persistence.
- Complete the cart and exam to check their one-time bonuses. Totals are computed by the Part 13 database views. Reopen the dashboard to refresh it.
- A failed save keeps the form for retry. Existing pending rows from earlier experiments are never automatically verified or replaced.
- If you see PGRST202, check the SQL result, project URL and API schema refresh. For 42501 check the grants and sign in again.

## Scope
No automatic import. Guest reports may belong to others. Existing guest reports are still visible to anyone signed out in the same browser profile. Use dummy data only. Notes and actual results (including coupon codes) go to the database. Login and registration input evidence uses boolean conditions only.

The server compares submitted scenario conditions with the expected rule. Exam grading matches the captured observation text. These are client-supplied observations and can be fabricated. This is practice scoring, not proof of genuine test execution. Do not use for competitive rankings without trusted event capture. No automated judgement of report prose, severity or priority.
