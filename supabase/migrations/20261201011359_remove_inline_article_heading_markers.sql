do $migration$
declare definition text;
begin
 select pg_get_functiondef('public.trrb_chinese_commas(text)'::regprocedure) into definition;
 if position('article-inline-hash-cleanup' in definition)=0 then
  definition:=replace(definition,E'\n t:=v;', $patch$
 -- article-inline-hash-cleanup
 v:=regexp_replace(v,'#{2,}[[:blank:]]*','','g');
 t:=v;
$patch$);
  execute definition;
 end if;
end $migration$;
