create or replace function public.social_x_read_tokens() returns jsonb
language sql security definer set search_path='' as $$
select decrypted_secret::jsonb from vault.decrypted_secrets where name='trrb_social_x_oauth2'
$$;
create or replace function public.social_x_save_tokens(payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare existing uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(82571293);
 select id into existing from vault.secrets where name='trrb_social_x_oauth2';
 if existing is null then
   perform vault.create_secret(payload::text,'trrb_social_x_oauth2');
 else
   perform vault.update_secret(existing,payload::text);
 end if;
end $$;
revoke all on function public.social_x_read_tokens(),public.social_x_save_tokens(jsonb) from public,anon,authenticated;
grant execute on function public.social_x_read_tokens(),public.social_x_save_tokens(jsonb) to service_role;