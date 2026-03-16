-- RLS helper + tenancy policies
CREATE OR REPLACE FUNCTION get_user_workspace_role(ws_id uuid)
RETURNS workspace_role AS $$
  SELECT role FROM users_workspaces
  WHERE user_id = auth.uid() AND workspace_id = ws_id;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Workspaces
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view their workspaces" ON workspaces
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users_workspaces WHERE workspace_id = id AND user_id = auth.uid())
  );

CREATE POLICY "Admin+ can update workspace" ON workspaces
  FOR UPDATE USING (
    get_user_workspace_role(id) IN ('super_admin', 'admin')
  );

CREATE POLICY "Any authenticated user can create workspace" ON workspaces
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by everyone" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Profile created via trigger" ON profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- Users_workspaces
ALTER TABLE users_workspaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view workspace members" ON users_workspaces
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users_workspaces uw WHERE uw.workspace_id = workspace_id AND uw.user_id = auth.uid())
  );

CREATE POLICY "Admin+ can manage members" ON users_workspaces
  FOR INSERT WITH CHECK (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin')
  );

CREATE POLICY "Admin+ can update members" ON users_workspaces
  FOR UPDATE USING (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin')
  );

CREATE POLICY "Admin+ can remove members" ON users_workspaces
  FOR DELETE USING (
    get_user_workspace_role(workspace_id) IN ('super_admin', 'admin')
    OR user_id = auth.uid()
  );
