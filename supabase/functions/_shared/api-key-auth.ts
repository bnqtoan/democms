import { createAdminClient } from './supabase.ts'

export interface ApiKeyAuth {
  workspaceId: string
  scopes: string[]
}

export async function authenticateApiKey(request: Request): Promise<ApiKeyAuth> {
  const authHeader = request.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header')
  }

  const apiKey = authHeader.slice(7) // Remove "Bearer "

  // Hash the API key with SHA-256
  const encoder = new TextEncoder()
  const data = encoder.encode(apiKey)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = new Uint8Array(hashBuffer)
  const hashedKey = Array.from(hashArray, byte => byte.toString(16).padStart(2, '0')).join('')

  const supabase = createAdminClient()

  const { data: result, error } = await supabase.rpc('validate_api_key', {
    key_hash: hashedKey
  })

  if (error || !result) {
    throw new Error('Invalid API key')
  }

  return {
    workspaceId: result.workspace_id,
    scopes: result.scopes || []
  }
}