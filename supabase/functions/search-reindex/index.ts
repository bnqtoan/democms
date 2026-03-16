import { createAdminClient } from '../_shared/supabase.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

interface TipTapNode {
  type: string
  content?: TipTapNode[]
  text?: string
  attrs?: any
  marks?: any[]
}

Deno.serve(async (req) => {
  // Handle CORS
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const body = await req.json()
    const { entry_id, workspace_id } = body

    const supabase = createAdminClient()

    if (entry_id && entry_id !== 'all') {
      // Reindex specific entry
      await reindexEntry(supabase, entry_id)
      return new Response(JSON.stringify({ message: 'Entry reindexed', entry_id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    } else if (workspace_id) {
      // Reindex all entries in workspace
      const { data: entries, error } = await supabase
        .from('entries')
        .select('id')
        .eq('workspace_id', workspace_id)

      if (error) throw error

      let processed = 0
      const batchSize = 10

      for (let i = 0; i < entries.length; i += batchSize) {
        const batch = entries.slice(i, i + batchSize)
        const promises = batch.map(entry => reindexEntry(supabase, entry.id))
        await Promise.allSettled(promises)
        processed += batch.length

        // Log progress for large workspaces
        if (entries.length > 100 && processed % 50 === 0) {
          console.log(`Reindexed ${processed}/${entries.length} entries`)
        }
      }

      return new Response(JSON.stringify({
        message: 'Workspace reindexed',
        workspace_id,
        entries_processed: processed
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    } else {
      return new Response(JSON.stringify({ error: 'entry_id or workspace_id required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

  } catch (error) {
    console.error('Search reindex error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

async function reindexEntry(supabase: any, entryId: string): Promise<void> {
  try {
    // Get the entry data
    const { data: entry, error: selectError } = await supabase
      .from('entries')
      .select('id, title, data, content_type')
      .eq('id', entryId)
      .single()

    if (selectError) {
      console.error(`Error fetching entry ${entryId}:`, selectError)
      return
    }

    // Extract searchable text
    const searchableText = extractSearchableText(entry)

    // Update the search_vector column
    const { error: updateError } = await supabase
      .from('entries')
      .update({ search_vector: searchableText })
      .eq('id', entryId)

    if (updateError) {
      console.error(`Error updating search vector for entry ${entryId}:`, updateError)
      return
    }

    console.log(`Reindexed entry ${entryId}: "${entry.title || 'Untitled'}"`)

  } catch (error) {
    console.error(`Error reindexing entry ${entryId}:`, error)
  }
}

function extractSearchableText(entry: any): string {
  const textParts: string[] = []

  // Add title if it exists
  if (entry.title) {
    textParts.push(entry.title)
  }

  // Add content type for categorization
  if (entry.content_type) {
    textParts.push(entry.content_type.replace(/[_-]/g, ' '))
  }

  // Extract text from entry data
  if (entry.data && typeof entry.data === 'object') {
    extractTextFromObject(entry.data, textParts)
  }

  return textParts.join(' ').trim()
}

function extractTextFromObject(obj: any, textParts: string[]): void {
  if (!obj || typeof obj !== 'object') {
    return
  }

  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) {
      continue
    }

    if (typeof value === 'string') {
      // Skip very short strings and technical fields
      if (value.length > 2 && !isMetadataField(key)) {
        textParts.push(value)
      }
    } else if (typeof value === 'number') {
      textParts.push(value.toString())
    } else if (Array.isArray(value)) {
      // Handle arrays (including TipTap content arrays)
      value.forEach(item => {
        if (typeof item === 'string' && item.length > 2) {
          textParts.push(item)
        } else if (typeof item === 'object') {
          // Check if this looks like TipTap content
          if (item && (item.type || item.text || item.content)) {
            extractTipTapText(item, textParts)
          } else {
            extractTextFromObject(item, textParts)
          }
        }
      })
    } else if (typeof value === 'object') {
      // Check if this looks like TipTap content
      if (value.type || value.text || value.content) {
        extractTipTapText(value, textParts)
      } else {
        extractTextFromObject(value, textParts)
      }
    }
  }
}

function extractTipTapText(node: TipTapNode, textParts: string[]): void {
  if (!node) return

  // Extract text content from text nodes
  if (node.text && typeof node.text === 'string' && node.text.trim().length > 0) {
    textParts.push(node.text.trim())
  }

  // Extract alt text from images
  if (node.type === 'image' && node.attrs?.alt) {
    textParts.push(node.attrs.alt)
  }

  // Extract href text from links (just the domain for context)
  if (node.type === 'link' && node.attrs?.href) {
    try {
      const url = new URL(node.attrs.href)
      textParts.push(url.hostname)
    } catch {
      // Invalid URL, skip
    }
  }

  // Recursively process child content
  if (node.content && Array.isArray(node.content)) {
    node.content.forEach(child => extractTipTapText(child, textParts))
  }
}

function isMetadataField(key: string): boolean {
  const metadataFields = [
    'id', 'uuid', 'guid', 'hash', 'token', 'key',
    'created_at', 'updated_at', 'deleted_at',
    'created_by', 'updated_by', 'deleted_by',
    'version', 'revision', 'status',
    'mime_type', 'content_type', 'encoding',
    'width', 'height', 'size', 'duration',
    'lat', 'lng', 'latitude', 'longitude',
    'css', 'style', 'class', 'className'
  ]

  const lowerKey = key.toLowerCase()
  return metadataFields.some(field =>
    lowerKey === field ||
    lowerKey.endsWith('_' + field) ||
    lowerKey.endsWith(field + '_id') ||
    lowerKey.startsWith(field + '_')
  )
}