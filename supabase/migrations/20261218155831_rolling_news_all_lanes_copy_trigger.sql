begin;
set local lock_timeout = '5s';
drop trigger if exists zzzzzzzz_trrb_rolling_copy_gate on public.articles;
create trigger zzzzzzzz_trrb_rolling_copy_gate
before insert or update of title,summary,content,status,metadata,automation_source,cover_image,seo_keywords
on public.articles for each row
when (new.automation_source in ('rolling-hot','rolling-regular','rolling-us'))
execute function public.trrb_rolling_copy_gate();
commit;
