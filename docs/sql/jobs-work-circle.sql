-- Shared PC/iOS work circle. Author identities are service-only.
create table public.hg_work_entries (
 id uuid primary key default gen_random_uuid(), author_id uuid not null references auth.users(id),
 kind text not null check(kind in ('review','topic','comment','reply')),
 listing_id uuid references public.job_listings(id), employer_id uuid references auth.users(id),
 rating_subject text, score smallint check(score between 1 and 5),
 parent_id uuid references public.hg_work_entries(id),
 category text not null default 'experience' check(category in ('experience','rant','pay','risk')),
 experience text not null default 'consult' check(experience in ('consult','interview','worked')),
 body text not null check(length(body) between 1 and 2000), anonymous boolean not null default true,
 public_name text not null default '用户', status text not null default 'published' check(status in ('published','pending','hidden','deleted')),
 version integer not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(author_id,rating_subject),
 check((kind='review' and rating_subject is not null and score is not null and listing_id is not null) or (kind<>'review' and rating_subject is null and score is null))
);
create index on public.hg_work_entries(status,created_at desc);
create index on public.hg_work_entries(parent_id,created_at);
create index on public.hg_work_entries(listing_id);
create table public.hg_work_reports (
 id uuid primary key default gen_random_uuid(), entry_id uuid not null references public.hg_work_entries(id),
 reporter_id uuid not null references auth.users(id), reason text not null check(length(reason) between 1 and 1000),
 status text not null default 'open' check(status in ('open','resolved')), created_at timestamptz not null default now(), unique(entry_id,reporter_id)
);
create table public.hg_work_blocks (
 user_id uuid not null references auth.users(id), blocked_id uuid not null references auth.users(id), created_at timestamptz not null default now(), primary key(user_id,blocked_id), check(user_id<>blocked_id)
);
create table public.hg_work_likes (
 user_id uuid not null references auth.users(id), entry_id uuid not null references public.hg_work_entries(id), primary key(user_id,entry_id)
);
create table public.hg_work_audit (
 id bigint generated always as identity primary key, actor_id uuid references auth.users(id), entry_id uuid references public.hg_work_entries(id), action text not null, old_version jsonb, created_at timestamptz not null default now()
);
alter table public.hg_work_entries enable row level security;
alter table public.hg_work_reports enable row level security;
alter table public.hg_work_blocks enable row level security;
alter table public.hg_work_likes enable row level security;
alter table public.hg_work_audit enable row level security;
revoke all on public.hg_work_entries,public.hg_work_reports,public.hg_work_blocks,public.hg_work_likes,public.hg_work_audit from public,anon,authenticated;
grant all on public.hg_work_entries,public.hg_work_reports,public.hg_work_blocks,public.hg_work_likes,public.hg_work_audit to service_role;
grant usage,select on sequence public.hg_work_audit_id_seq to service_role;
create view public.hg_work_rating_stats with (security_invoker=true) as
 select rating_subject,count(*)::integer as count,round(avg(score),1) as average,
 count(*) filter(where score=1)::integer as stars1,count(*) filter(where score=2)::integer as stars2,
 count(*) filter(where score=3)::integer as stars3,count(*) filter(where score=4)::integer as stars4,count(*) filter(where score=5)::integer as stars5
 from public.hg_work_entries where kind='review' and status='published' group by rating_subject;
revoke all on public.hg_work_rating_stats from public,anon,authenticated;
grant select on public.hg_work_rating_stats to service_role;

-- Concurrent submissions are rate limited inside the database transaction.
create or replace function public.hg_work_insert_limit() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$ begin perform pg_advisory_xact_lock(hashtextextended(new.author_id::text,20261205)); if (select count(*) from public.hg_work_entries where author_id=new.author_id and created_at>now()-interval '1 minute')>=5 then raise exception 'Too many posts; retry in one minute' using errcode='P0001'; end if; return new; end $$;
revoke all on function public.hg_work_insert_limit() from public,anon,authenticated;
grant execute on function public.hg_work_insert_limit() to service_role;
create trigger hg_work_insert_limit before insert on public.hg_work_entries for each row execute function public.hg_work_insert_limit();
