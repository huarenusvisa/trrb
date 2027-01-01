create table if not exists public.trrb_bing_probes(day date primary key,checked_at timestamptz not null,results jsonb not null);
alter table public.trrb_bing_probes enable row level security;
revoke all on trrb_bing_probes from public,anon,authenticated;
grant select,insert,update on trrb_bing_probes to service_role;
create or replace view public.trrb_bing_entries with(security_invoker=true) as
with counts as (select (at_time at time zone 'America/Los_Angeles')::date as day,path,count(*) as reads from trrb_reads where channel='Bing' and at_time>=now()-interval '21 days' group by 1,2)
select c.day,c.path,c.reads,a.title,a.seo_keywords from counts c join articles a on a.publication_path=c.path where a.status='published' and a.visibility='public' and a.hidden_at is null and a.archived_at is null and a.published_at<=now();
revoke all on trrb_bing_entries from public,anon,authenticated;
grant select on trrb_bing_entries to service_role;
