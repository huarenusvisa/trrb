begin;
set local lock_timeout = '5s';
-- Restore the missing private seeker data used by the existing App account page.
create table if not exists public.job_seeker_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_path text,
  experience text not null default '' check (char_length(experience) <= 12000),
  bio text not null default '' check (char_length(bio) <= 6000),
  target_role text not null default '' check (char_length(target_role) <= 120),
  target_state_code text check (target_state_code is null or char_length(target_state_code) between 2 and 3),
  target_city text check (target_city is null or char_length(target_city) <= 120),
  target_county text check (target_county is null or char_length(target_county) <= 120),
  target_borough text check (target_borough is null or char_length(target_borough) <= 120),
  target_neighborhood text check (target_neighborhood is null or char_length(target_neighborhood) <= 120),
  phone text check (phone is null or char_length(phone) <= 40),
  email text check (email is null or char_length(email) <= 320),
  phone_public boolean not null default false,
  email_public boolean not null default false,
  updated_at timestamptz not null default now()
);


alter table public.job_seeker_profiles enable row level security;
revoke all on public.job_seeker_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.job_seeker_profiles to authenticated;
grant all on public.job_seeker_profiles to service_role;
drop policy if exists "seeker profile public owner admin read" on public.job_seeker_profiles;
drop policy if exists "seeker profile owner insert" on public.job_seeker_profiles;
drop policy if exists "seeker profile owner update" on public.job_seeker_profiles;
create policy "seeker private owner read" on public.job_seeker_profiles for select to authenticated using(user_id=(select auth.uid()));
create policy "seeker private owner insert" on public.job_seeker_profiles for insert to authenticated with check(user_id=(select auth.uid()));
create policy "seeker private owner update" on public.job_seeker_profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "seeker private owner delete" on public.job_seeker_profiles for delete to authenticated using(user_id=(select auth.uid()));
-- Avatar images are public; raw profile/contact data above stays owner-only.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('job-profile-images','job-profile-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy "job profile avatar public read" on storage.objects for select to anon,authenticated using(bucket_id='job-profile-images');
create policy "job profile avatar owner insert" on storage.objects for insert to authenticated with check(bucket_id='job-profile-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "job profile avatar owner update" on storage.objects for update to authenticated using(bucket_id='job-profile-images' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='job-profile-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "job profile avatar owner delete" on storage.objects for delete to authenticated using(bucket_id='job-profile-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
-- Service-only enumeration. File deletion itself must use Storage API, never SQL.
create function public.account_deletion_owned_storage(p_user_id uuid)
returns table(bucket_id text, name text)
language sql stable security invoker set search_path = ''
as $$
 select o.bucket_id, o.name from storage.objects o
 where o.owner_id=p_user_id::text or o.owner=p_user_id
 order by o.bucket_id,o.name limit 250
$$;
revoke all on function public.account_deletion_owned_storage(uuid) from public,anon,authenticated;
grant execute on function public.account_deletion_owned_storage(uuid) to service_role;
notify pgrst,'reload schema';
commit;
