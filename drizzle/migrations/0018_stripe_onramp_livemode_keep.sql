-- Migration 0018 — keep the stored livemode on a mismatched Stripe purchase record. Cleared in audit report 30 (Dec 16, 2026).
-- SQL below is identical to the reviewed proposal; only this header comment differs.


CREATE OR REPLACE FUNCTION public.record_stripe_onramp_event(
  p_event_id text,
  p_event_created bigint,
  p_reference text,
  p_session_id text,
  p_status text,
  p_livemode boolean,
  p_wallet_address text,
  p_source_amount text,
  p_source_currency text,
  p_destination_amount text,
  p_destination_currency text,
  p_destination_network text,
  p_transaction_id text,
  p_session_created bigint
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.stripe_onramp_sessions%ROWTYPE;
  inserted_count integer;
BEGIN
  IF p_event_id IS NULL OR p_event_id NOT LIKE 'evt\_%' OR length(p_event_id) > 160
     OR p_session_id IS NULL OR p_session_id NOT LIKE 'cos\_%' OR length(p_session_id) > 160
     OR p_event_created IS NULL OR p_event_created < 0
     OR p_status IS NULL OR p_status NOT IN ('initialized', 'rejected', 'requires_payment', 'fulfillment_processing', 'fulfillment_complete', 'error') THEN
    RETURN 'refused';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(p_session_id));
  SELECT * INTO s FROM public.stripe_onramp_sessions WHERE session_id = p_session_id FOR UPDATE;
  IF NOT FOUND AND NULLIF(p_reference, '') IS NOT NULL THEN
    SELECT * INTO s FROM public.stripe_onramp_sessions WHERE reference::text = p_reference FOR UPDATE;
  END IF;
  IF NOT FOUND THEN RETURN 'ignored'; END IF;
  IF s.session_id IS NOT NULL AND s.session_id <> p_session_id THEN RETURN 'ignored'; END IF;

  INSERT INTO public.stripe_onramp_events (event_id, session_id, event_created)
    VALUES (p_event_id, p_session_id, p_event_created)
    ON CONFLICT (event_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  IF inserted_count = 0 THEN RETURN 'duplicate'; END IF;
  IF p_event_created < s.last_event_created THEN RETURN 'stale'; END IF;

  -- A destination, coin, network or mode mismatch always escalates, including
  -- from a terminal state. A later valid event cannot clear that review flag.
  IF (s.livemode IS NOT NULL AND p_livemode IS DISTINCT FROM s.livemode)
     OR p_destination_currency IS DISTINCT FROM 'usdc'
     OR p_destination_network IS DISTINCT FROM s.destination_network
     OR (NULLIF(p_wallet_address, '') IS NOT NULL AND lower(p_wallet_address) <> lower(s.deposit_address)) THEN
    UPDATE public.stripe_onramp_sessions SET
      session_id = p_session_id,
      -- Keep the session's original mode so the review record shows it, not the conflicting one.
      livemode = COALESCE(s.livemode, p_livemode),
      status = 'needs_review',
      last_event_created = p_event_created,
      updated_at = now()
    WHERE reference = s.reference;
    RETURN 'mismatch';
  END IF;

  IF s.status = 'needs_review' THEN RETURN 'needs_review'; END IF;
  IF s.status IN ('fulfillment_complete', 'rejected') AND p_status IS DISTINCT FROM s.status THEN
    RETURN 'terminal';
  END IF;

  UPDATE public.stripe_onramp_sessions SET
    session_id = p_session_id,
    status = p_status,
    livemode = p_livemode,
    source_amount = NULLIF(p_source_amount, ''),
    source_currency = NULLIF(p_source_currency, ''),
    destination_amount = NULLIF(p_destination_amount, ''),
    transaction_id = NULLIF(p_transaction_id, ''),
    stripe_created_at = p_session_created,
    last_event_created = p_event_created,
    updated_at = now()
  WHERE reference = s.reference;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.record_stripe_onramp_event(text, bigint, text, text, text, boolean, text, text, text, text, text, text, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_stripe_onramp_event(text, bigint, text, text, text, boolean, text, text, text, text, text, text, text, bigint) TO service_role;