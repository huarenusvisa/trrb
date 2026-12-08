-- Normalize article copy at the existing common write boundary. This migration
-- does not publish articles, change schedules, or update any existing article.
-- The preceding pure formatter migration must be installed first.
create or replace function public.trrb_article_editorial_digits(value text)
returns text language sql immutable security invoker set search_path = '' as $$
  -- The same protected-token scanner handles numbers and calendar dates. Running
  -- the old date formatter first would alter quoted dates and names such as 五月花号.
  select public.trrb_editorial_number_digits(public.trrb_chinese_commas(value));
$$;

-- An exact proof for a cosmetic update of existing public copy or a draft. Comparing
-- the entire remaining row protects identity, publication state/dates, source
-- fields, metadata evidence/approval flags, media, author and future columns.
-- Only the two already-matching content digests may follow the transformed text.
create or replace function public.trrb_article_number_format_only(
  before_row jsonb, after_row jsonb, ignore_category_routing boolean default false
)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
declare
  field_name text;
  excluded_fields text[] := array[
    'title','content','summary','seo_title','seo_description','metadata',
    'updated_at','publication_html','publication_revision','publication_updated_at'
  ];
  before_hash text;
  after_hash text;
  expected_metadata jsonb := before_row->'metadata';
begin
  if coalesce(before_row->>'status','') not in ('published','draft')
    or after_row->>'status' is distinct from before_row->>'status'
    or after_row->'visibility' is distinct from before_row->'visibility'
    or (before_row->>'status' = 'published'
        and coalesce(before_row->>'visibility','public') <> 'public')
  then return false; end if;

  foreach field_name in array array['title','content','summary','seo_title','seo_description'] loop
    if after_row->>field_name is distinct from
      public.trrb_article_editorial_digits(before_row->>field_name)
    then return false; end if;
  end loop;

  -- Earlier legacy category triggers can run on a content-only UPDATE. Their
  -- temporary routing changes are allowed only before the final restore/check.
  if ignore_category_routing then
    excluded_fields := excluded_fields || array[
      'category_id','category_name','topic_key','primary_section','canonical_url'
    ];
  end if;
  if (before_row - excluded_fields) is distinct from (after_row - excluded_fields)
  then return false; end if;

  before_hash := encode(sha256(convert_to(
    coalesce(before_row->>'title','') || chr(10) || coalesce(before_row->>'content',''),
    'UTF8'
  )),'hex');
  after_hash := encode(sha256(convert_to(
    coalesce(after_row->>'title','') || chr(10) || coalesce(after_row->>'content',''),
    'UTF8'
  )),'hex');
  if before_hash <> after_hash then
    if expected_metadata->>'reviewed_content_sha256' = before_hash then
      expected_metadata := jsonb_set(expected_metadata,
        '{reviewed_content_sha256}',to_jsonb(after_hash));
    end if;
    if expected_metadata#>>'{publisher_authorized_release,content_sha256}' = before_hash then
      expected_metadata := jsonb_set(expected_metadata,
        '{publisher_authorized_release,content_sha256}',to_jsonb(after_hash));
    end if;
  end if;
  return after_row->'metadata' is not distinct from expected_metadata;
end;
$$;

-- Preserve the current trigger definitions and all their unrelated business
-- rules. Fail the migration if the expected normalization boundary has moved.
do $migration$
declare
  definition text;
  field_name text;
  expected_expression text;
  replacement_expression text;
  injected_block text;
begin
  select pg_get_functiondef('public.trrb_normalize_article_commas()'::regprocedure)
    into definition;
  foreach field_name in array array['title','content','summary','seo_title','seo_description'] loop
    expected_expression := 'public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.' || field_name || '))';
    replacement_expression := 'public.trrb_article_editorial_digits(new.' || field_name || ')';
    if position(replacement_expression in definition) = 0 then
      if position(expected_expression in definition) = 0 then
        raise exception 'Article number formatter boundary moved for %',field_name;
      end if;
      definition := replace(definition,expected_expression,replacement_expression);
    end if;
  end loop;
  -- Keep the existing before/after digest comparison, never create an approval.
  execute definition;

  select pg_get_functiondef('public.enforce_news_office_and_scope()'::regprocedure)
    into definition;
  if position('trrb_article_number_format_only' in definition) = 0 then
    injected_block := $block$
  -- Explicit, exact cosmetic maintenance; a draft remains a draft.
  if tg_op = 'UPDATE'
    and current_setting('trrb.editorial_number_backfill',true) = '20261208'
    and public.trrb_article_number_format_only(to_jsonb(old),to_jsonb(new),true)
  then return new; end if;
$block$;
    if definition !~* '\mbegin\M' then raise exception 'Scope guard has no body'; end if;
    definition := regexp_replace(definition,'\mbegin\M','begin' || injected_block,'i');
    execute definition;
  end if;

  select pg_get_functiondef('public.align_article_cms_category_link()'::regprocedure)
    into definition;
  if position('trrb_article_number_format_only' in definition) = 0 then
    injected_block := $block$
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
$block$;
    if definition !~* '\mbegin\M' then raise exception 'Category guard has no body'; end if;
    definition := regexp_replace(definition,'\mbegin\M','begin' || injected_block,'i');
    execute definition;
  end if;

  select pg_get_functiondef('public.enforce_news_body_minimum()'::regprocedure)
    into definition;
  if position('trrb_article_number_format_only' in definition) = 0 then
    injected_block := $block$
  -- New articles, draft releases, visibility changes and substantive edits
  -- still reach the existing 800-Han-character check after normalization.
  if tg_op = 'UPDATE'
    and old.status = 'published' and new.status = 'published'
    and coalesce(old.visibility,'public') = 'public'
    and coalesce(new.visibility,'public') = 'public'
    and public.trrb_article_number_format_only(to_jsonb(old),to_jsonb(new),false)
  then return new; end if;
$block$;
    if definition !~* '\mbegin\M' then raise exception 'Minimum guard has no body'; end if;
    definition := regexp_replace(definition,'\mbegin\M','begin' || injected_block,'i');
    execute definition;
  end if;
end;
$migration$;

-- Validate again after all existing routing/rendering triggers. The maintenance
-- flag never grants permission to change source evidence, publication dates,
-- status, classification, approval flags, or article identity even for long copy.
create or replace function public.trrb_assert_article_number_backfill()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
    and current_setting('trrb.editorial_number_backfill',true) = '20261208'
    and not public.trrb_article_number_format_only(to_jsonb(old),to_jsonb(new),false)
  then
    raise exception using errcode='23514',
      message='editorial_number_backfill_must_be_format_only: 数字格式维护不得改变事实、来源、审核、分类或发布状态';
  end if;
  return new;
end;
$$;

drop trigger if exists zzzzzzzz_articles_number_backfill_exact on public.articles;
create trigger zzzzzzzz_articles_number_backfill_exact
before update on public.articles for each row
execute function public.trrb_assert_article_number_backfill();
