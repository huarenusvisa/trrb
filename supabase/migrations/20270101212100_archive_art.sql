create or replace function public.trrb_archive_art(p_id uuid,p_at timestamptz,p_url text) returns boolean language plpgsql security invoker set search_path=public as $$
declare a articles%rowtype; b articles%rowtype;
begin
 if p_url is null or p_url !~ '^https://fwiznbpsqkfgkvyznebz[.]supabase[.]co/storage/v1/object/public/article-images/newsroom/[0-9a-f]{64}[.]png$' then return false; end if;
 select * into a from articles where id=p_id and status='published' and visibility='public' and archived_at is null and hidden_at is null and published_at<now()-interval '96 hours' and coalesce(cover_image,'')='' and updated_at=p_at and coalesce(metadata->>'no_cover','')<>'true' and coalesce(metadata->>'publication_scope','')<>'topic_only' for update skip locked;
 if not found then return false;end if;
 update articles set metadata=(coalesce(a.metadata,'{}'::jsonb)-'news_style')||'{"image_origin":"staff","news_style":"headline-card"}'::jsonb,cover_image=p_url,image_alt='唐人日报编辑部制作的新闻题图，非现场照片' where id=p_id returning * into b;
 if not found or b.metadata is distinct from ((coalesce(a.metadata,'{}'::jsonb)-'news_style')||'{"image_origin":"staff","news_style":"headline-card"}'::jsonb) or (to_jsonb(a)-array['metadata','updated_at','cover_image','image_alt','publication_revision','publication_updated_at']) is distinct from (to_jsonb(b)-array['metadata','updated_at','cover_image','image_alt','publication_revision','publication_updated_at']) then raise exception 'unrelated field changed';end if;
 return true;
end;$$;
revoke all on function public.trrb_archive_art(uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.trrb_archive_art(uuid,timestamptz,text) to service_role;

