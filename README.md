# QArena

Practice software testing by finding defects in five interactive labs, submitting reproducible reports and checking how the app handles duplicate submissions.

[**Open QArena**](https://q-arena.vercel.app/) · [Test summary](documentation/09-Test-Execution-Summary/QArena-Test-Execution-Summary-v1.0.pdf) · [Browser tests](automation-testing/src/test/java/qarena) · [CI runs](https://github.com/webtilak/QArena/actions)

[![QArena guest tests](https://github.com/webtilak/QArena/actions/workflows/qarena.yml/badge.svg?branch=main)](https://github.com/webtilak/QArena/actions/workflows/qarena.yml)

![QArena landing page with the Scout mascot and challenge overview](documentation/assets/landing.png)

## Try a defect report

In the calculator lab, subtract 10 from 5. The lab deliberately returns **5**. A tester should expect **−5**. Report the discrepancy, then submit the same defect again.

| Step | Expected behaviour |
| --- | --- |
| Submit the first valid report | The member earns 20 XP in the calculator challenge. |
| Repeat the report | The app identifies the duplicate and awards no additional XP. |
| Reload the lab | The same defect still counts once. |

The [Java regression test](automation-testing/src/test/java/qarena/ArenaTest.java) preserves the intentional arithmetic error and checks the reporting workflow. In this training app, correcting the simulated result would remove the exercise.

## Inside QArena

These screenshots show the app running locally with sample member data from the browser test fixture.

![Calculator showing 5 minus 10 as 5 beside a draft defect report](documentation/assets/workspace.png)

| Member dashboard | Leaderboard |
| --- | --- |
| [![Dashboard with activity and practice streak](documentation/assets/dashboard.png)](documentation/assets/dashboard.png) | [![Leaderboard with a podium and sample aliases](documentation/assets/leaderboard.png)](documentation/assets/leaderboard.png) |

**Daily Practice** · Choose the test that verifies a specific fix.

![Daily Practice question with Retesting selected](documentation/assets/daily-practice.png)

## What members can practice

- **Five labs** cover login, registration, calculator, cart and exam workflows. The catalogue has 30 seeded defects worth up to 950 XP.
- **Report writing** combines reproduction steps, expected and actual results, and supporting evidence. Submission history distinguishes accepted, duplicate and rejected attempts.
- **Daily Practice** lets members retry a question and review its explanation after completion. Activity contributes to streaks.
- **Progress tracking** includes XP, milestones and optional leaderboard participation. Weekly and monthly rankings use calendar boundaries in Asia/Kolkata.

## How the application works

| Layer | Implementation |
| --- | --- |
| [Frontend](frontend/src) | React, TypeScript, Vite and Tailwind CSS. The challenge workspace captures an observation and prepares a report. |
| [Data and authentication](database) | Supabase Auth identifies the member. PostgreSQL functions process reports and practice attempts. Row-level security controls access to member data. |
| [Browser automation](automation-testing) | Java 17, Playwright, TestNG, Maven and Allure. The [member fixture](automation-testing/src/test/java/qarena/MemberFixture.java) simulates a session for local browser tests. |
| [API and database checks](documentation/08-Database-Testing) | Postman exercises staging endpoints with a test member. SQL checks validate stored records and permissions. |
| Delivery | GitHub Actions runs guest checks. Vercel hosts the frontend. |

## Test evidence

**24 December 2026 · QArena staging** · [Execution summary](documentation/09-Test-Execution-Summary/QArena-Test-Execution-Summary-v1.0.pdf)

| Scope | Recorded result |
| --- | --- |
| Database audit | 11 of 11 checks passed. Practice and streak checks each covered one observation. |
| API regression | 11 requests per iteration across five iterations. All 55 request checks passed. |
| Final three-iteration run | 33 requests, zero errors, 125 ms average response time and 6.370 seconds total. |
| Negative case | The leaderboard rejected the unsupported period `year` with HTTP 400, code `P0001` and message `Unknown period`. |

<details>
<summary>View the three-iteration Postman run</summary>

![Postman results showing all eleven requests passing in three iterations](documentation/assets/qa-staging-run.png)

Postman counted 36 entries in this run. Each iteration includes 11 request checks and one informational entry displaying personal XP. The timing reflects this functional run only.

</details>

### Investigation: HTTP 200 with a missing profile

The own-profile request once returned an empty array. The database contained the profile, and the session identity matched. A diagnostic request without the ID filter returned the expected row. The original request later passed all three stability iterations. The cause remains unconfirmed. [Read the investigation and retest history](documentation/10-Defect-Reports/QArena-Defect-Report-v1.0.pdf).

## Run locally

Use Node.js 24 with npm, a JDK compatible with Java 17, and Maven 3.9.x for browser tests. Member features require a configured QArena development or staging Supabase project. The numbered SQL files assume an existing schema.

**1. Install the frontend dependencies.**

```bash
git clone https://github.com/webtilak/QArena.git
cd QArena
npm --prefix frontend install
```

**2. Configure your development project.** Set these values in your local `frontend/.env.local` and keep that file out of version control.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Use a publishable client key. Keep database passwords, secret keys and session tokens out of the frontend.

**3. Start Vite from the repository root.**

```bash
npm --prefix frontend run dev -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). Keep this terminal running while browser tests execute.

**4. Run Chromium tests in a second terminal from the repository root.**

```bash
cd automation-testing
mvn test-compile exec:java "-Dexec.args=install chromium"
mvn test -Dbrowser=chromium
```

If a test reports `ERR_CONNECTION_REFUSED`, check that Vite is reachable on port 5173. Review results in `automation-testing/target/surefire-reports/`.

For frontend checks, run these commands from the repository root.

```bash
npm --prefix frontend run lint
npm --prefix frontend run build
```

## Reproduce the staging checks

1. Import the [Postman collection](documentation/08-Database-Testing/QArena.postman_collection.json) and [blank environment](documentation/08-Database-Testing/QArena-Staging.postman_environment.json) into a private workspace.
2. Configure local values for `staging_ref`, `publishable_key`, `member_id` and a short-lived `member_token` for the same staging account. Keep the tracked template blank.
3. Run API-01 first to verify identity. Then run all 11 requests with the local runner. API-07 reads today's question without submitting a choice.
4. Run the [read-only SQL audit](documentation/08-Database-Testing/QArena-Audit.sql) in staging. Record any check without observations as missing coverage.

[Testing guide](documentation/08-Database-Testing/QArena-API-Database-v1.0.pdf) · [API regression report](documentation/08-Database-Testing/QArena-API-Regression-v1.0.pdf) · [All documentation](documentation)

## Next testing priorities

- Exercise streaks across consecutive days and a missed day.
- Verify leaderboard totals with rewards immediately before and after IST week and month boundaries.
- Capture the assertion message and filter state if the profile lookup fails again.
