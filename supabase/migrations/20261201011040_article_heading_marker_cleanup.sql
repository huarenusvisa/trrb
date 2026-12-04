-- Strip Markdown heading prefixes in the existing publication formatter.
-- This keeps its review-digest and formatting-only scope protections intact.
do $migration$
declare definition text;
begin
 select pg_get_functiondef('public.trrb_chinese_commas(text)'::regprocedure) into definition;
 if position('article-heading-marker-cleanup' in definition)=0 then
  definition:=replace(definition,'begin', $patch$begin
 -- article-heading-marker-cleanup
 v:=regexp_replace(v,'(^|[\n\r]|\\n)[[:blank:]]*#{2,6}[[:blank:]]*','\1','g');
 t:=v;
$patch$);
  execute definition;
 end if;
end $migration$;
