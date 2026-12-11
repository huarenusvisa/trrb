create table public.social_sync_start (
  platform text primary key check (platform in ('x','facebook')),
  started_at timestamptz not null default now()
);
create table public.social_sync_delivery (
  platform text references public.social_sync_start(platform),
  article_id uuid not null,
  state text not null check (state in ('sending','sent','retry')),
  retry_at timestamptz, post_id text,
  primary key (platform,article_id)
);
alter table public.social_sync_start enable row level security;
alter table public.social_sync_delivery enable row level security;
revoke all on public.social_sync_start,public.social_sync_delivery from anon,authenticated,public;
grant select,insert,update on public.social_sync_start,public.social_sync_delivery to service_role;
create function public.social_sync_candidates(destination text)
returns table(id uuid,title text,publication_path text,cover_image text,english text)
language sql stable security invoker set search_path='' as $$
 select a.id,a.title::text,a.publication_path::text,a.cover_image::text,
 (select t.title::text from public.article_translations t where t.article_id=a.id and t.locale='en' and t.status='published' limit 1)
 from public.articles a join public.social_sync_start s on s.platform=destination
 left join public.social_sync_delivery d on d.article_id=a.id and d.platform=s.platform
 where a.published_at>=s.started_at and a.published_at<=now()
 and a.status='published' and a.visibility='public' and a.archived_at is null and a.hidden_at is null
 and (d.article_id is null or (d.state='retry' and d.retry_at<=now()))
 order by a.published_at,a.id limit 20
$$;
revoke all on function public.social_sync_candidates(text) from public,anon,authenticated;
grant execute on function public.social_sync_candidates(text) to service_role;