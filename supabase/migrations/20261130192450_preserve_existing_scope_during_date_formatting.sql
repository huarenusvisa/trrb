do $$
declare definition text;
begin
 select pg_get_functiondef('public.enforce_news_office_and_scope()'::regprocedure) into definition;
 if position('trrb.editorial_date_backfill' in definition)=0 then
  definition:=replace(definition,'begin', $patch$begin
   if tg_op='UPDATE' and current_setting('trrb.editorial_date_backfill',true)='20261130'
    and new.title is not distinct from public.trrb_editorial_date_digits(public.trrb_chinese_commas(old.title))
    and new.content is not distinct from public.trrb_editorial_date_digits(public.trrb_chinese_commas(old.content))
    and new.source_url is not distinct from old.source_url
    and new.status is not distinct from old.status
    and new.visibility is not distinct from old.visibility then
     return new;
   end if;
$patch$);
  execute definition;
 end if;
end $$;
