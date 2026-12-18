# QArena · Google sign-in
This update assumes the working Part 14 Supabase sign-in flow. Keep a copy of AccountPages.tsx if you made custom edits. Replace only frontend/src/pages/AccountPages.tsx. No new packages, SQL or environment values are needed.

1. In Supabase Authentication, open the Google provider and copy the exact callback URL. With hosted Supabase this ends in /auth/v1/callback.
2. In Google Auth Platform, choose your project. Set up Branding with QArena, support email and contact email. For a personal project select External. When testing, include your account under Audience → Test users. Use only openid, userinfo.email and userinfo.profile under Data Access.
3. Under Clients create a Web application. Use http://localhost:5173 as the JavaScript origin. Paste the callback from step 1 as the authorized redirect URI. Keep the client secret private.
4. In Supabase enable Google, enter the client ID and secret and save. Under URL Configuration allow http://localhost:5173/dashboard. If Vite uses another port, update both localhost URLs. Do not change the hosted callback to localhost.
5. Run npm run build, then npm run dev. Log out, visit /login and select Continue with Google.

## Testing
- Both /register and /login offer Google and email sign-in.
- Select an approved account. Confirm /dashboard shows Profile connected. Refresh and verify the session remains.
- Log out, then check that /dashboard sends you to /login. Sign in again and check the saved profile name remains intact.
- Cancel consent. Verify you can return to login and use your existing email sign-in.
- If Google reports redirect_uri_mismatch, compare the Google authorized redirect URI against the Supabase callback exactly. If authentication succeeds but lands on the wrong page, check Supabase's redirect allow list.
- Never share client secrets, authentication links or tokens. Do not use your real credentials inside practice challenges.
- XP and reports still use local browser storage.

Reference https://supabase.com/docs/guides/auth/social-sign-in/auth-google
