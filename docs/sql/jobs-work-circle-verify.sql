begin;
do $$
declare u uuid; j uuid; r uuid; n integer;
begin
 select id into u from auth.users limit 1;
 select id into j from public.job_listings where status='open' and not moderation_hold and deleted_at is null limit 1;
 insert into public.hg_work_entries(author_id,kind,listing_id,rating_subject,score,body) values(u,'review',j,'fixture:'||j,1,'transaction-only verification') returning id into r;
 begin
  insert into public.hg_work_entries(author_id,kind,listing_id,rating_subject,score,body) values(u,'review',j,'fixture:'||j,5,'duplicate');
  raise exception 'duplicate rating accepted';
 exception when unique_violation then null;
 end;
 update public.hg_work_entries set score=5 where id=r;
 select count into n from public.hg_work_rating_stats where rating_subject='fixture:'||j and average=5;
 if n<>1 then raise exception 'rating aggregate mismatch'; end if;
 update public.hg_work_entries set status='deleted' where id=r;
 if exists(select 1 from public.hg_work_rating_stats where rating_subject='fixture:'||j) then raise exception 'deleted rating counted'; end if;
end $$;
set local role authenticated;
do $$ begin
 begin perform author_id from public.hg_work_entries; raise exception 'author identity leaked'; exception when insufficient_privilege then null; end;
 begin perform * from public.hg_work_reports; raise exception 'report leaked'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
