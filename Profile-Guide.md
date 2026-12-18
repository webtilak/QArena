# QArena Part 19 · Private profiles and badges

1. Save your custom changes before merging. Run database/19-profile.sql once in a new Supabase SQL Editor query after Part 16. Expect 6 badges, signed_in true, guest false, direct_award false. Existing reports, XP, aliases and display names are preserved.
2. Merge frontend into your existing frontend. Replace the Part 17 Analytics.tsx and Part 14 AccountLinks.tsx if unchanged. If you customised these, merge their differences. The navbar now sends My account to /profile. The dashboard displays the saved avatar and an Edit profile link.
3. In frontend/src/App.tsx add this import

    import Profile from "@/pages/Profile"

Inside Routes add

    <Route path="/profile" element={<Profile />} />

4. From frontend run node verify-profile.mjs, npm run build and npm run dev. No new packages or Storage bucket. The script checks helper functions and mocks canvas calls. It does not exercise a live database.
5. Open /dashboard first, then /profile. With one verified calculator bug expect Level 1, 20 XP and First confirmed defect. Badges are permanently awarded on profile visits by the database from verified reports. The award time is the sync time. Levels begin at 0, 100, 250, 500 and 950 XP. Streaks use Indian calendar dates.
6. Change your name and bio, preview a landscape or portrait JPG, PNG or WebP, and save. The browser centre-crops the image and stores a 192 by 192 JPEG thumbnail in your profile. The original is not uploaded. Refresh and check the dashboard. Try Remove photo and Discard edits. Check an unrelated URL is rejected. Only plain HTTPS links to github.com/user and linkedin.com/in/user without query parameters are accepted.
7. Open Leaderboard. Check your alias is unchanged. Sign out and confirm /profile redirects to /login. A second account should only see its own profile. Repeated visits must not duplicate badges.
