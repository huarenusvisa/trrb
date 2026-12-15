-- Retire only the old editorial collection. Community user posts live separately.
CREATE OR REPLACE FUNCTION public.trrb_publication_before_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare section text; body text; revision text;
begin
  -- This trigger runs after existing category-routing and visibility triggers.
  if tg_op = 'UPDATE' and old.publication_path is not null then
    new.publication_path := old.publication_path;
    new.slug := old.slug;
    -- Re-home the article once while leaving all other published paths stable.
    if old.publication_path like '/chinese-community/%'
      and new.category_name in ('美国时政','中国热门头条','中国政治','ICE执法与警情','移民美国知识库')
      and new.status = 'published' and new.visibility = 'public'
      and new.hidden_at is null and new.archived_at is null then
      new.publication_path := null;
    end if;
  else
    new.publication_path := null;
  end if;
  if new.status = 'published' and new.visibility = 'public' and new.hidden_at is null and new.archived_at is null then
    if new.publication_path is null then
      if new.category_name = '移民美国知识库' or new.category_name like '移民美国·%' then section := 'immigration'; elsif new.topic_key in ('ice','trump') then section := new.topic_key;
      else
        select c.slug into section from public.categories c where c.is_active = true
          and ((new.category_id is not null and c.id = new.category_id) or (new.category_id is null and c.name = new.category_name)) limit 1;
        section := coalesce(nullif(section,''), case new.category_name
          when '重要新闻' then 'important-news' when '热门头条' then 'hot-headlines'
          when '美国时政' then 'us-politics' when '美国警情' then 'us-crime'
          when '中国官场' then 'china-officialdom' when '移民美国' then 'immigration'
          when '庇护百科' then 'asylum' when '驱逐快报' then 'deport'
          when 'ICE执法动态' then 'ice' when 'ICE执法' then 'ice' else 'news' end);
      end if;
      section := case section when 'important' then 'important-news' when 'hot' then 'hot-headlines'
        when 'politics' then 'us-politics' when 'crime' then 'us-crime' when 'china' then 'china-officialdom' else section end;
      new.publication_path := '/' || public.trrb_uri_segment(section) || '/' || public.trrb_uri_segment(coalesce(nullif(btrim(new.slug),''),new.id::text));
    end if;
    new.slug_locked := true;
    -- Knowledge pages use their existing dedicated canonical renderer.
    if coalesce(new.metadata->>'knowledge_migration_batch','') = '' then
      new.canonical_url := 'https://trrb.net' || new.publication_path;
    end if;
    body := case when btrim(regexp_replace(coalesce(new.content,''),'<[^>]*>','','g')) <> '' then new.content else coalesce(new.summary,'') end;
    select coalesce(string_agg(public.trrb_publication_paragraph_html(p),'' order by ord),'') into new.publication_html
      from regexp_split_to_table(btrim(body),E'\\r?\\n') with ordinality as x(p,ord) where btrim(p) <> '';
    if jsonb_typeof(new.metadata->'editorial_headings') = 'object' then
      for section,body in select key,value from jsonb_each_text(new.metadata->'editorial_headings') loop
        if body in ('2','3') and length(section) between 1 and 200 then
          revision := public.trrb_publication_paragraph_html(section);
          if left(revision,3)='<p>' then
            new.publication_html := replace(new.publication_html,revision,'<h'||body||'>'||substr(revision,4,length(revision)-7)||'</h'||body||'>');
          end if;
        end if;
      end loop;
    end if;
    revision := md5(jsonb_build_array(new.title,new.summary,new.content,new.category_name,new.topic_key,new.source_url,new.cover_image,new.author,new.published_at,new.metadata,new.publication_path)::text);
    new.publication_revision := revision;
    if tg_op = 'UPDATE' and old.publication_revision = revision then new.publication_updated_at := old.publication_updated_at;
    else new.publication_updated_at := now(); end if;
  else
    new.publication_html := null;
    new.publication_revision := null;
    new.publication_updated_at := null;
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.align_article_cms_category_link()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  target_slug text; requested text;
  target_id uuid;
begin
  if tg_op = 'UPDATE'
    and current_setting('trrb.editorial_number_backfill',true) = '20261208'
    and public.trrb_article_number_format_only(to_jsonb(old),to_jsonb(new),true)
  then
    new.category_id := old.category_id;
    new.category_name := old.category_name;
    new.topic_key := old.topic_key;
    new.primary_section := old.primary_section;
    new.canonical_url := old.canonical_url;
    return new;
  end if;

  if tg_op='UPDATE' and current_setting('trrb.editorial_date_backfill',true)='20261130' then
    new.category_id:=old.category_id; new.category_name:=old.category_name;
    new.topic_key:=old.topic_key; new.primary_section:=old.primary_section; new.canonical_url:=old.canonical_url;
    return new;
  end if;
  requested:=coalesce(nullif(new.metadata->>'human_category_override',''),new.category_name);
  if requested in ('中国热门头条','美国时政','中国政治','ICE执法与警情','移民美国知识库') then
    new.category_name:=requested;
  elsif requested in ('ICE','ICE执法动态','ICE执法','ICE执法追踪','驱逐快报','美国警情','美国执法与警情') then
    new.category_name:='ICE执法与警情';
  elsif requested in ('特朗普实时动态','特朗普动态','Trump','美国中期选举实时追踪') then
    new.category_name:='美国时政';
  elsif requested='习近平' then new.category_name:='中国政治';
  elsif requested='移民法官通过率' then new.category_name:='移民美国知识库';
  elsif requested='华人生活' or requested='移民社区' then
    new.category_name:=case when coalesce(new.title,'') ~* '(庇护|工卡|签证|移民资格|移民路径|绿卡|永久居留|永居|身份转换|I-?589|I-?765|I-?485|EB-?[1-5]|H-?1B)' then '移民美国知识库' else '美国时政' end;
  end if;
  if new.category_name='移民美国知识库' then new.topic_key:=null; end if;

  target_slug := case
    when new.category_name = '移民美国知识库' then 'immigrate'
    when new.category_name in ('ICE', 'ICE执法动态', 'ICE执法', 'ICE执法追踪', 'ICE新闻', '驱逐快报', '美国警情', '美国执法与警情', 'ICE执法与警情') then 'iceandpolice'
    when new.category_name in ('热门头条', '中国热门头条') then 'hot-headlines'
    when new.category_name = '美国时政' then 'us-politics'
    when new.category_name = '中国政治' then 'china-politics'
    else null
  end;
  if target_slug is not null then
    select id into target_id from public.categories where slug = target_slug and is_active = true limit 1;
    if target_id is not null then new.category_id := target_id; end if;
  end if;
  return new;
end;
$function$;

with previous as materialized (
  select id, publication_path as old_path
  from public.articles
  where publication_path like '/chinese-community/%' and status = 'published'
    and visibility = 'public' and hidden_at is null and archived_at is null
    and category_name in ('美国时政','中国热门头条','中国政治','ICE执法与警情','移民美国知识库')
), relocated as (
  update public.articles a set publication_path = null
  from previous p where a.id = p.id and a.publication_path = p.old_path
  returning a.id, p.old_path, a.publication_path
)
insert into public.url_redirects(old_path,new_path,article_id)
select lower(old_path),publication_path,id from relocated where publication_path <> old_path
on conflict(old_path) do update set new_path=excluded.new_path
where public.url_redirects.article_id=excluded.article_id;
