-- Trigger to queue webhook deliveries on entry changes
CREATE OR REPLACE FUNCTION queue_webhook_deliveries() RETURNS trigger AS $$
DECLARE
  webhook_row RECORD;
  event_type text;
  payload jsonb;
BEGIN
  event_type := CASE TG_OP
    WHEN 'INSERT' THEN 'entry.created'
    WHEN 'UPDATE' THEN
      CASE WHEN NEW.status = 'published' AND (OLD.status IS DISTINCT FROM 'published') THEN 'entry.published'
      ELSE 'entry.updated' END
    WHEN 'DELETE' THEN 'entry.deleted'
  END;

  payload := jsonb_build_object(
    'event', event_type,
    'workspace_id', COALESCE(NEW.workspace_id, OLD.workspace_id),
    'timestamp', now(),
    'data', CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END
  );

  FOR webhook_row IN
    SELECT * FROM webhooks
    WHERE workspace_id = COALESCE(NEW.workspace_id, OLD.workspace_id)
      AND active = true
      AND event_type = ANY(events)
  LOOP
    INSERT INTO webhook_deliveries (webhook_id, event, payload, status, next_retry_at)
    VALUES (webhook_row.id, event_type, payload, 'pending', now());
  END LOOP;

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER entries_webhook_dispatch
  AFTER INSERT OR UPDATE OR DELETE ON entries
  FOR EACH ROW EXECUTE FUNCTION queue_webhook_deliveries();
