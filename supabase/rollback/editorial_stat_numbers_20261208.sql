-- Roll back only the numeral-format write integration, after checking that
-- these four production functions have not received later unrelated changes.
-- Does not change article content, first publication dates, review evidence or IDs.
-- New pure functions may remain installed and unused for audit comparison.

begin;
drop trigger if exists zzzzzzzz_articles_number_backfill_exact on public.articles;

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
 if chinese_count < 800 then
  raise exception using errcode='23514',message='news_body_minimum_800: 新闻正文至少800个汉字，须补采后发布；短讯、人工确认和待核实均不能绕过',detail='actual_chinese_chars='||chinese_count;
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

commit;

