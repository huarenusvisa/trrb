-- Read-only preflight; the existing locked reservation remains the hard gate.
CREATE OR REPLACE FUNCTION public.news_paid_budget_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
SELECT coalesce(jsonb_object_agg(p.provider,jsonb_build_object(
 'enabled',p.enabled AND coalesce(g.enabled,false), 'timezone',p.timezone,
 'daily_cap_micros',p.daily_cap_micros,'monthly_cap_micros',p.monthly_cap_micros,
 'today_micros',u.day_used,'month_micros',u.month_used,
 'remaining_micros',greatest(0,least(p.daily_cap_micros-u.day_used,p.monthly_cap_micros-u.month_used))
)), '{}'::jsonb)
FROM public.paid_api_policy p
LEFT JOIN public.news_budget_policy g ON g.id=true
CROSS JOIN LATERAL (
 SELECT coalesce(sum(coalesce(r.cost_micros,r.reserved_micros)) FILTER (
  WHERE r.created_at >= date_trunc('day',now() AT TIME ZONE p.timezone) AT TIME ZONE p.timezone),0) day_used,
 coalesce(sum(coalesce(r.cost_micros,r.reserved_micros)),0) month_used
 FROM public.news_cost_requests r WHERE r.provider=p.provider
 AND r.created_at >= date_trunc('month',now() AT TIME ZONE p.timezone) AT TIME ZONE p.timezone
) u;
$$;
REVOKE ALL ON FUNCTION public.news_paid_budget_status() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.news_paid_budget_status() TO service_role;
