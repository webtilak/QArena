-- Revert the frontend to the previous client first. This preserves Step 55.
begin;
set local lock_timeout='3s';
drop function public.qa_board_page(text,text,integer);
drop index public.qa_report_rank, public.qa_attempt_report, public.qa_attempt_outcome;
notify pgrst,'reload schema';
commit;
