begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Preserve the independent source and copy review performed by the rolling desk.
-- This is an automated review, never a human-category override.
create or replace function public.trrb_apply_reviewed_rolling_category()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  section text;
  target record;
begin
  if new.status <> 'published'
     or new.automation_source not in ('rolling-hot','rolling-regular','rolling-us')
     or coalesce(new.metadata->>'category_policy_version','') <> 'rolling-reviewed-v1'
     or coalesce(new.metadata->>'source_category_qualified','') <> 'true'
     or coalesce(new.metadata->>'copy_gate','') <> 'source-review-v2'
     or nullif(new.metadata->>'human_category_override','') is not null then
    return new;
  end if;
  section := case
    when new.automation_source='rolling-hot' and new.metadata->>'desk_topic'='hot' then 'hot-headlines'
    when new.automation_source='rolling-regular' and new.metadata->>'desk_topic' in ('2','3') then 'china-politics'
    when new.automation_source='rolling-us' and new.metadata->>'desk_topic'='0' then 'iceandpolice'
    when new.automation_source='rolling-us' and new.metadata->>'desk_topic'='1' then 'us-politics'
    else null
  end;
  if section is null then raise exception 'rolling source does not match its reviewed section'; end if;
  select id,name,slug into target from public.categories where slug=section and is_active=true limit 1;
  if target.id is null then raise exception 'rolling reviewed section missing'; end if;
  new.category_id := target.id;
  new.category_name := target.name;
  new.primary_section := target.slug;
  new.topic_key := case
    when section='iceandpolice' then 'ice'
    when section='us-politics' and new.title ~* '(特朗普|川普|Donald[[:space:]]+Trump)' then 'trump'
    else null
  end;
  return new;
end;
$$;
revoke all on function public.trrb_apply_reviewed_rolling_category() from public,anon,authenticated;
drop trigger if exists zzz0_articles_reviewed_rolling_category on public.articles;
create trigger zzz0_articles_reviewed_rolling_category
before insert or update on public.articles
for each row execute function public.trrb_apply_reviewed_rolling_category();

create or replace function public.trrb_rolling_copy_gate()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.status='published' and new.automation_source in ('rolling-regular','rolling-hot','rolling-us') then
    if coalesce(new.metadata->>'copy_gate','') <> 'source-review-v2'
       or new.content ~* '(fanzei\.net|teapawt\.net|社会各界呼吁|有待进一步核实|公众普遍关注|引发广泛关注|\[.{1,70}\]\()'
       or coalesce(cardinality(string_to_array(new.seo_keywords,',')),0) <> 5
       or coalesce(new.cover_image,'') = ''
       or length(regexp_replace(coalesce(new.content,''),'[^一-龥]','','g')) not between
          (case when new.automation_source='rolling-regular' then 3500 else 800 end) and 5600 then
      raise exception 'rolling copy needs source review, clean body, cover and five tags';
    end if;
  end if;
  return new;
end;
$$;

-- The new desk owns the combined 20-article US quota. Legacy ICE/Trump jobs
-- retain their separate disabled switches so they cannot publish a second batch.
insert into public.automation_controls(control_key,display_name,enabled,description,sort_order)
values('us_news','美国新闻每日20篇',true,'ICE移民执法、美国政治、特朗普动态合计20篇；由rolling-us统一计数，BIA保持手动。',35)
on conflict(control_key) do update set enabled=true,description=excluded.description,updated_at=now();
update public.categories set auto_fetch=true,ai_rewrite=true,auto_publish=true
where slug in ('iceandpolice','us-politics') and is_active=true;
commit;
