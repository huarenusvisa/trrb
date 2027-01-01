create table if not exists public.trrb_art_conflict(article_id uuid primary key references public.articles(id) on delete cascade,revision timestamptz,checked_at timestamptz default now());
alter table public.trrb_art_conflict enable row level security;
revoke all on trrb_art_conflict from public,anon,authenticated;
grant select,insert,update on trrb_art_conflict to service_role;
create or replace view public.trrb_art_queue with(security_invoker=true) as
select a.id,a.title,a.category_name,a.updated_at,a.published_at from public.articles a where a.status='published' and a.visibility='public' and a.archived_at is null and a.hidden_at is null and a.published_at<now()-interval '96 hours' and coalesce(a.cover_image,'')='' and a.updated_at is not null and coalesce(a.metadata->>'no_cover','')<>'true' and coalesce(a.metadata->>'publication_scope','')<>'topic_only' and not exists(select 1 from trrb_art_conflict c where c.article_id=a.id and c.revision=a.updated_at);
revoke all on trrb_art_queue from public,anon,authenticated;
grant select on trrb_art_queue to service_role;
create or replace function public.trrb_archive_art(p_id uuid,p_at timestamptz,p_url text) returns boolean language plpgsql security invoker set search_path=public as $$
declare a articles%rowtype; b articles%rowtype;
begin
 if p_url is null or p_url !~ '^https://fwiznbpsqkfgkvyznebz[.]supabase[.]co/storage/v1/object/public/article-images/newsroom/[0-9a-f]{64}[.]png$' then return false; end if;
 select * into a from articles where id=p_id and status='published' and visibility='public' and archived_at is null and hidden_at is null and published_at<now()-interval '96 hours' and coalesce(cover_image,'')='' and updated_at=p_at and coalesce(metadata->>'no_cover','')<>'true' and coalesce(metadata->>'publication_scope','')<>'topic_only' for update skip locked;
 if not found then return false;end if;
 update articles set metadata=(coalesce(a.metadata,'{}'::jsonb)-'news_style')||'{"image_origin":"staff","news_style":"headline-card"}'::jsonb,cover_image=p_url,image_alt='唐人日报编辑部制作的新闻题图，非现场照片' where id=p_id returning * into b;
 if not found or b.metadata is distinct from ((coalesce(a.metadata,'{}'::jsonb)-'news_style')||'{"image_origin":"staff","news_style":"headline-card"}'::jsonb) or (to_jsonb(a)-array['metadata','updated_at','cover_image','image_alt','publication_revision','publication_updated_at']) is distinct from (to_jsonb(b)-array['metadata','updated_at','cover_image','image_alt','publication_revision','publication_updated_at']) then raise exception 'unrelated field changed' using errcode='PT409';end if;
 return true;
exception when sqlstate 'PT409' then
 insert into trrb_art_conflict(article_id,revision) values(p_id,p_at) on conflict(article_id) do update set revision=excluded.revision,checked_at=now();
 return false;
end;$$;
revoke all on function public.trrb_archive_art(uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.trrb_archive_art(uuid,timestamptz,text) to service_role;


