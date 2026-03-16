import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  settings: Record<string, unknown>;
  plan: string;
  role?: string;
}

const WS_KEY = 'cms_active_workspace';

export function useWorkspace() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [active, setActive] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchWorkspaces = useCallback(async () => {
    const { data, error } = await supabase
      .from('users_workspaces')
      .select('role, workspace:workspaces(id, name, slug, settings, plan)');
    if (error) { setLoading(false); return; }
    const list = (data || []).map((uw: any) => ({ ...uw.workspace, role: uw.role }));
    setWorkspaces(list);

    const savedId = localStorage.getItem(WS_KEY);
    const saved = list.find((w: Workspace) => w.id === savedId);
    setActive(saved || list[0] || null);
    setLoading(false);
  }, []);

  useEffect(() => { fetchWorkspaces(); }, [fetchWorkspaces]);

  const switchWorkspace = useCallback((ws: Workspace) => {
    setActive(ws);
    localStorage.setItem(WS_KEY, ws.id);
  }, []);

  const createWorkspace = useCallback(async (name: string, slug: string) => {
    const { data, error } = await supabase.from('workspaces').insert({ name, slug }).select().single();
    if (error) throw error;
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('users_workspaces').insert({ user_id: user.id, workspace_id: data.id, role: 'super_admin' });
    }
    await fetchWorkspaces();
    return data;
  }, [fetchWorkspaces]);

  return { workspaces, active, loading, switchWorkspace, createWorkspace, refresh: fetchWorkspaces };
}
