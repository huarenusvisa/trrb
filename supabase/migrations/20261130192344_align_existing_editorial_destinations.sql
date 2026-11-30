do $$
declare definition text;
begin
 select pg_get_functiondef('public.align_article_cms_category_link()'::regprocedure) into definition;
 if position('trrb.editorial_date_backfill' in definition)=0 then
  definition:=replace(definition,'target_slug text;','target_slug text; requested text;');
  definition:=replace(definition,'begin', $patch$begin
  if tg_op='UPDATE' and current_setting('trrb.editorial_date_backfill',true)='20261130' then
    new.category_id:=old.category_id; new.category_name:=old.category_name;
    new.topic_key:=old.topic_key; new.primary_section:=old.primary_section; new.canonical_url:=old.canonical_url;
    return new;
  end if;
  requested:=coalesce(nullif(new.metadata->>'human_category_override',''),new.category_name);
  if requested in ('中国热门头条','美国时政','中国政治','ICE执法与警情','移民美国知识库','华人生活') then
    new.category_name:=requested;
  elsif requested in ('ICE','ICE执法动态','ICE执法','ICE执法追踪','驱逐快报','美国警情','美国执法与警情') then
    new.category_name:='ICE执法与警情';
  elsif requested in ('特朗普实时动态','特朗普动态','Trump','美国中期选举实时追踪') then
    new.category_name:='美国时政';
  elsif requested='习近平' then new.category_name:='中国政治';
  elsif requested='移民法官通过率' then new.category_name:='移民美国知识库';
  elsif requested='移民社区' then
    new.category_name:=case when coalesce(new.title,'') ~* '(庇护|工卡|签证|移民资格|移民路径|绿卡|永久居留|永居|身份转换|I-?589|I-?765|I-?485|EB-?[1-5]|H-?1B)' then '移民美国知识库' else '华人生活' end;
  end if;
  if new.category_name='移民美国知识库' then new.topic_key:=null; end if;
$patch$);
  definition:=replace(definition,'target_slug := case','target_slug := case
    when new.category_name = ''移民美国知识库'' then ''immigrate''
    when new.category_name = ''华人生活'' then ''chinese-community''');
  execute definition;
 end if;
 select pg_get_functiondef('public.apply_human_approved_article_category()'::regprocedure) into definition;
 if position('''移民美国知识库''' in definition)=0 then
  definition:=replace(definition,'''中国政治'', ''ICE执法与警情''','''中国政治'', ''ICE执法与警情'', ''移民美国知识库'', ''华人生活''');
  execute definition;
 end if;
 select pg_get_functiondef('public.trrb_publication_before_write()'::regprocedure) into definition;
 if position('new.category_name = ''移民美国知识库''' in definition)=0 then
  definition:=replace(definition,'if new.topic_key in (''ice'',''trump'') then section := new.topic_key;',
    'if new.category_name = ''移民美国知识库'' or new.category_name like ''移民美国·%'' then section := ''immigration''; elsif new.topic_key in (''ice'',''trump'') then section := new.topic_key;');
  execute definition;
 end if;
end $$;
