# QArena · Part 20
## First run in VS Code on Windows
Extract the archive into the QArena repository root. The automation-testing directory should sit beside frontend. Merge .github/workflows if you already have a .github directory. No changes to the React source or database are needed.

Use two Git Bash terminals starting in the repository root. In terminal 1 run

    cd frontend
    npm run dev -- --port 5173 --strictPort

If QArena already runs on localhost port 5173, leave that server running. In terminal 2 run

    cd automation-testing
    java -version
    javac -version
    mvn -version

Use JDK 17 or newer and Maven 3.9.x. If mvn is missing, extract the Apache Maven binary ZIP, add its bin directory to the Windows user Path, restart VS Code and recheck. If javac is missing, install a JDK and point JAVA_HOME at the JDK folder. Maven should report the same JDK. The first build needs internet access.

    mvn test-compile exec:java "-Dexec.args=install chromium"
    mvn test -Dbrowser=chromium -Dheadless=false

A green run has seven tests, zero failures, zero errors and zero skips. Watch the separate test browser. It closes after execution. Each test gets an empty browser context and discards it afterward. The demo login form belongs to the challenge. Never enter personal credentials.

## What each test checks

| Test | Expected behaviour |
| --- | --- |
| guestProfileRedirect | Visiting the private profile as a guest redirects to login. |
| demoLoginAndReset | The demo pair succeeds and Reset clears both inputs and the message. |
| registrationLengthBoundary | Seven characters fails. The restored eight-character example succeeds. |
| calculatorRejectsDecimal | Decimal rejected. Reset restores 12 + 3 = 15. |
| seededSubtractionDefectAwardsOnce | The lab deliberately shows 5 − 10 = 5. The report records −5 as correct. A duplicate earns nothing and the one report survives reload. |
| notebookBill | ₹100 + ₹5 GST + ₹50 delivery = ₹155. |
| seededExamNavigationDefect | The second Next skips Q3. Capture observation records the jump. |

The two seeded cases protect the training scenarios. In a production calculator or exam you would assert −5 and Q3. These tests cover guest behaviour only. They do not check signed-in XP, database permissions or photo uploads.

## Debug and report

Run one test with

    mvn test "-Dtest=ArenaTest#seededSubtractionDefectAwardsOnce" -Dheadless=false

Read target/surefire-reports for assertion details. A failed test body attempts a full-page PNG under target/screenshots and attaches it to Allure. Browser launch failures occur before a page exists. With the Allure 2 CLI installed run

    allure serve target/allure-results

Run mvn clean test to discard previous results and run headlessly. Save any evidence you want to keep before cleaning.

## Additional browsers

    mvn exec:java "-Dexec.args=install firefox webkit"
    mvn test -Dbrowser=firefox
    mvn test -Dbrowser=webkit

## Optional GitHub Actions

The manual workflow expects frontend/package-lock.json and a guest-capable build without Supabase settings. Once the workflow exists on your default branch, open Actions, select QArena guest tests and choose Run workflow. Each browser job stores its own results for seven days. No deployment or account secrets are needed.

## Practice task

In ArenaTest.java add a test that enters 999 and 1, selects addition and expects 1000. Then change the first input to 1000 and check that the calculator rejects it. The limit applies to inputs, not the answer.
