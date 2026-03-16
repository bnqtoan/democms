import { createAdminClient } from '../_shared/supabase.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

interface StorageEvent {
  type: 'INSERT' | 'UPDATE' | 'DELETE'
  table: string
  record: {
    id: string
    name: string
    bucket_id: string
    metadata: any
  }
  old_record?: any
}

Deno.serve(async (req) => {
  // Handle CORS
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const event: StorageEvent = await req.json()

    // Only process INSERT events for images
    if (event.type !== 'INSERT' || !event.record.metadata?.mimetype?.startsWith('image/')) {
      return new Response('OK', { headers: corsHeaders })
    }

    const supabase = createAdminClient()
    const { record } = event

    // Extract workspace_id from bucket name (format: workspace-{id}-assets or workspace-{id}-public)
    const bucketMatch = record.bucket_id.match(/^workspace-(.+)-(assets|public)$/)
    if (!bucketMatch) {
      console.error('Invalid bucket format:', record.bucket_id)
      return new Response('OK', { headers: corsHeaders })
    }

    const workspaceId = bucketMatch[1]

    // Download the image to get dimensions
    const { data: fileData, error: downloadError } = await supabase.storage
      .from(record.bucket_id)
      .download(record.name)

    if (downloadError) {
      console.error('Error downloading file:', downloadError)
      return new Response('OK', { headers: corsHeaders })
    }

    // Convert blob to array buffer for image processing
    const arrayBuffer = await fileData.arrayBuffer()
    const uint8Array = new Uint8Array(arrayBuffer)

    // Basic image dimension extraction (simplified - in production you'd use a proper image library)
    let width = 0
    let height = 0
    let format = 'unknown'

    // Simple JPEG header check
    if (uint8Array[0] === 0xFF && uint8Array[1] === 0xD8) {
      format = 'jpeg'
      // Very basic JPEG dimension extraction (simplified)
      for (let i = 0; i < uint8Array.length - 4; i++) {
        if (uint8Array[i] === 0xFF && uint8Array[i + 1] === 0xC0) {
          height = (uint8Array[i + 5] << 8) | uint8Array[i + 6]
          width = (uint8Array[i + 7] << 8) | uint8Array[i + 8]
          break
        }
      }
    }
    // Simple PNG header check
    else if (uint8Array[0] === 0x89 && uint8Array[1] === 0x50 && uint8Array[2] === 0x4E && uint8Array[3] === 0x47) {
      format = 'png'
      // PNG dimensions are at bytes 16-23
      if (uint8Array.length >= 24) {
        width = (uint8Array[16] << 24) | (uint8Array[17] << 16) | (uint8Array[18] << 8) | uint8Array[19]
        height = (uint8Array[20] << 24) | (uint8Array[21] << 16) | (uint8Array[22] << 8) | uint8Array[23]
      }
    }

    // Generate thumbnail metadata (in production, you'd create actual thumbnail files)
    const thumbnailMetadata = {
      small: { width: Math.min(width, 200), height: Math.min(height, 200) },
      medium: { width: Math.min(width, 500), height: Math.min(height, 500) },
      large: { width: Math.min(width, 1000), height: Math.min(height, 1000) }
    }

    // Update or create asset record
    const assetData = {
      workspace_id: workspaceId,
      filename: record.name,
      storage_path: record.name,
      bucket: record.bucket_id,
      mime_type: record.metadata.mimetype,
      size: record.metadata.size,
      metadata: {
        width,
        height,
        format,
        thumbnails: thumbnailMetadata
      }
    }

    const { error: upsertError } = await supabase
      .from('assets')
      .upsert(assetData, {
        onConflict: 'workspace_id,storage_path'
      })

    if (upsertError) {
      console.error('Error upserting asset:', upsertError)
      return new Response('Error', { status: 500, headers: corsHeaders })
    }

    console.log(`Processed image: ${record.name} (${width}x${height})`)

    return new Response('OK', { headers: corsHeaders })

  } catch (error) {
    console.error('Process image error:', error)
    return new Response('Error', { status: 500, headers: corsHeaders })
  }
})