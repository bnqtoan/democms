import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface EntryVersion {
  id: string;
  entry_id: string;
  data: Record<string, unknown>;
  title: string | null;
  version: number;
  created_by: string | null;
  created_at: string;
}

export function useVersions(entryId: string | undefined) {
  const [versions, setVersions] = useState<EntryVersion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!entryId) return;
    supabase.from('entry_versions').select('*').eq('entry_id', entryId).order('version', { ascending: false })
      .then(({ data }) => { setVersions(data || []); setLoading(false); });
  }, [entryId]);

  const rollback = useCallback(async (version: EntryVersion) => {
    const { error } = await supabase.from('entries').update({ data: version.data, title: version.title }).eq('id', version.entry_id);
    if (error) throw error;
  }, []);

  return { versions, loading, rollback };
}
