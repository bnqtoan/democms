import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface ContentTypeField {
  key: string;
  type: 'text' | 'richtext' | 'number' | 'boolean' | 'date' | 'media' | 'reference' | 'json' | 'select' | 'multi-select';
  label: string;
  required?: boolean;
  default_value?: unknown;
  options?: string[];
  reference_type?: string;
  validation?: Record<string, unknown>;
}

export interface ContentType {
  id: string;
  workspace_id: string;
  name: string;
  slug: string;
  description: string | null;
  schema: ContentTypeField[];
  created_at: string;
  updated_at: string;
}

export function useContentTypes(workspaceId: string | undefined) {
  const [types, setTypes] = useState<ContentType[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!workspaceId) return;
    const { data } = await supabase.from('content_types').select('*').eq('workspace_id', workspaceId).order('name');
    setTypes(data || []);
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = useCallback(async (ct: Partial<ContentType>) => {
    const { data, error } = await supabase.from('content_types').insert({ ...ct, workspace_id: workspaceId }).select().single();
    if (error) throw error;
    await fetch();
    return data;
  }, [workspaceId, fetch]);

  const update = useCallback(async (id: string, ct: Partial<ContentType>) => {
    const { data, error } = await supabase.from('content_types').update(ct).eq('id', id).select().single();
    if (error) throw error;
    await fetch();
    return data;
  }, [fetch]);

  const remove = useCallback(async (id: string) => {
    const { error } = await supabase.from('content_types').delete().eq('id', id);
    if (error) throw error;
    await fetch();
  }, [fetch]);

  return { types, loading, create, update, remove, refresh: fetch };
}
