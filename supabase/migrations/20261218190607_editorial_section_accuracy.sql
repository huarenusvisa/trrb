-- Separate reporting about American communities from government and law enforcement.
insert into public.categories (name,slug,sort_order,show_in_nav,show_on_home,show_in_navigation,
 show_on_homepage,auto_fetch,ai_rewrite,auto_publish)
values ('美国社会','us-society',65,false,false,false,false,false,false,false)
on conflict (slug) do nothing;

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
        and coalesce(new.category_name,'') not in ('中国热门头条','热门头条','中国政治','移民美国知识库','美国社会'))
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
  if new.metadata->>'human_category_override'='美国社会' then
    section:='us-society';
  elsif nullif(new.metadata->>'human_category_override','') is not null then
    return new;
  elsif review->>'article_id'=new.id::text and review->>'title'=new.title then
    section:=review->>'section';
  end if;
  if section is null or section not in ('us-crime','ice','hot-headlines','china-politics','us-politics','us-society','immigrate') then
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
create trigger zzzzb_articles_section_review before insert or update on public.articles
for each row execute function public.trrb_apply_section_review();

-- Require US jurisdiction as well as an incident. A Chinese crime report alone
-- or a foreign visitor's nationality cannot establish a US beat.
create or replace function public.enforce_china_hot_headline_category()
returns trigger language plpgsql set search_path='' as $$
declare
  target record;
  article_text text;
  target_name text;
begin
  if new.category_name not in ('热门头条', '中国热门头条') then
    return new;
  end if;

  -- The source-specific collector checks both source and edited copy. Honor
  -- that explicit classification instead of applying the old geography-only
  -- heuristic a second time. This is not a human-review override.
  if new.automation_source = 'china-hot-li-teacher-v2'
     and new.source_account = '@whyyoutouzhele'
     and new.metadata->>'source_category_qualified' = 'true'
     and new.metadata->>'category_policy_version' = 'source-social-v3'
     and new.status = 'published' then
    select id, name, slug into target
    from public.categories
    where is_active = true and slug = 'hot-headlines'
    limit 1;
    if target.id is null then
      raise exception 'Active hot-headlines category not found';
    end if;
    new.category_id := target.id;
    new.category_name := target.name;
    new.primary_section := target.slug;
    new.topic_key := 'china';
    return new;
  end if;

  if new.title ~ '(哈尔滨|贵州|南昌|长沙|黄河以南|黄河以北|南方周末)' or public.trrb_is_china_hot_headline(new.title, new.summary, new.content) then
    -- Dynamic PLUS and the existing public endpoints continue to consume the
    -- legacy key even though every user-facing label says 中国热门头条.
    new.category_name := '中国热门头条';
    return new;
  end if;

  article_text := lower(coalesce(new.title, '') || ' ' || coalesce(new.summary, '') || ' ' || left(coalesce(new.content, ''), 180));
  if article_text ~ '(美国|纽约|洛杉矶|芝加哥|新泽西|奥克兰|旧金山|加州|德州|佛州|法拉盛|联邦检方)' and article_text ~ '(警方|警察|警局|枪击|刺伤|命案|抢劫|盗窃|诈骗|纵火|酒驾|醉驾|刑事指控|嫌疑人|法院判刑)' then
    target_name := 'ICE执法与警情';
    new.primary_section := 'us-crime';
    new.topic_key := null;
  elsif article_text ~ '(白宫|美国国会|美国参议院|美国众议院|特朗普政府|川普政府|美国最高法院)' then
    target_name := '美国时政';
  else
    target_name := '重要新闻';
  end if;

  select id, name into target
  from public.categories
  where name = target_name
  order by is_active desc
  limit 1;

  new.category_name := target_name;
  new.category_id := target.id;
  return new;
end;
$$;
