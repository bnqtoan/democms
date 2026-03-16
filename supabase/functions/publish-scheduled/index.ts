import { createAdminClient } from '../_shared/supabase.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  // Handle CORS
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const supabase = createAdminClient()
    const now = new Date().toISOString()

    // Find entries scheduled for publishing
    const { data: scheduledEntries, error: selectError } = await supabase
      .from('entries')
      .select('id, workspace_id, content_type, title')
      .eq('status', 'draft')
      .not('scheduled_at', 'is', null)
      .lte('scheduled_at', now)

    if (selectError) {
      throw selectError
    }

    if (!scheduledEntries || scheduledEntries.length === 0) {
      console.log('No scheduled entries to publish')
      return new Response(JSON.stringify({ message: 'No entries to publish', count: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const entryIds = scheduledEntries.map(entry => entry.id)

    // Update entries to published status
    const { data: publishedEntries, error: updateError } = await supabase
      .from('entries')
      .update({
        status: 'published',
        published_at: now,
        scheduled_at: null
      })
      .in('id', entryIds)
      .select('id, workspace_id, content_type, title, published_at')

    if (updateError) {
      throw updateError
    }

    // Create entry versions for published entries
    const versionInserts = publishedEntries.map(entry => ({
      entry_id: entry.id,
      workspace_id: entry.workspace_id,
      version: 1, // This should be calculated based on existing versions
      status: 'published',
      data: {}, // This should copy the current entry data
      created_at: now
    }))

    if (versionInserts.length > 0) {
      const { error: versionError } = await supabase
        .from('entry_versions')
        .insert(versionInserts)

      if (versionError) {
        console.error('Error creating entry versions:', versionError)
        // Don't fail the whole operation if versioning fails
      }
    }

    // Log the published entries
    publishedEntries.forEach(entry => {
      console.log(`Published scheduled entry: ${entry.title || entry.id} (${entry.content_type})`)
    })

    // Send realtime notifications for each workspace
    const workspaceIds = [...new Set(publishedEntries.map(e => e.workspace_id))]
    for (const workspaceId of workspaceIds) {
      const workspaceEntries = publishedEntries.filter(e => e.workspace_id === workspaceId)

      await supabase.channel(`workspace:${workspaceId}:entries`)
        .send({
          type: 'broadcast',
          event: 'entries_published',
          payload: {
            entries: workspaceEntries,
            published_at: now
          }
        })

      await supabase.channel(`workspace:${workspaceId}:notifications`)
        .send({
          type: 'broadcast',
          event: 'system_notification',
          payload: {
            type: 'success',
            message: `${workspaceEntries.length} scheduled ${workspaceEntries.length === 1 ? 'entry' : 'entries'} published`,
            entries: workspaceEntries.map(e => ({ id: e.id, title: e.title, content_type: e.content_type }))
          }
        })
    }

    return new Response(JSON.stringify({
      message: 'Scheduled entries published successfully',
      count: publishedEntries.length,
      entries: publishedEntries.map(e => ({ id: e.id, title: e.title, content_type: e.content_type }))
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Publish scheduled error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})