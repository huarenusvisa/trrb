create table if not exists public.trrb_bing_reports (
 day date primary key, captured_at timestamptz not null, report jsonb not null);
alter table public.trrb_bing_reports enable row level security;
revoke all on public.trrb_bing_reports from public,anon,authenticated;
grant select,insert,update on public.trrb_bing_reports to service_role;

