-- Isolated fake fixtures. No real user messages; every row is rolled back.
BEGIN;
DO $test$
DECLARE employer uuid:=gen_random_uuid(); seeker uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 listing uuid:=gen_random_uuid(); conversation uuid:=gen_random_uuid(); message uuid:=gen_random_uuid(); n integer;
BEGIN
 INSERT INTO auth.users(id,email,raw_user_meta_data) SELECT x,'jobs-audit-'||x||'@example.invalid','{}'::jsonb FROM unnest(ARRAY[employer,seeker,outsider]) x;
 INSERT INTO public.profiles(id,display_name,avatar_key) SELECT x,'Jobs QA','initial:Q' FROM unnest(ARRAY[employer,seeker,outsider]) x ON CONFLICT(id) DO NOTHING;
 INSERT INTO public.job_listings(id,employer_user_id,category_slug,title,state_code,city,status,contact_public,contact_method,contact_value,published_at,expires_at)
 VALUES(listing,employer,'restaurant','Isolated bilingual messaging QA','NY','Flushing','open',true,'phone','212-555-0100',now(),now()+interval '1 hour');
 PERFORM set_config('request.jwt.claim.sub',seeker::text,true); SET LOCAL ROLE authenticated;
 BEGIN
  INSERT INTO public.job_conversations(listing_id,employer_user_id,seeker_user_id) VALUES(listing,outsider,seeker);
  RAISE EXCEPTION 'FAIL: forged employer accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO public.job_contact_events(listing_id,employer_user_id,actor_user_id,method) VALUES(listing,outsider,seeker,'platform');
  RAISE EXCEPTION 'FAIL: forged contact employer accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 INSERT INTO public.job_conversations(id,listing_id,employer_user_id,seeker_user_id) VALUES(conversation,listing,employer,seeker);
 INSERT INTO public.job_messages(id,conversation_id,sender_user_id,body) VALUES(message,conversation,seeker,'您好，岗位还在招聘吗？ Is this position available?');
 BEGIN
  INSERT INTO public.job_messages(conversation_id,sender_user_id,body) VALUES(conversation,employer,'forged sender');
  RAISE EXCEPTION 'FAIL: forged sender accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  UPDATE public.job_messages SET body='edited' WHERE id=message;
  RAISE EXCEPTION 'FAIL: message body editable';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
 SELECT count(*) INTO n FROM public.job_messages WHERE id=message; IF n<>0 THEN RAISE EXCEPTION 'FAIL: outsider read'; END IF;
 SELECT count(*) INTO n FROM public.job_inbox_overview() WHERE id=conversation; IF n<>0 THEN RAISE EXCEPTION 'FAIL: outsider inbox'; END IF;
 PERFORM set_config('request.jwt.claim.sub',employer::text,true);
 SELECT count(*) INTO n FROM public.job_inbox_overview() WHERE id=conversation AND has_unread AND preview LIKE '%position available%'; IF n<>1 THEN RAISE EXCEPTION 'FAIL: recipient unread preview'; END IF;
 UPDATE public.job_messages SET read_at=now() WHERE id=message;
 SELECT count(*) INTO n FROM public.job_inbox_overview() WHERE id=conversation AND NOT has_unread; IF n<>1 THEN RAISE EXCEPTION 'FAIL: recipient read receipt'; END IF;
 INSERT INTO public.job_messages(conversation_id,sender_user_id,body) VALUES(conversation,employer,'仍在招聘。 Yes, it is available.');
 UPDATE public.job_conversations SET status='closed' WHERE id=conversation;
 PERFORM set_config('request.jwt.claim.sub',seeker::text,true);
 UPDATE public.job_conversations SET status='open' WHERE id=conversation;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'FAIL: participant reopened a closed conversation'; END IF;
 BEGIN
  INSERT INTO public.job_messages(conversation_id,sender_user_id,body) VALUES(conversation,seeker,'closed reply');
  RAISE EXCEPTION 'FAIL: closed conversation accepted message';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RESET ROLE;
END $test$;
SELECT 'PASS: bilingual send/reply/read, inbox privacy, employer/sender validation, immutable bodies and closed-conversation rejection' as result;
ROLLBACK;
