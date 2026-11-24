CREATE TABLE public.club_interest_pending (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  topics text[] NOT NULL,
  interests text[] NOT NULL,
  verification_token_hash text NOT NULL UNIQUE,
  removal_token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE TABLE public.club_interest_submissions (
  email text NOT NULL,
  topic text NOT NULL,
  submitted_interest text NOT NULL,
  removal_token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email, topic)
);

CREATE TABLE public.club_interest_deliveries (
  topic text NOT NULL,
  email text NOT NULL,
  unsubscribe_token_hash text NOT NULL UNIQUE,
  status text NOT NULL CHECK (status IN ('sending', 'sent', 'failed')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (topic, email)
);

CREATE INDEX club_interest_pending_expires_at_idx
  ON public.club_interest_pending (expires_at);
CREATE INDEX club_interest_submissions_topic_idx
  ON public.club_interest_submissions (topic);

ALTER TABLE public.club_interest_pending ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_interest_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_interest_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.club_interest_pending FROM anon, authenticated;
REVOKE ALL ON public.club_interest_submissions FROM anon, authenticated;
REVOKE ALL ON public.club_interest_deliveries FROM anon, authenticated;
GRANT ALL ON public.club_interest_pending TO service_role;
GRANT ALL ON public.club_interest_submissions TO service_role;
GRANT ALL ON public.club_interest_deliveries TO service_role;

CREATE OR REPLACE FUNCTION public.confirm_club_interest(p_token_hash text)
RETURNS TABLE(topic text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pending public.club_interest_pending%ROWTYPE;
  v_index integer;
BEGIN
  SELECT * INTO v_pending
  FROM public.club_interest_pending
  WHERE verification_token_hash = p_token_hash
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired confirmation link';
  END IF;

  IF array_length(v_pending.topics, 1) IS NULL
    OR array_length(v_pending.topics, 1) <> array_length(v_pending.interests, 1) THEN
    RAISE EXCEPTION 'Invalid pending interest submission';
  END IF;

  FOR v_index IN 1..array_length(v_pending.topics, 1) LOOP
    INSERT INTO public.club_interest_submissions (email, topic, submitted_interest, removal_token_hash)
    VALUES (v_pending.email, v_pending.topics[v_index], v_pending.interests[v_index], v_pending.removal_token_hash)
    ON CONFLICT (email, topic) DO NOTHING;
  END LOOP;

  UPDATE public.club_interest_submissions
  SET removal_token_hash = v_pending.removal_token_hash
  WHERE email = v_pending.email;

  DELETE FROM public.club_interest_pending
  WHERE id = v_pending.id;

  RETURN QUERY
  SELECT DISTINCT submitted_topic
  FROM unnest(v_pending.topics) AS topics(submitted_topic);
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_club_interest_notifications(
  p_topic text,
  p_unsubscribe_token_hashes jsonb
)
RETURNS TABLE(recipient_email text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_topic, 9137));

  SELECT count(*) INTO v_count
  FROM public.club_interest_submissions
  WHERE topic = p_topic;

  IF v_count < 3 THEN
    RETURN;
  END IF;

  RETURN QUERY
  INSERT INTO public.club_interest_deliveries AS existing_delivery (
    topic, email, unsubscribe_token_hash, status, updated_at
  )
  SELECT p_topic, submission.email,
         p_unsubscribe_token_hashes ->> submission.email,
         'sending', now()
  FROM public.club_interest_submissions AS submission
  WHERE submission.topic = p_topic
    AND p_unsubscribe_token_hashes ? submission.email
  ON CONFLICT (topic, email) DO UPDATE
    SET unsubscribe_token_hash = EXCLUDED.unsubscribe_token_hash,
        status = 'sending',
        updated_at = now()
    WHERE existing_delivery.status = 'failed'
       OR (
         existing_delivery.status = 'sending'
         AND existing_delivery.updated_at < now() - interval '15 minutes'
       )
  RETURNING existing_delivery.email;
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_club_interest_delivery(
  p_topic text,
  p_email text,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_status NOT IN ('sent', 'failed') THEN
    RAISE EXCEPTION 'Invalid delivery status';
  END IF;

  UPDATE public.club_interest_deliveries
  SET status = p_status, updated_at = now()
  WHERE topic = p_topic AND email = lower(p_email);
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_club_interest(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_club_interest_notifications(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_club_interest_delivery(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_club_interest(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_club_interest_notifications(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_club_interest_delivery(text, text, text) TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule(
  'delete-expired-club-interest-pending',
  '15 * * * *',
  $$DELETE FROM public.club_interest_pending WHERE expires_at <= now()$$
);
