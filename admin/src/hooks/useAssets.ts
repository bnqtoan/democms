import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface Asset {
  id: string;
  workspace_id: string;
  storage_path: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export function useAssets(workspaceId: string | undefined) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!workspaceId) return;
    const { data } = await supabase.from('assets').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false });
    setAssets(data || []);
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => { fetch(); }, [fetch]);

  const upload = useCallback(async (file: File) => {
    if (!workspaceId) throw new Error('No workspace');
    const path = `${workspaceId}/${Date.now()}_${file.name}`;
    const bucket = `workspace-${workspaceId}-assets`;
    const { error: uploadErr } = await supabase.storage.from(bucket).upload(path, file);
    if (uploadErr) throw uploadErr;

    const { data, error } = await supabase.from('assets').insert({
      workspace_id: workspaceId,
      storage_path: `${bucket}/${path}`,
      filename: file.name,
      mime_type: file.type,
      size_bytes: file.size,
    }).select().single();
    if (error) throw error;
    await fetch();
    return data;
  }, [workspaceId, fetch]);

  const remove = useCallback(async (asset: Asset) => {
    const parts = asset.storage_path.split('/');
    const bucket = parts[0];
    const path = parts.slice(1).join('/');
    await supabase.storage.from(bucket).remove([path]);
    await supabase.from('assets').delete().eq('id', asset.id);
    await fetch();
  }, [fetch]);

  const getUrl = useCallback((asset: Asset) => {
    const parts = asset.storage_path.split('/');
    const bucket = parts[0];
    const path = parts.slice(1).join('/');
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }, []);

  return { assets, loading, upload, remove, getUrl, refresh: fetch };
}
