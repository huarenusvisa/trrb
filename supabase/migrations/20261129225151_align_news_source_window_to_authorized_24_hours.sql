BEGIN;
SET LOCAL lock_timeout='5s';
DO $migration$
DECLARE prior_expression text; next_expression text;
BEGIN
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT prior_expression
  FROM pg_constraint WHERE conrelid='public.articles'::regclass
    AND conname='articles_china_hot_editorial_minimum';
  next_expression := replace(prior_expression, '''12:00:00''::interval', '''24:00:00''::interval');
  IF next_expression = prior_expression THEN
    IF position('24:00:00' in prior_expression)>0 THEN RETURN; END IF;
    RAISE EXCEPTION 'Expected legacy publication window absent; no change applied';
  END IF;
  ALTER TABLE public.articles DROP CONSTRAINT articles_china_hot_editorial_minimum;
  EXECUTE format('ALTER TABLE public.articles ADD CONSTRAINT articles_china_hot_editorial_minimum CHECK (%s) NOT VALID',next_expression);
END $migration$;
COMMIT;
