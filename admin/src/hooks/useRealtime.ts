import { useEffect, useState, useCallback, useRef } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Entry } from './useEntries';

// Live entry list updates
export function useRealtimeEntries(workspaceId: string | undefined, onEvent: (payload: any) => void) {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    const channel = supabase.channel(`workspace:${workspaceId}:entries`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries', filter: `workspace_id=eq.${workspaceId}` }, onEvent)
      .subscribe();
    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
  }, [workspaceId, onEvent]);
}

// Collaborative editing
interface PresenceUser { userId: string; displayName: string; avatarUrl?: string; field?: string; }

export function useRealtimeEntry(entryId: string | undefined) {
  const [activeUsers, setActiveUsers] = useState<PresenceUser[]>([]);
  const [fieldChanges, setFieldChanges] = useState<Record<string, unknown>>({});
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!entryId) return;
    const channel = supabase.channel(`entry:${entryId}:editing`, { config: { presence: { key: entryId } } });

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      const users = Object.values(state).flat().map((p: any) => ({
        userId: p.userId, displayName: p.displayName, avatarUrl: p.avatarUrl, field: p.field,
      }));
      setActiveUsers(users);
    });

    channel.on('broadcast', { event: 'field_change' }, ({ payload }) => {
      setFieldChanges(prev => ({ ...prev, [payload.field]: payload.value }));
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          channel.track({ userId: user.id, displayName: user.email, onlineAt: new Date().toISOString() });
        }
      }
    });

    channelRef.current = channel;
    return () => { supabase.removeChannel(channel); };
  }, [entryId]);

  const broadcastFieldChange = useCallback((field: string, value: unknown) => {
    channelRef.current?.send({ type: 'broadcast', event: 'field_change', payload: { field, value } });
  }, []);

  const trackField = useCallback(async (field: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      channelRef.current?.track({ userId: user.id, displayName: user.email, field, onlineAt: new Date().toISOString() });
    }
  }, []);

  return { activeUsers, fieldChanges, broadcastFieldChange, trackField };
}
