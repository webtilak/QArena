# QArena · Part 14
Requires the Part 13 Supabase client and profiles table. No additional SQL. Check /db-check before testing. Keep confirmed email enabled in Supabase Auth. Add your exact dev URL with /dashboard to Authentication → URL Configuration → Redirect URLs. For a local-only project set Site URL to the local origin if it still points to port 3000. Do not change a live production Site URL for local testing.

Merge src into frontend/src and copy verify-account.mjs into frontend. In src/App.tsx add

    import AccountPages from "@/pages/AccountPages"

Replace only the three placeholder routes for login, register and dashboard inside Routes.

    <Route path="/login" element={<AccountPages />} />
    <Route path="/register" element={<AccountPages />} />
    <Route path="/dashboard" element={<AccountPages />} />

Keep /challenges/login and /challenges/registration unchanged. Keep BrowserRouter in main.tsx.

## Optional session-aware navbar
In src/components/layout/Navbar.tsx import AccountLinks from "./AccountLinks". Within the desktop authentication div replace the old Log in and Get Started links with

    <AccountLinks />

Inside the mobile menu replace those two links with

    <AccountLinks close={() => setIsOpen(false)} />

If ArrowUpRight is now unused remove its import. If you keep the original navbar, its login and register links redirect signed-in users to their dashboard.

## Checks
Run node verify-account.mjs then npm run build and npm run dev. Use the same browser profile and port for each test. The helper tests run offline.
1. Open /dashboard signed out. Expect /login.
2. Enter mismatched passwords at /register. Expect an inline warning.
3. Register an email you control. With the default Supabase mail service use a team member email. Open the latest confirmation link in the same browser. If needed log in manually.
4. Verify Profile connected at /dashboard. Compare Authentication → Users and Table Editor → profiles. The profile user_id should match the Auth UUID.
5. Refresh, sign out, and visit /dashboard again. Expect /login.
6. Sign back in. Confirm the same profile is reused.
7. Test the dummy login challenge while signed out. Its simulated success must not grant dashboard access.
8. Practice data remains browser-local and shared across accounts in that browser profile. Use only dummy report content.

If an email link opens the wrong port, check the redirect list and Site URL before requesting another confirmation. Never share passwords, confirmation links, access tokens or .env.local. The dashboard route is a UI guard. Database protection relies on the Step 13 RLS policies.
