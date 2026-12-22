-- Ministerial copy is no longer forced to 3500 characters. A deep file
-- still needs 3500. An ordinary bulletin publishes from 400.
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
    floor_chars := case
      when new.automation_source = 'rolling-regular' and coalesce(new.metadata->>'editorial_depth', '') = 'deep' then 3500
      else 400
    end;
    if chars < floor_chars or chars > 5600 then
      raise exception 'rolling copy length % is outside % to 5600', chars, floor_chars;
    end if;
  end if;
  return new;
end;
$$;

update public.news_candidates
set decision = 'pending',
    decision_reason = '正部级材料不足，改按普通稿重写',
    updated_at = now()
where article_id is null
  and pipeline = 'rolling-regular'
  and decision in ('retry', 'review_required')
  and collected_at > now() - interval '36 hours'
  and (
    decision_reason like '%六组可独立核对%'
    or decision_reason like '%两段任职时间%'
    or decision_reason like '%要求3500%'
    or decision_reason like '%简历未通过复核%'
    or decision_reason like '%简历或争议证据不全%'
  );
