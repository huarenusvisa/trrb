-- Render explicitly attached document images in future CMS saves only.
-- Does not update or republish existing article rows.
CREATE OR REPLACE FUNCTION public.trrb_publication_paragraph_html(input text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path TO ''
AS $fn$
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
$fn$;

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
end $function$
;

DO $test$
DECLARE image_html text;
BEGIN
 IF public.trrb_publication_paragraph_html(' 普通正文  与   空格 ') <> '<p>普通正文 与 空格</p>' THEN RAISE EXCEPTION 'Plain text changed'; END IF;
 IF public.trrb_publication_paragraph_html('<script>alert(1)</script>') <> '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>' THEN RAISE EXCEPTION 'HTML escaping changed'; END IF;
 image_html := public.trrb_publication_paragraph_html('![裁决首页](https://fwiznbpsqkfgkvyznebz.supabase.co/storage/v1/object/public/article-images/manual/2026/12/test.webp)');
 IF position('<figure' in image_html) <> 1 OR position('alt="裁决首页"' in image_html) = 0 THEN RAISE EXCEPTION 'Document image did not render'; END IF;
 IF position('<img' in public.trrb_publication_paragraph_html('![图片](https://example.com/image.png)')) > 0 THEN RAISE EXCEPTION 'External image unexpectedly allowed'; END IF;
 IF position('<img' in public.trrb_publication_paragraph_html('![图片](javascript:alert(1))')) > 0 THEN RAISE EXCEPTION 'Unsafe scheme unexpectedly allowed'; END IF;
 IF position('&lt;svg' in public.trrb_publication_paragraph_html('![<svg onload="alert(1)">](https://fwiznbpsqkfgkvyznebz.supabase.co/storage/v1/object/public/article-images/manual/test.png)')) = 0 THEN RAISE EXCEPTION 'Caption was not escaped'; END IF;
END
$test$;
