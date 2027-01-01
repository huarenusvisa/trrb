begin;
create table if not exists public.news_image_archive (
 src text primary key, object_key text, display_url text, source_bytes bigint, display_bytes bigint,
 tries int default 0, retry_at timestamptz, last_error text, saved_at timestamptz
);
alter table public.news_image_archive enable row level security;
revoke all on public.news_image_archive from public,anon,authenticated;
grant select,insert,update on public.news_image_archive to service_role;
create or replace view public.news_images_pending with (security_invoker=true) as
select a.id,a.published_at,s.src,m.display_url,coalesce(m.tries,0) tries
from public.articles a cross join lateral (
 select a.cover_image src union
 select jsonb_array_elements_text(coalesce(a.metadata->'images','[]')||coalesce(a.metadata->'gallery','[]')) union
 select z[1] from regexp_matches(case when a.content like '%://%' then a.content end,
 '(?:<img[^>]*?src=["'']|!\[[^]]*\]\(|(?:^|\n)\s*)(https?://[^\s"''<>]+?\.(?:jpe?g|webp|gif|png|avif)(?:\?[^\s"''<>)]*)?)(?=[\s"''<>)]|$)','gi') z
) s left join public.news_image_archive m on s.src=m.src
where a.status='published' and a.visibility='public' and a.hidden_at is null and a.archived_at is null
and s.src ~* '^https?://' and s.src !~* '^https?://((www\.)?trrb\.net|fwiznbpsqkfgkvyznebz\.supabase\.co)/'
and (m.retry_at is null or m.retry_at<=now());
revoke all on public.news_images_pending from public,anon,authenticated;
grant select on public.news_images_pending to service_role;
create or replace function public.apply_news_image(p_id uuid,p_src text)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
declare target text; rec record; meta jsonb; k text; body text;
begin
 select display_url into target from news_image_archive where src=p_src;
 if target is null or not starts_with(target,'https://fwiznbpsqkfgkvyznebz.supabase.co/storage/v1/object/public/article-images/press/') then return false; end if;
 select metadata,content,cover_image into rec from articles where id=p_id and status='published' and visibility='public' and hidden_at is null and archived_at is null for update;
 if not found then return false; end if;
 meta:=rec.metadata;
 foreach k in array array['images','gallery'] loop
 if meta->k @> jsonb_build_array(p_src) then
 meta:=jsonb_set(meta,array[k],(select jsonb_agg(case when v=to_jsonb(p_src) then to_jsonb(target) else v end order by i) from jsonb_array_elements(meta->k) with ordinality t(v,i)));
 end if;
 end loop;
 body:=rec.content;
 if strpos(body,p_src)>0 then
 body:=replace(replace(replace(body,'src="'||p_src||'"','src="'||target||'"'),'src='''||p_src||'''','src='''||target||''''),']('||p_src||')',']('||target||')');
 body:=substr(replace(E'\n'||body||E'\n',E'\n'||p_src||E'\n',E'\n'||target||E'\n'),2);
 body:=left(body,-1);
 end if;
 if rec.cover_image is distinct from p_src and meta is not distinct from rec.metadata and body is not distinct from rec.content then return false; end if;
 update articles set cover_image=case when cover_image=p_src then target else cover_image end,metadata=meta,content=body where id=p_id;
 return true;
end $$;
revoke all on function public.apply_news_image(uuid,text) from public,anon,authenticated;
grant execute on function public.apply_news_image(uuid,text) to service_role;
commit;
