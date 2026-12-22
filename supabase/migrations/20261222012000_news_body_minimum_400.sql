-- Ordinary news may publish once the facts are written, from 400 Han
-- characters. Empty padding to 800 is no longer required. Deep reports are
-- unchanged and still enforced by the editorial policy, not this floor.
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
