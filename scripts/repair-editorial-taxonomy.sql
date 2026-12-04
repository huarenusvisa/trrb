-- Requires the editorial date/category migrations. Repeat the first statement
-- until corrected=0; version-history triggers preserve previous content.
insert into public.categories(name,slug,sort_order,is_active,show_in_navigation,show_on_homepage) values ('华人生活','chinese-community',6,true,false,false) on conflict(slug) do nothing;
with config as materialized (select set_config('trrb.editorial_date_backfill','20261130',true)), candidates as materialized (select id,title,summary,content from public.articles where (coalesce(title,'')||' '||coalesce(summary,'')||' '||coalesce(content,'')) ~ '[〇○Ｏ零一二三四五六七八九十百千两]+[年月日]'), picked as (select id from candidates where title is distinct from public.trrb_editorial_date_digits(title) or summary is distinct from public.trrb_editorial_date_digits(summary) or content is distinct from public.trrb_editorial_date_digits(content) limit 60), updated as (update public.articles a set content=a.content from picked,config where a.id=picked.id returning a.id) select count(*) as corrected from updated;

with placement(slug,category,path,topics) as (values
 ('pending-asylum-status-work-school-health-20261130','移民美国知识库','humanitarian',array['asylum-process','c08-ead','asylum-status']),
 ('english-customer-service-jobs-us-canada-immigration-20261130','移民美国知识库','work',array['h1b']),
 ('us-address-change-immigration-law-20261130','移民美国知识库','change-status',array['uscis-policy']),
 ('hong-kong-us-investment-migration-20261130','移民美国知识库','employment',array['eb5']),
 ('silicon-valley-children-education-family-f1-f2-costs-20261130','移民美国知识库','study',array['f1']),
 ('cross-border-migration-pregnancy-partner-control-account-20261130','移民美国知识库','family',array['citizen-spouse']),
 ('stepchildren-social-security-tricare-remarriage-care-20261130','移民美国知识库','family',array['citizen-spouse']),
 ('eb1a-approval-rate-final-merits-rfe-evidence-20261130','移民美国知识库','employment',array['eb1a']),
 ('four-country-immigration-policy-uk-canada-belgium-us-factcheck-20261130','移民美国知识库','work',array['h1b']),
 ('ai-h1b-last-generation-skilled-immigrants-opportunity-20261130','移民美国知识库','work',array['h1b']),
 ('overseas-permanent-residence-difficulty-budget-skills-pathways-20261130','移民美国知识库','employment',array[]::text[]),
 ('lost-chinese-passport-abroad-travel-document-us-visa-replacement-20261127','移民美国知识库','change-status',array['uscis-policy']),
 ('hong-kong-five-talent-study-investment-pathways-permanent-residence-20261127','移民美国知识库','employment',array[]::text[]),
 ('chinese-passport-us-visa-asylum-eligibility-evidence-myth-20261127','移民美国知识库','humanitarian',array['asylum-process','asylum']),
 ('china-apostille-electronic-platform-notarization-overseas-documents-20261127','移民美国知识库','change-status',array['uscis-policy']),
 ('us-asylum-political-opinion-proof-20261130','移民美国知识库','humanitarian',array['asylum']),
 ('minnesota-gregory-morgan-highway-assault-federal-court-20261130','ICE执法与警情','',array[]::text[]),
 ('stop-aapi-hate-national-ice-tracker-9913-deportations-20261119','ICE执法与警情','',array[]::text[]),
 ('maryland-flores-garcia-mother-ice-release-20261119','ICE执法与警情','',array[]::text[]),
 ('sixth-circuit-meng-huang-ohio-state-retrial-20261119','美国时政','',array[]::text[])
), updated as (
 update public.articles a set category_name=p.category, metadata=coalesce(a.metadata,'{}'::jsonb)
 || jsonb_build_object('human_category_override',p.category,'category_reorganization_batch','20261130','knowledge_path',p.path,'knowledge_topics',to_jsonb(p.topics))
 from placement p where a.slug=p.slug and (a.category_name='移民社区' or a.slug='us-asylum-political-opinion-proof-20261130') returning a.id,a.category_name
) select category_name,count(*) as moved from updated group by category_name;

with updated as (update public.articles set category_name='华人生活',metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('human_category_override','华人生活','category_reorganization_batch','20261130') where category_name='移民社区' returning id) select count(*) as moved_to_life from updated;

with updated as (update public.articles set category_name=case when category_name='习近平' then '中国政治' else '美国时政' end,metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('human_category_override',case when category_name='习近平' then '中国政治' else '美国时政' end,'category_reorganization_batch','20261130'),topic_key=case when category_name in ('特朗普实时动态','特朗普动态','Trump') then 'trump' else topic_key end where category_name in ('特朗普实时动态','特朗普动态','Trump','习近平','美国中期选举实时追踪') returning id) select count(*) as topic_articles_reorganized from updated;
