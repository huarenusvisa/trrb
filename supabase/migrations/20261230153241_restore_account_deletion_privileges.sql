begin;

-- The authenticated delete-account function writes these tables using only its
-- server-side service role. New tables do not inherit Data API DML grants here.
alter table public.account_deletion_requests enable row level security;
alter table public.account_deletion_audit enable row level security;

revoke all on public.account_deletion_requests from public, anon, authenticated;
revoke all on public.account_deletion_audit from public, anon, authenticated;

grant select, insert on public.account_deletion_requests to authenticated;
grant select, insert, update, delete on public.account_deletion_requests to service_role;
grant select, insert on public.account_deletion_audit to service_role;

-- Existing owner policies restrict authenticated requests to auth.uid() and
-- status=requested. There is deliberately no client policy on the audit table.
notify pgrst, 'reload schema';
commit;
