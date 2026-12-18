-- Mandatory provider limits replace the previous optional shared limit.
-- Existing historical ledger is retained and included in this month's limit.
create table public.paid_api_policy (
 provider text primary key check(provider in ('openai','x')),
 daily_cap_micros bigint not null check(daily_cap_micros>0),
 monthly_cap_micros bigint not null check(monthly_cap_micros>0),
 timezone text not null default 'America/New_York',
 enabled boolean not null default true
);
insert into public.paid_api_policy(provider,daily_cap_micros,monthly_cap_micros)
values ('openai',20000000,600000000),('x',10000000,900000000);
alter table public.paid_api_policy enable row level security;
revoke all on public.paid_api_policy from public,anon,authenticated;
grant select,insert,update on public.paid_api_policy to service_role;
alter table public.news_cost_requests drop constraint news_cost_requests_pipeline_check;
alter table public.news_cost_requests add constraint news_cost_requests_pipeline_check check(pipeline in ('ice','china-hot','legal','operations','admin'));
update public.news_budget_policy set enforce_limits=true where id=true;
create or replace function public.news_budget_reserve(p_id uuid,p_pipeline text,p_provider text,p_phase text,p_run_id text,p_micros bigint,p_priority boolean default true)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 policy public.paid_api_policy%rowtype;
 month_start timestamptz;
 day_start timestamptz;
 month_used bigint;
 day_used bigint;
 reason text;
begin
 if p_micros is null or p_micros<=0 or p_micros>10000000 or p_pipeline is null or p_pipeline not in ('ice','china-hot','legal','operations','admin') or p_provider is null or p_provider not in ('x','openai') then
  raise exception 'invalid paid API reservation';
 end if;
 -- Every reservation and settlement locks this same singleton before reading totals.
 perform 1 from public.news_budget_policy where id=true for update;
 if not found then raise exception 'missing budget lock'; end if;
 select * into strict policy from public.paid_api_policy where provider=p_provider;
 month_start:=date_trunc('month',now() at time zone policy.timezone) at time zone policy.timezone;
 day_start:=date_trunc('day',now() at time zone policy.timezone) at time zone policy.timezone;
 if exists(select 1 from public.news_cost_requests where id=p_id) then return jsonb_build_object('allowed',false,'reason','reservation_already_used'); end if;
 select coalesce(sum(coalesce(cost_micros,reserved_micros)),0),coalesce(sum(coalesce(cost_micros,reserved_micros)) filter(where created_at>=day_start),0)
 into month_used,day_used from public.news_cost_requests where provider=p_provider and created_at>=month_start;
 reason:=case when not policy.enabled or not (select enabled from public.news_budget_policy where id=true) then 'budget_paused'
  when month_used+p_micros>policy.monthly_cap_micros then 'monthly_cap'
  when day_used+p_micros>policy.daily_cap_micros then 'daily_cap' else null end;
 if reason is not null then return jsonb_build_object('allowed',false,'reason',reason,'provider',p_provider); end if;
 insert into public.news_cost_requests(id,pipeline,provider,phase,run_id,reserved_micros)
 values(p_id,p_pipeline,p_provider,left(coalesce(p_phase,'paid-api'),100),left(coalesce(p_run_id,'unknown'),100),p_micros);
 return jsonb_build_object('allowed',true,'limits_enforced',true,'daily_cap_micros',policy.daily_cap_micros,'monthly_cap_micros',policy.monthly_cap_micros,'day_used_micros',day_used,'month_used_micros',month_used,'timezone',policy.timezone);
end $$;
revoke all on function public.news_budget_reserve(uuid,text,text,text,text,bigint,boolean) from public,anon,authenticated;
grant execute on function public.news_budget_reserve(uuid,text,text,text,text,bigint,boolean) to service_role;
notify pgrst,'reload schema';
