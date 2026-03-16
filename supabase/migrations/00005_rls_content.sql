-- RLS for content_types, entries, entry_versions, assets
ALTER TABLE content_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view content types" ON content_types
  FOR SELECT USING (get_user_workspace_role(workspace_id) IS NOT NULL);

CREATE POLICY "Admin+ can create content types" ON content_types
  FOR INSERT WITH CHECK (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

CREATE POLICY "Admin+ can update content types" ON content_types
  FOR UPDATE USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

CREATE POLICY "Admin+ can delete content types" ON content_types
  FOR DELETE USING (get_user_workspace_role(workspace_id) IN ('super_admin', 'admin'));

-- Entries
ALTER TABLE entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view entries based on role" ON entries
  FOR SELECT USING (
    CASE get_user_workspace_role(workspace_id)
      WHEN 'viewer' THEN status = 'published'
      ELSE get_user_workspace_role(workspace_id) IS NOT NULL
    END
  );

CREATE POLICY "Editor+ can create entries" ON entries
  FOR INSERT WITH CHECK (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin', 'editor')
  );

CREATE POLICY "Editor own or admin+ any can update" ON entries
  FOR UPDATE USING (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin')
    OR (get_user_workspace_role(workspace_id) = 'editor' AND created_by = auth.uid())
  );

CREATE POLICY "Admin+ can delete entries" ON entries
  FOR DELETE USING (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin')
  );

-- Entry versions
ALTER TABLE entry_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view versions" ON entry_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM entries e
      WHERE e.id = entry_id AND get_user_workspace_role(e.workspace_id) IS NOT NULL
    )
  );

-- Assets
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view assets" ON assets
  FOR SELECT USING (get_user_workspace_role(workspace_id) IS NOT NULL);

CREATE POLICY "Editor+ can upload assets" ON assets
  FOR INSERT WITH CHECK (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin', 'editor')
  );

CREATE POLICY "Editor+ can delete assets" ON assets
  FOR DELETE USING (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin', 'editor')
  );
