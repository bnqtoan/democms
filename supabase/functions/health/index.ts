import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

Deno.serve(async () => {
  const checks: Record<string, { ok: boolean; latency_ms: number; error?: string }> = {};

  // DB check
  const dbStart = performance.now();
  const { error: dbErr } = await supabase.from('workspaces').select('id').limit(1);
  checks.database = { ok: !dbErr, latency_ms: Math.round(performance.now() - dbStart), error: dbErr?.message };

  // Storage check
  const stStart = performance.now();
  const { error: stErr } = await supabase.storage.listBuckets();
  checks.storage = { ok: !stErr, latency_ms: Math.round(performance.now() - stStart), error: stErr?.message };

  const allOk = Object.values(checks).every(c => c.ok);

  return new Response(JSON.stringify({ status: allOk ? 'healthy' : 'degraded', checks, timestamp: new Date().toISOString() }), {
    status: allOk ? 200 : 503,
    headers: { 'Content-Type': 'application/json' },
  });
});
