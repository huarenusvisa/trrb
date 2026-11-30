do $$
declare definition text;
begin
 select pg_get_functiondef('public.trrb_normalize_article_commas()'::regprocedure) into definition;
 if position('trrb_editorial_date_digits' in definition)=0 then
  definition:=replace(definition,'public.trrb_chinese_commas(new.title)','public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.title))');
  definition:=replace(definition,'public.trrb_chinese_commas(new.content)','public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.content))');
  definition:=replace(definition,'public.trrb_chinese_commas(new.summary)','public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.summary))');
  definition:=replace(definition,'public.trrb_chinese_commas(new.seo_title)','public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.seo_title))');
  definition:=replace(definition,'public.trrb_chinese_commas(new.seo_description)','public.trrb_editorial_date_digits(public.trrb_chinese_commas(new.seo_description))');
  execute definition;
 end if;
 select pg_get_functiondef('public.enforce_news_body_minimum()'::regprocedure) into definition;
 if position('trrb_editorial_date_digits' in definition)=0 then
  definition:=replace(definition,'new.content is not distinct from public.trrb_chinese_commas(old.content)','new.content is not distinct from public.trrb_chinese_commas(old.content) or new.content is not distinct from public.trrb_editorial_date_digits(public.trrb_chinese_commas(old.content))');
  execute definition;
 end if;
end $$;
