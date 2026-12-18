-- A mention in background copy (e.g. "ice" in a weather report) is not a beat.
create or replace function public.assign_article_category_from_topic()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
  target record;
  lead_text text := concat_ws(' ',new.title,new.summary);
begin
  if new.title ~* '(特朗普|川普|Donald[[:space:]]+Trump|President[[:space:]]+Trump)'
    and coalesce(new.topic_key,'') <> 'ice' then
    new.topic_key := 'trump';
  end if;
  if lower(coalesce(new.topic_key,''))='ice'
    or lower(coalesce(new.slug,'')) like 'ice-%'
    or (lead_text ~* '((^|[^a-z0-9])(ICE|ERO)([^a-z0-9]|$)|移民[及与和]?海关执法局|美国移民执法|边境移民执法)'
        and lead_text ~* '(移民执法|执法局|探员|特工|拘捕|被捕|拘留|拘押|抓捕|逮捕|遣返|递解|搜捕|驱逐出境|移民监狱|执法人员|deportation|immigration enforcement)'
        and coalesce(new.category_name,'') not in ('中国热门头条','热门头条','中国政治','移民美国知识库'))
    or (new.category_name in ('驱逐快报','驱逐新闻','ICE动态','ICE','ICE执法动态')
        and lead_text ~* '(遣返|递解|驱逐出境|移民拘留|移民执法|边境执法)') then
    select id,name into target from public.categories where slug='ice' limit 1;
    if target.id is not null then
      new.category_id:=target.id;
      new.category_name:=target.name;
      new.topic_key:='ice';
    end if;
  end if;
  return new;
end;
$$;

-- A scoped review is valid only for this exact article and headline. A later
-- CMS decision takes precedence. Keep the original desk/source audit trail.
create or replace function public.trrb_apply_section_review()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
  review jsonb := new.metadata->'section_review_v1';
  section text;
  target record;
begin
  if nullif(new.metadata->>'human_category_override','') is not null then
    return new;
  elsif review->>'article_id'=new.id::text and review->>'title'=new.title then
    section:=review->>'section';
  end if;
  if section is null or section not in ('us-crime','ice','hot-headlines','china-politics','us-politics','immigrate') then
    return new;
  end if;
  select id,name,slug into target from public.categories
  where slug=case when section in ('us-crime','ice') then 'iceandpolice' else section end
    and is_active limit 1;
  if target.id is null then raise exception 'Missing reviewed section %',section; end if;
  new.category_id:=target.id;
  new.category_name:=target.name;
  new.primary_section:=case when section='us-crime' then section else target.slug end;
  new.topic_key:=case when section='ice' then 'ice' else null end;
  if section<>'ice' then new.count_in_ice_stats:=false; end if;
  return new;
end;
$$;
revoke all on function public.trrb_apply_section_review() from public,anon,authenticated;

-- Withdraw only the temporary collection. No edits to the stories or their URLs.
do $$
declare
  retired uuid;
  a record;
begin
  select id into retired from public.categories where slug='us-society' and name='美国社会' for update;
  if retired is null then return; end if;
  for a in select * from public.articles where category_id=retired for update loop
    if a.metadata->'section_review_v1'->>'section' is distinct from 'us-society'
      or nullif(a.metadata->>'human_category_override','') is not null then
      raise exception 'Unexpected section assignment, check before retiring';
    end if;
    update public.articles set category_id=null,category_name='',primary_section='news',
      topic_key=null,metadata=metadata-'section_review_v1' where id=a.id;
    if not exists(select from public.articles b where b.id=a.id and b.category_id is null
      and b.category_name='' and b.topic_key is null and b.primary_section='news'
      and (b.title,b.summary,b.content,b.cover_image,b.published_at,b.slug,b.publication_path,b.canonical_url,
      b.visibility,b.status,b.hidden_at,b.archived_at) is not distinct from
      (a.title,a.summary,a.content,a.cover_image,a.published_at,a.slug,a.publication_path,a.canonical_url,
      a.visibility,a.status,a.hidden_at,a.archived_at)) then raise exception 'Article integrity check failed'; end if;
  end loop;
  if exists(select from public.articles where category_id=retired or category_name='美国社会' or primary_section='us-society')
    then raise exception 'Collection still in use'; end if;
  update public.categories set is_active=false,show_in_nav=false,show_in_navigation=false,
    show_on_home=false,show_on_homepage=false,include_in_sitemap=false,include_in_google_news=false,
    include_in_rss=false,auto_publish=false,auto_fetch=false,ai_rewrite=false
    where id=retired and slug='us-society';
end;
$$;
