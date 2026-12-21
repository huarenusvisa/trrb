begin;

-- Publishing a job first records the employer role. RLS already limits each
-- person to their own row; the Data API still needs a table grant or PostgREST
-- returns "permission denied for table job_user_roles" before any policy runs.
grant select, insert, update on table public.job_user_roles
  to authenticated, service_role;

drop policy if exists "job roles owner update" on public.job_user_roles;
create policy "job roles owner update" on public.job_user_roles
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- The optional workplace photo is inserted by the same signed-in employer.
grant select on table public.job_listing_images
  to anon, authenticated, service_role;
grant insert, update on table public.job_listing_images
  to authenticated, service_role;

commit;
