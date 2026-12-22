-- The ordinary-news floor is 400 Han characters. The rolling publish trigger
-- still rejected hot and US copy below 800, so finished short articles never
-- reached the article table. Remove that 800-character band. Deep regular
-- copy stays 3500 to 5600. Cover, five tags and clean-body checks stay.
do $$
declare definition text;
begin
  select pg_get_functiondef('public.enforce_news_body_minimum()'::regprocedure) into definition;
  definition := replace(definition, 'if chinese_count < 800 then', 'if chinese_count < 400 then');
  definition := replace(
    definition,
    'news_body_minimum_800: 新闻正文至少800个汉字，须补采后发布；短讯、人工确认和待核实均不能绕过',
    'news_body_minimum_400: 新闻正文至少400个汉字。事实写完即可发布，不得用空话凑字；不足400字不能发布'
  );
  definition := replace(definition, 'existing 800-Han-character check', 'existing 400-Han-character check');
  execute definition;
end $$;

create or replace function public.trrb_rolling_copy_gate()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  chars integer;
  floor_chars integer;
begin
  if new.status = 'published' and new.automation_source in ('rolling-regular', 'rolling-hot', 'rolling-us') then
    if coalesce(new.metadata->>'copy_gate', '') <> 'source-review-v2'
       or new.content ~* '(fanzei\.net|teapawt\.net|社会各界呼吁|有待进一步核实|公众普遍关注|引发广泛关注|\[.{1,70}\]\()'
       or coalesce(cardinality(string_to_array(new.seo_keywords, ',')), 0) <> 5
       or coalesce(new.cover_image, '') = '' then
      raise exception 'rolling copy needs source review, clean body, cover and five tags';
    end if;
    chars := length(regexp_replace(coalesce(new.content, ''), '[^一-龥]', '', 'g'));
    floor_chars := case when new.automation_source = 'rolling-regular' then 3500 else 400 end;
    if chars < floor_chars or chars > 5600 then
      raise exception 'rolling copy length % is outside % to 5600', chars, floor_chars;
    end if;
  end if;
  return new;
end;
$$;

-- Finished copies rejected only by the old 800-character gate go back to the
-- desk. Other holds (duplicates, stale sources, missing facts) stay held.
update public.news_candidates
set decision = 'pending',
    decision_reason = '800字入库闸已删除，已写完的稿重新发布',
    updated_at = now()
where article_id is null
  and decision in ('retry', 'review_required')
  and decision_reason like '%rolling copy needs source review%'
  and collected_at > now() - interval '36 hours';
