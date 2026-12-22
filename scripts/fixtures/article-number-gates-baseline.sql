-- Read-only production function snapshot taken on 2026-12-08 for an isolated

-- PGlite regression database. No production article data is included.

-- These definitions are the pre-number-formatting guard behavior.

CREATE OR REPLACE FUNCTION public.news_office_title_error(value text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
declare sentence text;
begin
  foreach sentence in array regexp_split_to_array(coalesce(value,''), E'[。！？!?\\n]') loop
    if sentence ~* '(?<![此之以])前[[:space:]]*(美国|美國)?[[:space:]]*(总统|總統)[[:space:]]*(唐纳德[·・[:space:]]*|唐納德[·・[:space:]]*)?(特朗普|川普)|former[[:space:]]+(US[[:space:]]+|U[.]S[.][[:space:]]+)?president[[:space:]]+(Donald[[:space:]]+)?Trump|(特朗普|川普)[[:space:]]*前(总统|總統)'
       and not (sentence ~ '202[1-4]' and sentence ~* '时任|時任|当时|當時|then[- ]') then return true; end if;
  end loop;
  return false;
end $function$;

CREATE OR REPLACE FUNCTION public.trrb_chinese_commas(v text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare t text:=v; tokens text[]:='{}'; m text[]; i integer;
begin
 -- article-heading-marker-cleanup
 v:=regexp_replace(v,'(^|[\n\r]|\\n)[[:blank:]]*#{2,6}[[:blank:]]*','\1','g');
 -- article-inline-hash-cleanup
 v:=regexp_replace(v,'#{2,}[[:blank:]]*','','g');
 t:=v;


 if v is null or v !~ '[㐀-鿿]' or position(',' in v)=0 then return v; end if;
 -- Preserve URLs, HTML syntax, fenced/inline code and grouped numeric literals.
 for m in select regexp_matches(v,'(https?://[^[:space:]<>"，。]+|<[^>]+>|```[^`]*```|`[^`]+`|[0-9]+(?:,[0-9]{3})+(?:\.[0-9]+)?)','g') loop
   tokens:=array_append(tokens,m[1]);
   t:=replace(t,m[1],chr(1)||array_length(tokens,1)::text||chr(2));
 end loop;
 t:=replace(t,',','，');
 if array_length(tokens,1)>0 then
  for i in reverse array_length(tokens,1)..1 loop t:=replace(t,chr(1)||i::text||chr(2),tokens[i]); end loop;
 end if;
 return t;
end $function$;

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

CREATE OR REPLACE FUNCTION public.trrb_publication_paragraph_html(input text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE value text; matched text[]; caption text; uri text;
BEGIN
 value := btrim(regexp_replace(coalesce(input,''),'\s+',' ','g'));
 matched := regexp_match(value, '^!\[([^\[\]]{1,240})\]\((https://fwiznbpsqkfgkvyznebz[.]supabase[.]co/storage/v1/object/public/article-images/[A-Za-z0-9._~/%-]+)\)$');
 IF matched IS NOT NULL THEN
  caption := replace(replace(replace(replace(replace(matched[1],'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),'''','&#039;');
  uri := matched[2];
  RETURN '<figure class="article-document"><a href="' || uri || '" target="_blank" rel="noopener noreferrer"><img src="' || uri || '" alt="' || caption || '" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;max-width:980px;margin:24px auto 8px"></a><figcaption>' || caption || '</figcaption></figure>';
 END IF;
 RETURN '<p>' || replace(replace(replace(replace(replace(value,'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),'''','&#039;') || '</p>';
END
$function$;

CREATE OR REPLACE FUNCTION public.trrb_uri_segment(value text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE STRICT
 SET search_path TO ''
AS $function$
declare bytes bytea := convert_to(value, 'UTF8'); result text := ''; b int;
begin
  for i in 0..length(bytes)-1 loop
    b := get_byte(bytes,i);
    if b between 48 and 57 or b between 65 and 90 or b between 97 and 122 or b in (33,39,40,41,42,45,46,95,126) then
      result := result || chr(b);
    else result := result || '%' || upper(lpad(to_hex(b),2,'0')); end if;
  end loop;
  return result;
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
  if tg_op='UPDATE' and current_setting('trrb.editorial_date_backfill',true)='20261130' then
    new.category_id:=old.category_id; new.category_name:=old.category_name;
    new.topic_key:=old.topic_key; new.primary_section:=old.primary_section; new.canonical_url:=old.canonical_url;
    return new;
  end if;
  requested:=coalesce(nullif(new.metadata->>'human_category_override',''),new.category_name);
  if requested in ('中国热门头条','美国时政','中国政治','ICE执法与警情','移民美国知识库','华人生活') then
    new.category_name:=requested;
  elsif requested in ('ICE','ICE执法动态','ICE执法','ICE执法追踪','驱逐快报','美国警情','美国执法与警情') then
    new.category_name:='ICE执法与警情';
  elsif requested in ('特朗普实时动态','特朗普动态','Trump','美国中期选举实时追踪') then
    new.category_name:='美国时政';
  elsif requested='习近平' then new.category_name:='中国政治';
  elsif requested='移民法官通过率' then new.category_name:='移民美国知识库';
  elsif requested='移民社区' then
    new.category_name:=case when coalesce(new.title,'') ~* '(庇护|工卡|签证|移民资格|移民路径|绿卡|永久居留|永居|身份转换|I-?589|I-?765|I-?485|EB-?[1-5]|H-?1B)' then '移民美国知识库' else '华人生活' end;
  end if;
  if new.category_name='移民美国知识库' then new.topic_key:=null; end if;

  target_slug := case
    when new.category_name = '移民美国知识库' then 'immigrate'
    when new.category_name = '华人生活' then 'chinese-community'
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

CREATE OR REPLACE FUNCTION public.assign_article_category_from_topic()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  target record;
  body_text text;
begin
  body_text := coalesce(new.title, '') || ' ' || coalesce(new.summary, '') || ' ' || coalesce(new.content, '');

  if body_text ~* '(特朗普|川普|Donald[[:space:]]+Trump|President[[:space:]]+Trump)' then
    new.topic_key := 'trump';
  end if;

  if lower(coalesce(new.topic_key, '')) = 'ice'
     or lower(coalesce(new.slug, '')) like 'ice-%'
     or body_text ~* '(\mICE\M|\mERO\M|\mHSI\M|\mCBP\M|\mDHS\M|移民及海关执法局|移民海关执法局|美国移民执法|边境移民执法)'
     or (
       new.category_name in ('驱逐快报','驱逐新闻','ICE动态','ICE','ICE执法动态')
       and body_text ~* '(遣返|递解|驱逐出境|移民拘留|移民执法|边境执法)'
     ) then
    select id, name into target
    from public.categories
    where lower(slug) = 'ice'
    limit 1;

    if target.id is not null then
      new.category_id := target.id;
      new.category_name := target.name;
      new.topic_key := 'ice';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_news_body_minimum()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare body_text text; chinese_count integer; news_row boolean;
begin
 if new.status <> 'published' or coalesce(new.visibility,'public') <> 'public' then return new; end if;
 if tg_op='UPDATE' then
   if old.status='published' and coalesce(old.visibility,'public')='public' and (new.content is not distinct from old.content or new.content is not distinct from public.trrb_chinese_commas(old.content) or new.content is not distinct from public.trrb_editorial_date_digits(public.trrb_chinese_commas(old.content))) then return new; end if;
 end if;
 news_row := coalesce(new.category_name,'') ~ '(ICE|美国时政|中國政治|中国政治|中国热门头条|重要新闻|热门头条)'
   or coalesce(new.automation_source,'') like 'china-hot-%'
   or coalesce(new.metadata,'{}'::jsonb) ?| array['event_fingerprint','ice_story_id','ice_story_uuid','official_content_route'];
 if not news_row or new.metadata->>'generated_by'='immigration-knowledge-daily' then return new; end if;
 body_text := regexp_replace(coalesce(new.content,''),'<(script|style)\y[^>]*>[\s\S]*?</\1>','','gi');
 body_text := regexp_replace(body_text,'<[^>]*>','','g');
 body_text := regexp_replace(body_text,'https?://[^[:space:]]+','','g');
 chinese_count := char_length(regexp_replace(body_text,'[^㐀-鿿]','','g'));
 if chinese_count < 400 then
  raise exception using errcode='23514',message='news_body_minimum_400: 新闻正文至少400个汉字。事实写完即可发布，不得用空话凑字；不足400字不能发布',detail='actual_chinese_chars='||chinese_count;
 end if;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.enforce_news_office_and_scope()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare value text; event_at timestamptz;
begin
   if tg_op='UPDATE' and current_setting('trrb.editorial_date_backfill',true)='20261130'
    and new.title is not distinct from public.trrb_editorial_date_digits(public.trrb_chinese_commas(old.title))
    and new.content is not distinct from public.trrb_editorial_date_digits(public.trrb_chinese_commas(old.content))
    and new.source_url is not distinct from old.source_url
    and new.status is not distinct from old.status
    and new.visibility is not distinct from old.visibility then
     return new;
   end if;

  if new.status <> 'published' then return new; end if;
  event_at := coalesce(new.published_at, now());
  if event_at >= '2025-01-20 17:00:00+00' and event_at < '2029-01-20 17:00:00+00' then
    if public.news_office_title_error(new.title) or public.news_office_title_error(new.summary)
       or public.news_office_title_error(new.content) or public.news_office_title_error(new.seo_title) then
      raise exception using errcode='23514', message='人物任职称谓错误：当前任期特朗普不得称前总统。历史语境须明确2021至2024年日期及当时身份。';
    end if;
  end if;
  -- Existing published copy may receive punctuation-only maintenance.
  -- Publishing state, source, category, dates and all editorial text must be unchanged
  -- except for the already-tested comma normalizer. New or substantive edits still validate.
  if tg_op='UPDATE' then
    if old.status='published' and new.status=old.status
      and new.visibility is not distinct from old.visibility
      and new.category_id is not distinct from old.category_id
      and new.category_name is not distinct from old.category_name
      and new.source_url is not distinct from old.source_url
      and new.published_at is not distinct from old.published_at
      and new.title is not distinct from public.trrb_chinese_commas(old.title)
      and new.summary is not distinct from public.trrb_chinese_commas(old.summary)
      and new.content is not distinct from public.trrb_chinese_commas(old.content)
      and new.seo_title is not distinct from public.trrb_chinese_commas(old.seo_title)
    then return new; end if;
  end if;
  value := concat_ws(' ',new.title,new.summary,new.content);
  if value ~* 'Russia|Russian|Moscow|Sochi|Kremlin|United Kingdom|British|France|French|Germany|German|India|Indian|Brazil|South Africa|俄罗斯|俄羅斯|俄国|俄國|莫斯科|索契|克里姆林|英国|英國|法国|法國|德国|德國|印度|巴西|南非'
     and value !~* '\m(U[.]?S[.]?|United States|American|White House|ICE|ERO|HSI|DHS|CBP|USCIS|FBI|DOJ|IRS|Trump|Biden|China|Chinese|Beijing|New York|California|Los Angeles|San Francisco|Texas|Florida)\M|美国|美國|美方|白宫|白宮|特朗普|川普|拜登|纽约|紐約|加州|洛杉矶|洛杉磯|旧金山|舊金山|德州|佛罗里达|佛羅里達|中国|中國|中共|习近平|習近平|中美|中俄|美俄' then
    raise exception using errcode='23514', message='采编范围不符：第三国国内事件须有可核实的中国或美国实际关联，不得因最高法院、总统、警方等泛称自动归入美国新闻。';
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.trrb_normalize_article_commas()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare before_hash text; after_hash text;
begin
 before_hash:=encode(sha256(convert_to(coalesce(new.title,'')||chr(10)||coalesce(new.content,''),'UTF8')),'hex');
 new.title:=public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.title));
 new.content:=public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.content));
 new.summary:=public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.summary));
 new.seo_title:=public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.seo_title));
 new.seo_description:=public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.seo_description));
 after_hash:=encode(sha256(convert_to(coalesce(new.title,'')||chr(10)||coalesce(new.content,''),'UTF8')),'hex');
 -- Carry forward an already matching digest only for this punctuation transform.
 -- Never create review flags or approve a revision whose input digest mismatches.
 if before_hash<>after_hash then
  if new.metadata->>'reviewed_content_sha256'=before_hash then
   new.metadata:=jsonb_set(new.metadata,'{reviewed_content_sha256}',to_jsonb(after_hash));
  end if;
  if new.metadata#>>'{publisher_authorized_release,content_sha256}'=before_hash then
   new.metadata:=jsonb_set(new.metadata,'{publisher_authorized_release,content_sha256}',to_jsonb(after_hash));
  end if;
 end if;
 return new;
end $function$;

