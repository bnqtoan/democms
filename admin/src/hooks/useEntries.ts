import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface Entry {
  id: string;
  content_type_id: string;
  workspace_id: string;
  title: string | null;
  slug: string | null;
  data: Record<string, unknown>;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  published_at: string | null;
  scheduled_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

interface UseEntriesOpts {
  workspaceId: string | undefined;
  contentTypeId?: string;
  status?: string;
  cursor?: string;
  limit?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export function useEntries(opts: UseEntriesOpts) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);

  const fetch = useCallback(async () => {
    if (!opts.workspaceId) return;
    setLoading(true);
    let q = supabase.from('entries').select('*').eq('workspace_id', opts.workspaceId);
    if (opts.contentTypeId) q = q.eq('content_type_id', opts.contentTypeId);
    if (opts.status) q = q.eq('status', opts.status);
    const limit = opts.limit || 25;
    const sortBy = opts.sortBy || 'created_at';
    const sortDir = opts.sortDir || 'desc';
    q = q.order(sortBy, { ascending: sortDir === 'asc' }).limit(limit + 1);
    if (opts.cursor) q = q.lt(sortBy, opts.cursor);

    const { data, error } = await q;
    if (!error && data) {
      setHasMore(data.length > limit);
      setEntries(data.slice(0, limit));
    }
    setLoading(false);
  }, [opts.workspaceId, opts.contentTypeId, opts.status, opts.cursor, opts.limit, opts.sortBy, opts.sortDir]);

  useEffect(() => { fetch(); }, [fetch]);

  return { entries, loading, hasMore, refresh: fetch };
}

export function useEntry(entryId: string | undefined) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!entryId) return;
    supabase.from('entries').select('*').eq('id', entryId).single().then(({ data }) => {
      setEntry(data);
      setLoading(false);
    });
  }, [entryId]);

  const save = useCallback(async (updates: Partial<Entry>) => {
    if (!entryId) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from('entries')
      .update({ ...updates, updated_by: user?.id }).eq('id', entryId).select().single();
    if (error) throw error;
    setEntry(data);
    return data;
  }, [entryId]);

  const publish = useCallback(() => save({ status: 'published', published_at: new Date().toISOString() }), [save]);
  const archive = useCallback(() => save({ status: 'archived' }), [save]);
  const submitForReview = useCallback(() => save({ status: 'in_review' }), [save]);
  const toDraft = useCallback(() => save({ status: 'draft' }), [save]);

  return { entry, loading, save, publish, archive, submitForReview, toDraft };
}

export function useBulkEntries(workspaceId: string | undefined) {
  const bulkUpdateStatus = useCallback(async (ids: string[], status: Entry['status']) => {
    if (!workspaceId) return;
    const { error } = await supabase.from('entries').update({ status }).in('id', ids);
    if (error) throw error;
  }, [workspaceId]);

  const bulkDelete = useCallback(async (ids: string[]) => {
    if (!workspaceId) return;
    const { error } = await supabase.from('entries').delete().in('id', ids);
    if (error) throw error;
  }, [workspaceId]);

  return { bulkUpdateStatus, bulkDelete };
}
