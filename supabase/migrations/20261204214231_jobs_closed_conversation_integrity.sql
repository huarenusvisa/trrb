-- Participants can close/block open conversations; only jobs admins can reopen them.
ALTER POLICY "job conversations participants admin update" ON public.job_conversations
USING (((select auth.uid()) IN (employer_user_id,seeker_user_id) AND status='open') OR public.is_jobs_admin())
WITH CHECK (((select auth.uid()) IN (employer_user_id,seeker_user_id) AND status IN ('closed','blocked')) OR public.is_jobs_admin());
