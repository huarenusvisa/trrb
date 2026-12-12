create function public.social_x_oauth_client() returns jsonb language sql stable security definer set search_path='' as $$
 select decrypted_secret::jsonb from vault.decrypted_secrets where name='trrb_social_x_client'
$$;
create function public.social_x_configure_client(settings jsonb) returns void language plpgsql security definer set search_path='' as $$
declare old_id uuid;
begin
 if nullif(settings->>'client_id','') is null or nullif(settings->>'client_secret','') is null then raise exception 'Missing client configuration'; end if;
 perform pg_catalog.pg_advisory_xact_lock(82571294);
 select id into old_id from vault.secrets where name='trrb_social_x_client';
 if old_id is null then perform vault.create_secret(settings::text,'trrb_social_x_client');
 elsif public.social_x_oauth_client() is distinct from settings then perform vault.update_secret(old_id,settings::text); end if;
end $$;
revoke all on function public.social_x_oauth_client(),public.social_x_configure_client(jsonb) from public,anon,authenticated;
grant execute on function public.social_x_oauth_client(),public.social_x_configure_client(jsonb) to service_role;