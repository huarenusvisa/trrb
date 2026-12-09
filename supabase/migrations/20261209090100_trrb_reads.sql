create table public.trrb_reads (
 id uuid primary key, visitor uuid not null, at_time timestamptz not null default now(),
 path text not null, headline text, section text, channel text, device text, country text, region text, city text,
 seconds integer default 0, finished boolean default false
);
alter table public.trrb_reads enable row level security;
revoke all on public.trrb_reads from anon,authenticated,public;
grant select,insert,update on public.trrb_reads to service_role;
create index trrb_reads_time on public.trrb_reads(at_time);
create index trrb_reads_visitor on public.trrb_reads(visitor,at_time);
create function public.trrb_audience(d1 date,d2 date) returns jsonb language sql stable set search_path=public,pg_temp as $$
with r as materialized(select *, (at_time at time zone 'Asia/Shanghai')::date as visit_day from trrb_reads where at_time>=d1::timestamp at time zone 'Asia/Shanghai' and at_time<(d2+1)::timestamp at time zone 'Asia/Shanghai'),
v as (select distinct visitor from r),
groups as (select k,label,count(*) n from r cross join lateral(values
('day',visit_day::text),('channel',channel),('device',device),('country',country),('region',region),('city',city),
('section',case when headline is not null then section end)) t(k,label) where label is not null group by k,label),
ranked as(select *,row_number() over(partition by k order by n desc,label) pos from groups),
top as(select path,max(headline) label,count(*) n from r where headline is not null group by path order by n desc limit 20)
select jsonb_build_object('pv',count(*),'uv',(select count(*) from v),'returning',(select count(*) from v where exists(select from trrb_reads t where t.visitor=v.visitor and t.at_time<d1::timestamp at time zone 'Asia/Shanghai')),
'reads',count(headline),'time',round(avg(seconds) filter(where headline is not null)),'rate',round(100*avg(finished::int) filter(where headline is not null),1),
'first',(select min(at_time) from trrb_reads),'rows',(select jsonb_agg(ranked order by k,pos) from ranked where pos<=12 or k='day'),'top',(select jsonb_agg(top order by n desc) from top)) from r
$$;
revoke all on function public.trrb_audience(date,date) from public,anon,authenticated;
grant execute on function public.trrb_audience(date,date) to service_role;
select cron.schedule('trrb-reads-retention','17 19 * * *',$task$delete from public.trrb_reads where at_time<now()-interval '180 days'$task$);
notify pgrst,'reload schema';
