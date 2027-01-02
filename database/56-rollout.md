# QArena leaderboard rollout

Test with an isolated development project first. The browser now needs the paged RPC for leaderboard and account preferences. Keep the old RPC for older clients until the rollback window closes.

1. Confirm the Step 55 checks and the restored test account login. Confirm the intended project and rollback owner. Keep primary restart disabled outside the mock environment.
2. Run the Step 56 migration once on an isolated database after Step 55. Run the Step 55 inventory again. Confirm the new RPC exists with the query below. Check anonymous, AAL1, AAL2, registration and sign-out behavior against the test project.
3. Verify the old client still works. Deploy the new frontend to a private preview with that same test database. Check alias-only preferences, shared ranks, search, period boundaries and both directions of paging. Verify headers and asset recovery in preview.
4. Measure DB CPU, query latency, request volume, connection pool use and errors under representative concurrency. The result size is bounded but ranking still aggregates the opted-in population. Profile before adding a cache or materialized aggregate. The migration builds ordinary indexes inside a transaction and can briefly block writes. Schedule accordingly. A lock timeout aborts the transaction.
5. After rehearsal, review the Step 55 coordinated release procedure separately. Apply Step 56 before publishing its client. Monitor for RPC errors, login failures and database load. Roll back the client first if needed. Only after current clients stop using the new RPC should the project owner use the Step 56 rollback script. That script leaves Step 55 intact.

Run this read-only query after installing Step 56. Both results must be true.

```sql
select has_function_privilege('authenticated','public.qa_board_page(text,text,integer)','execute') as members,
       not has_function_privilege('anon','public.qa_board_page(text,text,integer)','execute') as guests_denied;
```

The podium shows up to 12 aliases in the first three ranks. The standings include every tie, ordered by case-insensitive alias. Results reflect a single statement snapshot. Rankings may change between page requests.
