-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('system-avatars', 'system-avatars', false);

-- Avatar policies
CREATE POLICY "Users can upload own avatar" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'system-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update own avatar" ON storage.objects
  FOR UPDATE USING (bucket_id = 'system-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Avatars are publicly viewable" ON storage.objects
  FOR SELECT USING (bucket_id = 'system-avatars');

-- Function to create workspace storage buckets
CREATE OR REPLACE FUNCTION create_workspace_buckets()
RETURNS trigger AS $$
BEGIN
  INSERT INTO storage.buckets (id, name, public)
  VALUES
    ('workspace-' || NEW.id || '-assets', 'workspace-' || NEW.id || '-assets', false),
    ('workspace-' || NEW.id || '-public', 'workspace-' || NEW.id || '-public', true);

  -- Private assets bucket: Editor+ write, members read
  EXECUTE format(
    'CREATE POLICY "ws_%s_assets_select" ON storage.objects FOR SELECT USING (bucket_id = %L AND get_user_workspace_role(%L::uuid) IS NOT NULL)',
    NEW.id, 'workspace-' || NEW.id || '-assets', NEW.id
  );
  EXECUTE format(
    'CREATE POLICY "ws_%s_assets_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = %L AND get_user_workspace_role(%L::uuid) IN (''super_admin'', ''admin'', ''editor''))',
    NEW.id, 'workspace-' || NEW.id || '-assets', NEW.id
  );

  -- Public bucket: Editor+ write, public read (handled by bucket public flag)
  EXECUTE format(
    'CREATE POLICY "ws_%s_public_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = %L AND get_user_workspace_role(%L::uuid) IN (''super_admin'', ''admin'', ''editor''))',
    NEW.id, 'workspace-' || NEW.id || '-public', NEW.id
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_workspace_created
  AFTER INSERT ON workspaces
  FOR EACH ROW EXECUTE FUNCTION create_workspace_buckets();
