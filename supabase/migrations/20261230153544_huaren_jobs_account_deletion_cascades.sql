begin;
set local lock_timeout = '5s';

-- Account deletion already requires a verified bearer token plus DELETE
-- confirmation in the trusted server. Do not change RLS or allow clients to
-- delete Auth users. Remove owned recruiting data only when its parent is
-- actually deleted; this migration itself does not delete any existing rows.
do $$
declare r record;
begin
  for r in select * from (values
    ('job_listings','employer_user_id','public','profiles','CASCADE'),
    ('job_seeker_posts','seeker_user_id','public','profiles','CASCADE'),
    ('job_listing_images','uploader_user_id','public','profiles','CASCADE'),
    ('job_conversations','employer_user_id','public','profiles','CASCADE'),
    ('job_conversations','seeker_user_id','public','profiles','CASCADE'),
    ('job_conversations','listing_id','public','job_listings','CASCADE'),
    ('job_messages','sender_user_id','public','profiles','CASCADE'),
    ('job_contact_events','actor_user_id','public','profiles','CASCADE'),
    ('job_contact_events','employer_user_id','public','profiles','CASCADE'),
    ('job_contact_events','listing_id','public','job_listings','CASCADE'),
    ('hg_work_entries','author_id','auth','users','CASCADE'),
    ('hg_work_entries','employer_id','auth','users','SET NULL'),
    ('hg_work_entries','listing_id','public','job_listings','CASCADE'),
    ('hg_work_entries','parent_id','public','hg_work_entries','CASCADE'),
    ('hg_work_likes','user_id','auth','users','CASCADE'),
    ('hg_work_likes','entry_id','public','hg_work_entries','CASCADE'),
    ('hg_work_reports','reporter_id','auth','users','CASCADE'),
    ('hg_work_reports','entry_id','public','hg_work_entries','CASCADE'),
    ('hg_work_blocks','user_id','auth','users','CASCADE'),
    ('hg_work_blocks','blocked_id','auth','users','CASCADE'),
    ('hg_work_audit','actor_id','auth','users','SET NULL'),
    ('hg_work_audit','entry_id','public','hg_work_entries','CASCADE')
  ) as targets(child_table,child_column,parent_schema,parent_table,delete_action)
  loop
    execute format('alter table public.%I drop constraint %I',r.child_table,r.child_table||'_'||r.child_column||'_fkey');
    execute format('alter table public.%I add constraint %I foreign key (%I) references %I.%I(id) on delete %s',r.child_table,r.child_table||'_'||r.child_column||'_fkey',r.child_column,r.parent_schema,r.parent_table,r.delete_action);
  end loop;
end $$;

-- Audit records on deleted posts are removed with the post so old body copies
-- are not retained. Unrelated moderation records keep a nullable actor link.
-- Cross-product property and administrative retention relations are unchanged.
notify pgrst, 'reload schema';
commit;
