-- RLS for API keys, webhooks, webhook_deliveries
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin+ can view api keys" ON api_keys
  FOR SELECT USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

CREATE POLICY "Admin+ can create api keys" ON api_keys
  FOR INSERT WITH CHECK (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

CREATE POLICY "Admin+ can delete api keys" ON api_keys
  FOR DELETE USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin+ can view webhooks" ON webhooks
  FOR SELECT USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

CREATE POLICY "Admin+ can manage webhooks" ON webhooks
  FOR ALL USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin+ can view deliveries" ON webhook_deliveries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM webhooks w
      WHERE w.id = webhook_id AND get_user_workspace_role(w.workspace_id) IN ('super_admin', 'admin')
    )
  );

-- API key validation function for Edge Functions
CREATE OR REPLACE FUNCTION validate_api_key(key_hash_input text)
RETURNS TABLE(workspace_id uuid, scopes text[]) AS $$
  SELECT ak.workspace_id, ak.scopes
  FROM api_keys ak
  WHERE ak.key_hash = key_hash_input
    AND (ak.expires_at IS NULL OR ak.expires_at > now());
$$ LANGUAGE sql STABLE SECURITY DEFINER;
