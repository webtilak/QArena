# Part 18 · Practice leaderboard
Apply database/18-leaderboard.sql once in the same Supabase project as Part 16. Expected permission results are true, false, false. The new table is private. The two signed-in functions return aggregate rankings or manage your own alias. No changes to existing reports or profile names.

Merge frontend into the existing frontend directory. Replace the empty Leaderboard.tsx placeholder. In src/App.tsx add

    import Leaderboard from "@/pages/Leaderboard"

Replace only the existing /leaderboard placeholder route with

    <Route path="/leaderboard" element={<Leaderboard />} />

Keep ComingSoon if other routes still use it. From frontend run node verify-board.mjs, npm run build, then npm run dev. No new packages.

## Manual checks
- Signed out, /leaderboard should prompt for login. After login return via the navbar.
- Initially nobody is enrolled. Join with a nickname. With one 20 XP calculator report and no other participants expect rank 1, one bug and 20 XP under All time.
- Refresh and search for the alias. Use the period buttons. Monday at midnight IST starts a week. Only XP in the selected calendar period counts. Tie order is alphabetical, with shared ranks. The three highlighted cards show up to three people.
- Try a second account with the same nickname in different capitalisation. Expect a duplicate message. Check the account only sees aliases, totals and ranks.
- Leave, refresh both sessions and verify the alias disappears while your dashboard XP is unchanged.
- This practice feature uses Part 16 self-reported evidence. Do not use it for prize decisions. Pagination is client-side. The read function returns all opted-in participants with qualifying XP.
