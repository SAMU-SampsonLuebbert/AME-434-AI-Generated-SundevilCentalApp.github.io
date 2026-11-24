CREATE TABLE public.club_assistant_rate_limits (
  ip_hash text NOT NULL,
  bucket_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (ip_hash, bucket_start)
);

CREATE INDEX club_assistant_rate_limits_bucket_idx
  ON public.club_assistant_rate_limits (bucket_start);

ALTER TABLE public.club_assistant_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.club_assistant_rate_limits FROM anon, authenticated;
GRANT ALL ON public.club_assistant_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_club_assistant_rate_limit(
  p_ip_hash text,
  p_bucket_start timestamptz,
  p_max_requests integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF p_max_requests < 1 THEN
    RAISE EXCEPTION 'Invalid assistant rate limit';
  END IF;

  INSERT INTO public.club_assistant_rate_limits AS existing_limit (
    ip_hash, bucket_start, request_count
  )
  VALUES (p_ip_hash, p_bucket_start, 1)
  ON CONFLICT (ip_hash, bucket_start) DO UPDATE
    SET request_count = LEAST(existing_limit.request_count + 1, p_max_requests + 1)
  RETURNING request_count INTO v_count;

  RETURN v_count <= p_max_requests;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_club_assistant_rate_limit(text, timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_club_assistant_rate_limit(text, timestamptz, integer) TO service_role;

SELECT cron.schedule(
  'delete-expired-club-assistant-rate-limits',
  '30 * * * *',
  $$DELETE FROM public.club_assistant_rate_limits WHERE bucket_start < now() - interval '48 hours'$$
);
