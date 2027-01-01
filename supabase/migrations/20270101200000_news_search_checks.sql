begin;
create table if not exists public.trrb_search_checks(
 article_id uuid references public.articles(id) on delete cascade,
 stage int not null, checked_at timestamptz default now(), age_hours numeric,
 http_status int, canonical_ok boolean, body_ok boolean, schema_ok boolean, eligible boolean,
 in_news_map boolean, google_verdict text, coverage text, crawled_at timestamptz, google_canonical_ok boolean,
 primary key(article_id,stage));
create table if not exists public.trrb_search_daily(
 engine text, day date, clicks int, impressions int, position numeric,
 nonbrand_queries int, nonbrand_clicks int, warning text, updated_at timestamptz default now(),
 primary key(engine,day));
create table if not exists public.trrb_search_archive(
 article_id uuid primary key references public.articles(id) on delete cascade,
 checked_at timestamptz default now(), http_status int, canonical_ok boolean,
 body_ok boolean, schema_ok boolean, eligible boolean);
alter table public.trrb_search_checks enable row level security;
alter table public.trrb_search_daily enable row level security;
alter table public.trrb_search_archive enable row level security;
create or replace view public.trrb_search_due with (security_invoker=true) as
select a.id,a.publication_path,a.published_at,d.stage
from public.articles a cross join lateral
(select case when a.published_at<=now()-interval '72 hours' then 72
 when a.published_at<=now()-interval '24 hours' then 24
 when a.published_at<=now()-interval '6 hours' then 6 else 1 end stage) d
where a.status='published' and a.visibility='public' and a.archived_at is null and a.hidden_at is null
and a.published_at between now()-interval '96 hours' and now()-interval '1 hour'
and not exists(select 1 from public.trrb_search_checks c where c.article_id=a.id and c.stage=d.stage);
create or replace view public.trrb_archive_due with (security_invoker=true) as
select a.id,a.publication_path,c.checked_at,a.published_at from public.articles a
left join public.trrb_search_archive c on c.article_id=a.id
where a.status='published' and a.visibility='public' and a.archived_at is null and a.hidden_at is null and a.published_at<=now()-interval '96 hours'
and (c.checked_at is null or c.checked_at<now()-interval '14 days');
create or replace view public.trrb_search_summary with (security_invoker=true) as
select (a.published_at at time zone 'America/New_York')::date as day,c.stage,
 count(*) checked,count(*) filter(where c.http_status=404) missing,count(*) filter(where c.http_status>=500) errors,
 count(*) filter(where c.canonical_ok and c.body_ok and c.schema_ok and c.eligible) ready,
 count(c.google_verdict) inspected,count(*) filter(where c.google_verdict='PASS') indexed,
 count(*) filter(where c.google_verdict='PASS' and c.age_hours<=c.stage+2) ontime_indexed,
 count(*) filter(where c.google_verdict is not null and c.age_hours<=c.stage+2) ontime_inspected
from public.trrb_search_checks c join public.articles a on a.id=c.article_id
where a.status='published' and a.visibility='public' and a.hidden_at is null and a.archived_at is null and a.published_at<=now()
group by 1,2;
revoke all on trrb_search_checks,trrb_search_daily,trrb_search_archive,trrb_search_due,trrb_archive_due,trrb_search_summary from public,anon,authenticated;
grant select,insert,update on trrb_search_checks,trrb_search_daily,trrb_search_archive to service_role;
grant select on trrb_search_due,trrb_archive_due,trrb_search_summary to service_role;
commit;
