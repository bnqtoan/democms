import { createAdminClient } from '../_shared/supabase.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

interface EntryChangeEvent {
  type: 'INSERT' | 'UPDATE' | 'DELETE'
  table: string
  record: {
    id: string
    workspace_id: string
    content_type: string
    title?: string
    status: string
    data: any
    created_at: string
    updated_at: string
  }
  old_record?: any
}

interface Webhook {
  id: string
  workspace_id: string
  url: string
  secret: string
  events: string[]
  is_active: boolean
}

Deno.serve(async (req) => {
  // Handle CORS
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const event: EntryChangeEvent = await req.json()
    const supabase = createAdminClient()

    // Map database event to webhook event
    const eventType = `entry.${event.type.toLowerCase()}`
    const workspaceId = event.record.workspace_id

    // Find active webhooks that listen for this event
    const { data: webhooks, error: webhookError } = await supabase
      .from('webhooks')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('is_active', true)
      .contains('events', [eventType])

    if (webhookError) {
      throw webhookError
    }

    if (!webhooks || webhooks.length === 0) {
      console.log(`No active webhooks for event ${eventType} in workspace ${workspaceId}`)
      return new Response('OK', { headers: corsHeaders })
    }

    // Prepare webhook payload
    const payload = {
      event: eventType,
      workspace_id: workspaceId,
      timestamp: new Date().toISOString(),
      data: {
        id: event.record.id,
        content_type: event.record.content_type,
        title: event.record.title,
        status: event.record.status,
        data: event.record.data,
        created_at: event.record.created_at,
        updated_at: event.record.updated_at
      }
    }

    // Add old data for UPDATE events
    if (event.type === 'UPDATE' && event.old_record) {
      payload.data.previous = {
        status: event.old_record.status,
        data: event.old_record.data,
        updated_at: event.old_record.updated_at
      }
    }

    const payloadString = JSON.stringify(payload)
    const now = new Date().toISOString()

    // Create webhook deliveries for each webhook
    const deliveries = []
    for (const webhook of webhooks) {
      // Create HMAC-SHA256 signature
      const secret = webhook.secret
      const encoder = new TextEncoder()
      const keyData = encoder.encode(secret)
      const messageData = encoder.encode(payloadString)

      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      )

      const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, messageData)
      const signatureArray = new Uint8Array(signatureBuffer)
      const signature = 'sha256=' + Array.from(signatureArray, byte =>
        byte.toString(16).padStart(2, '0')
      ).join('')

      deliveries.push({
        webhook_id: webhook.id,
        workspace_id: workspaceId,
        event_type: eventType,
        payload: payload,
        signature,
        status: 'pending',
        attempts: 0,
        next_retry_at: now,
        created_at: now
      })
    }

    // Insert webhook deliveries
    const { data: createdDeliveries, error: insertError } = await supabase
      .from('webhook_deliveries')
      .insert(deliveries)
      .select('id, webhook_id')

    if (insertError) {
      throw insertError
    }

    // Dispatch webhooks immediately
    const dispatchPromises = createdDeliveries.map(async (delivery) => {
      const webhook = webhooks.find(w => w.id === delivery.webhook_id)!
      return dispatchWebhook(supabase, delivery.id, webhook, payloadString, payload.data.signature)
    })

    // Don't wait for all webhooks to complete
    Promise.allSettled(dispatchPromises).then(results => {
      const successful = results.filter(r => r.status === 'fulfilled').length
      const failed = results.filter(r => r.status === 'rejected').length
      console.log(`Webhook dispatch results: ${successful} successful, ${failed} failed`)
    })

    return new Response(JSON.stringify({
      message: 'Webhooks dispatched',
      webhook_count: webhooks.length,
      event_type: eventType
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Dispatch webhooks error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

async function dispatchWebhook(supabase: any, deliveryId: string, webhook: Webhook, payloadString: string, signature: string): Promise<void> {
  try {
    const response = await fetch(webhook.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'CMS-Webhook/1.0',
        'X-Webhook-Signature': signature,
        'X-Webhook-Delivery': deliveryId
      },
      body: payloadString
    })

    if (response.ok) {
      // Success - update delivery status
      await supabase
        .from('webhook_deliveries')
        .update({
          status: 'delivered',
          response_status: response.status,
          response_body: await response.text().catch(() => ''),
          delivered_at: new Date().toISOString()
        })
        .eq('id', deliveryId)

      console.log(`Webhook delivered successfully: ${webhook.url}`)
    } else {
      throw new Error(`HTTP ${response.status}: ${await response.text().catch(() => 'Unknown error')}`)
    }

  } catch (error) {
    console.error(`Webhook delivery failed: ${webhook.url}`, error)

    // Calculate next retry with exponential backoff
    const retryDelays = [60, 300, 1500, 7200, 36000] // 1m, 5m, 25m, 2h, 10h in seconds

    const { data: currentDelivery } = await supabase
      .from('webhook_deliveries')
      .select('attempts')
      .eq('id', deliveryId)
      .single()

    const attempts = (currentDelivery?.attempts || 0) + 1
    const maxAttempts = 5

    let updateData: any = {
      attempts,
      last_error: error.message,
      status: attempts >= maxAttempts ? 'failed' : 'pending'
    }

    if (attempts < maxAttempts) {
      const delaySeconds = retryDelays[attempts - 1] || retryDelays[retryDelays.length - 1]
      const nextRetry = new Date(Date.now() + delaySeconds * 1000).toISOString()
      updateData.next_retry_at = nextRetry
    } else {
      updateData.failed_at = new Date().toISOString()
    }

    await supabase
      .from('webhook_deliveries')
      .update(updateData)
      .eq('id', deliveryId)
  }
}