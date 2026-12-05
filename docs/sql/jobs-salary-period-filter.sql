-- Preserve the deployed geographic search function, grants and execution settings.
-- Only replace the exact old pay predicate; fail on drift instead of overwriting other work.
do $migration$
declare
  definition text := pg_get_functiondef('public.search_public_job_feed(jsonb)'::regprocedure);
  old_predicate text := $old$and (nullif(p_options->>'salary','') is null or salary_min>=(p_options->>'salary')::numeric)$old$;
  new_predicate text := $new$and (nullif(p_options->>'salary','') is null or (salary_period=coalesce(nullif(p_options->>'salary_period',''),'hour') and salary_min>=(p_options->>'salary')::numeric))$new$;
begin
  if position(old_predicate in definition)=0 then raise exception 'Salary predicate changed; inspect before applying'; end if;
  execute replace(definition,old_predicate,new_predicate);
end
$migration$;
