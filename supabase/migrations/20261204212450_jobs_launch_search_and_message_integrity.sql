CREATE OR REPLACE FUNCTION public.search_public_job_feed(p_options jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
 SET enable_nestloop TO 'off'
 SET jit TO 'off'
AS $function$
declare v_centers jsonb:=p_options->'centers';v_result jsonb;
begin
 p_options:=p_options-'centers';
 with refs as materialized (select * from jsonb_to_recordset(coalesce(v_centers,'[]')) as r(state text,name text,lat double precision,lng double precision)),
 base as (
 select j.*, public.public_job_category(j.title,j.category_slug) as effective_category,
 case when j.latitude between -90 and 90 and j.longitude between -180 and 180 then j.latitude::double precision else coalesce(n.lat,b.lat,c.lat) end as map_latitude,
 case when j.latitude between -90 and 90 and j.longitude between -180 and 180 then j.longitude::double precision else coalesce(n.lng,b.lng,c.lng) end as map_longitude,
 not (j.latitude is not null and j.longitude is not null and j.latitude between -90 and 90 and j.longitude between -180 and 180) as location_approximate
 from public.job_listings j
 left join refs n on n.state=j.state_code and n.name=lower(trim(j.neighborhood))
 left join refs b on b.state=j.state_code and b.name=lower(trim(j.borough))
 left join refs c on c.state=j.state_code and c.name=lower(trim(j.city))
 where j.country_code='US' and j.status='open' and j.moderation_hold=false and (j.country_code='US' and j.status='open' and not j.moderation_hold and j.deleted_at is null
 and j.state_code in ('AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','PR')
 and not (j.state_code='NY' and j.city in ('Toronto','SEA','SF'))
 and (j.expires_at is null or j.expires_at>now())
 and ((j.contact_public and nullif(trim(j.contact_value),'') is not null and j.contact_method in ('phone','email'))
 or (j.source_key ~* '^(greenhouse_|jazzhr_|lever_|workday_|ashby_)' and j.application_url ~* '^https?://'))
 and not (j.title ~ '(承接|承攬|承揽)' and j.title ~ '(运输服务|運輸服務|搬家|提货|提貨)' and j.title !~ '(招聘|诚聘|誠聘|急招|招工)'))
 ), filtered as materialized (
 select base.*,case when jsonb_array_length(coalesce(p_options->'origins','[]'))>0 and map_latitude is not null then
 (select min(3958.7613*2*asin(sqrt(least(1.0,power(sin(radians(map_latitude-o.lat)/2),2)+cos(radians(o.lat))*cos(radians(map_latitude))*power(sin(radians(map_longitude-o.lng)/2),2)))))
 from jsonb_to_recordset(p_options->'origins') as o(lat double precision,lng double precision)) end as distance_miles
 from base
 where (nullif(p_options->>'category','') is null or effective_category=p_options->>'category')
 and (nullif(p_options->>'employment','') is null or employment_type=p_options->>'employment')
 and (nullif(p_options->>'salary','') is null or salary_min>=(p_options->>'salary')::numeric)
 and (nullif(p_options->>'q','') is null or exists (select 1 from jsonb_array_elements_text(coalesce(p_options->'q_terms',jsonb_build_array(p_options->>'q'))) as terms(term) where strpos(lower(title),lower(term))>0 or strpos(lower(description),lower(term))>0))
 and (p_options->>'ids' is null or id::text in (select jsonb_array_elements_text(p_options->'ids')))
 and (coalesce((p_options->>'radius')::numeric,0)>0 or (
 (nullif(p_options->>'state','') is null or state_code=p_options->>'state')
 and (nullif(p_options->>'zip','') is null or left(postal_code,5)=left(p_options->>'zip',5))
 and (jsonb_array_length(coalesce(p_options->'places','[]'))=0 or exists (
 select 1 from jsonb_array_elements(p_options->'places') p
 where (nullif(p->>'state','') is null or state_code=p->>'state')
 and (jsonb_array_length(coalesce(p->'terms','[]'))=0 or exists (
 select 1 from jsonb_array_elements_text(p->'terms') t where
 case when coalesce((p->>'fuzzy')::boolean,false) then
 city ilike '%'||t||'%' or borough ilike '%'||t||'%' or neighborhood ilike '%'||t||'%' or county ilike '%'||t||'%'
 else lower(trim(city))=lower(t) or lower(trim(borough))=lower(t) or lower(trim(neighborhood))=lower(t) or lower(trim(county))=lower(t) end
 ))))))
 ), page as (
 select * from filtered where coalesce((p_options->>'radius')::numeric,0)=0 or distance_miles<=(p_options->>'radius')::numeric
 order by case when coalesce((p_options->>'radius')::numeric,0)>0 or p_options->>'sort'='distance' then distance_miles end asc nulls last,
 case when p_options->>'sort'='salary' then salary_min end desc nulls last,
 published_at desc nulls last,id
 limit least(coalesce((p_options->>'limit')::int,31),61) offset greatest(coalesce((p_options->>'offset')::int,0),0)
 ) select case
 when p_options->>'facets'='states' then (select coalesce(jsonb_agg(to_jsonb(f)),'[]'::jsonb) from (select state_code,count(*) as job_count from filtered where coalesce((p_options->>'radius')::numeric,0)=0 or distance_miles<=(p_options->>'radius')::numeric group by state_code order by count(*) desc,state_code) f)
 when p_options->>'facets'='categories' then (select coalesce(jsonb_agg(to_jsonb(f)),'[]'::jsonb) from (select effective_category as category_slug,count(*) as job_count from filtered where coalesce((p_options->>'radius')::numeric,0)=0 or distance_miles<=(p_options->>'radius')::numeric group by effective_category order by count(*) desc,effective_category) f)
 else (select coalesce(jsonb_agg(to_jsonb(page)),'[]'::jsonb) from page) end into v_result;
 return v_result;
end
$function$;

-- Qualify outer columns: an unqualified employer_user_id binds to listing itself.
ALTER POLICY "job conversations seeker create" ON public.job_conversations
WITH CHECK (
 (select auth.uid()) = seeker_user_id AND seeker_user_id <> employer_user_id
 AND EXISTS (SELECT 1 FROM public.job_listings listing
 WHERE listing.id=job_conversations.listing_id
 AND listing.employer_user_id=job_conversations.employer_user_id
 AND listing.status='open' AND NOT listing.moderation_hold AND listing.deleted_at IS NULL
 AND (listing.expires_at IS NULL OR listing.expires_at>now()))
);
ALTER POLICY "job contact events actor create" ON public.job_contact_events
WITH CHECK (
 (select auth.uid())=actor_user_id AND actor_user_id<>employer_user_id
 AND EXISTS (SELECT 1 FROM public.job_listings listing WHERE listing.id=job_contact_events.listing_id
 AND listing.employer_user_id=job_contact_events.employer_user_id
 AND listing.status IN ('open','filled') AND NOT listing.moderation_hold AND listing.deleted_at IS NULL)
 AND (conversation_id IS NULL OR EXISTS (SELECT 1 FROM public.job_conversations conversation
 WHERE conversation.id=job_contact_events.conversation_id AND conversation.listing_id=job_contact_events.listing_id
 AND conversation.employer_user_id=job_contact_events.employer_user_id
 AND job_contact_events.actor_user_id IN (conversation.employer_user_id,conversation.seeker_user_id)))
);
-- One RLS-protected latest preview and exact unread flag per conversation.
-- Avoid truncating all inbox history at a global 1000-message limit.
CREATE OR REPLACE FUNCTION public.job_inbox_overview()
RETURNS TABLE(id uuid,listing_id uuid,employer_user_id uuid,seeker_user_id uuid,status text,updated_at timestamptz,last_message_at timestamptz,preview text,has_unread boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $inbox$
 SELECT c.id,c.listing_id,c.employer_user_id,c.seeker_user_id,c.status,c.updated_at,c.last_message_at,
 (SELECT m.body FROM public.job_messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC,m.id DESC LIMIT 1),
 EXISTS(SELECT 1 FROM public.job_messages m WHERE m.conversation_id=c.id AND m.sender_user_id<>(select auth.uid()) AND m.read_at IS NULL)
 FROM public.job_conversations c
 WHERE (select auth.uid()) IN (c.employer_user_id,c.seeker_user_id)
 ORDER BY c.updated_at DESC,c.id;
$inbox$;
REVOKE ALL ON FUNCTION public.job_inbox_overview() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.job_inbox_overview() TO authenticated;
