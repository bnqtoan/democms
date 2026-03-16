-- Audit log
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid REFERENCES workspaces ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users,
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  action text NOT NULL, -- INSERT, UPDATE, DELETE
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_workspace ON audit_logs(workspace_id, created_at DESC);
CREATE INDEX idx_audit_logs_record ON audit_logs(record_id);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin+ can view audit logs" ON audit_logs
  FOR SELECT USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

-- Generic audit trigger function
CREATE OR REPLACE FUNCTION audit_trigger_fn() RETURNS trigger AS $$
DECLARE
  ws_id uuid;
  old_row jsonb := NULL;
  new_row jsonb := NULL;
  rec_id uuid;
BEGIN
  -- Determine workspace_id from the row
  IF TG_OP = 'DELETE' THEN
    old_row := to_jsonb(OLD);
    rec_id := OLD.id;
    ws_id := CASE WHEN old_row ? 'workspace_id' THEN (old_row->>'workspace_id')::uuid ELSE NULL END;
  ELSE
    new_row := to_jsonb(NEW);
    rec_id := NEW.id;
    ws_id := CASE WHEN new_row ? 'workspace_id' THEN (new_row->>'workspace_id')::uuid ELSE NULL END;
    IF TG_OP = 'UPDATE' THEN old_row := to_jsonb(OLD); END IF;
  END IF;

  INSERT INTO audit_logs (workspace_id, user_id, table_name, record_id, action, old_data, new_data)
  VALUES (ws_id, auth.uid(), TG_TABLE_NAME, rec_id, TG_OP, old_row, new_row);

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach audit triggers
CREATE TRIGGER audit_entries AFTER INSERT OR UPDATE OR DELETE ON entries
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

CREATE TRIGGER audit_content_types AFTER INSERT OR UPDATE OR DELETE ON content_types
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

CREATE TRIGGER audit_assets AFTER INSERT OR UPDATE OR DELETE ON assets
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();

CREATE TRIGGER audit_users_workspaces AFTER INSERT OR UPDATE OR DELETE ON users_workspaces
  FOR EACH ROW EXECUTE FUNCTION audit_trigger_fn();
