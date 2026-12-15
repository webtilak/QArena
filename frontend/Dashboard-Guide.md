# QArena · Analytics dashboard
Requires Steps 13–16. Copy the contents of this folder into frontend, merging src. AccountPages.tsx replaces the Step 15/16 version. Save any custom edits before replacing it. No App.tsx change, new package or database migration is needed. The old ProgressSummary.tsx can remain unused.

From frontend run node verify-dashboard.mjs using Node 24, npm run build and npm run dev. Visit /dashboard on your Vite URL. Sign in with the same account that submitted the Calculator report.

## Acceptance checks
- A single calculator defect gives 20 of 950 XP, 1 of 30 bugs, 20% on Calculator and 0 of 5 completed. Resume should open /challenges/calculator.
- Use the 7 and 14 day switches. Reports are grouped by verification time in India. A streak includes yesterday if no report has been confirmed today.
- Expand a report to inspect priority, steps and observed result. Submit a different valid report, return to Dashboard and verify the total. Repeat the report to check duplicate prevention.
- Sign out and sign into a new account. No guest data or previous user's reports should appear.
- Refresh reloads Supabase data. This page reads challenges, xp_transactions and bug_reports, and uses the existing account profile setup. Points already include database completion bonuses. Milestones are calculated for display only. No badge writes occur.
- If you customised login, compare AccountPages.tsx before merging. The updated Profile component now renders Analytics. Keep your existing auth helpers, supabase client and routes.
