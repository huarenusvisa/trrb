create or replace function public.trrb_search_panel() returns jsonb language sql stable security invoker set search_path=public as $$
with results as (
select article_id,checked_at,http_status,canonical_ok,body_ok,schema_ok,eligible from trrb_search_checks
union all select article_id,checked_at,http_status,canonical_ok,body_ok,schema_ok,eligible from trrb_search_archive),
health as (select (checked_at at time zone 'America/New_York')::date as day,count(distinct article_id) checked,count(distinct article_id) filter(where http_status=404) missing,count(distinct article_id) filter(where http_status>=500 or http_status=0) failures,count(distinct article_id) filter(where not (canonical_ok and body_ok and schema_ok)) defects,count(distinct article_id) filter(where not eligible) excluded
from results where checked_at>now()-interval '14 days' group by 1)
select jsonb_build_object(
'entries',(select jsonb_agg(e) from (select day,path,title,reads from trrb_bing_entries where day between (select max(day)-7 from trrb_bing_reports) and (select max(day) from trrb_bing_reports) order by reads desc limit 1500)e),
'probes',(select results from trrb_bing_probes where day=(select max(day) from trrb_bing_reports)),
'bing',(select to_jsonb(b) from trrb_bing_reports b order by day desc limit 1),'health',(select jsonb_agg(h order by day desc) from health h),
'traffic',(select jsonb_agg(t order by day desc,engine) from (select * from trrb_search_daily order by day desc limit 28)t),
'stages',(select jsonb_agg(s order by day desc,stage) from (select * from trrb_search_summary order by day desc limit 56)s))
$$;
revoke all on function public.trrb_search_panel() from public,anon,authenticated;
grant execute on function public.trrb_search_panel() to service_role;


