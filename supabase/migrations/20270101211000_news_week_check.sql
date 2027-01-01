create or replace view public.trrb_search_due with (security_invoker=true) as
select a.id,a.publication_path,a.published_at,d.stage
from public.articles a cross join lateral
(select case when a.published_at<=now()-interval '168 hours' then 168
 when a.published_at<=now()-interval '72 hours' then 72
 when a.published_at<=now()-interval '24 hours' then 24
 when a.published_at<=now()-interval '6 hours' then 6 else 1 end stage) d
where a.status='published' and a.visibility='public' and a.archived_at is null and a.hidden_at is null
and (a.published_at between now()-interval '96 hours' and now()-interval '1 hour'
 or (a.published_at between now()-interval '192 hours' and now()-interval '168 hours'
 and exists(select 1 from public.trrb_search_checks c where c.article_id=a.id and c.stage=72)))
and not exists(select 1 from public.trrb_search_checks c where c.article_id=a.id and c.stage=d.stage);
revoke all on trrb_search_due from public,anon,authenticated;
grant select on trrb_search_due to service_role;
