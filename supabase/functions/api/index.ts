import { createAdminClient } from '../_shared/supabase.ts'
import { authenticateApiKey } from '../_shared/api-key-auth.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  // Handle CORS
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    // Authenticate API key
    const auth = await authenticateApiKey(req)
    const supabase = createAdminClient()

    const url = new URL(req.url)
    const pathParts = url.pathname.split('/').filter(Boolean)

    // Expected path: /api/v1/{workspace}/...
    if (pathParts.length < 3 || pathParts[0] !== 'api' || pathParts[1] !== 'v1') {
      return new Response(JSON.stringify({ error: 'Invalid API path' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const workspace = pathParts[2]
    if (workspace !== auth.workspaceId) {
      return new Response(JSON.stringify({ error: 'Unauthorized workspace access' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const resource = pathParts[3]
    const method = req.method

    // Parse common query params
    const cursor = url.searchParams.get('cursor')
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100)
    const fields = url.searchParams.get('fields')?.split(',')
    const populate = url.searchParams.get('populate')?.split(',')
    const filter = url.searchParams.get('filter')

    let query: any

    // Content Types Routes
    if (resource === 'content-types') {
      if (method === 'GET') {
        query = supabase
          .from('content_types')
          .select('*')
          .eq('workspace_id', workspace)
          .order('created_at', { ascending: false })

        if (cursor) {
          query = query.lt('created_at', cursor)
        }
        query = query.limit(limit)

        const { data, error } = await query
        if (error) throw error

        return new Response(JSON.stringify({ data, pagination: { limit, cursor: data[data.length - 1]?.created_at } }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      if (method === 'POST') {
        if (!auth.scopes.includes('content_types:write')) {
          return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const body = await req.json()
        const { data, error } = await supabase
          .from('content_types')
          .insert({ ...body, workspace_id: workspace })
          .select()
          .single()

        if (error) throw error

        return new Response(JSON.stringify({ data }), {
          status: 201,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
    }

    // Entries Routes
    if (resource === 'entries') {
      const contentType = pathParts[4]
      const entryId = pathParts[5]

      if (method === 'GET' && !entryId) {
        // List entries
        query = supabase
          .from('entries')
          .select(fields ? fields.join(',') : '*')
          .eq('workspace_id', workspace)
          .eq('content_type', contentType)
          .order('created_at', { ascending: false })

        if (filter) {
          try {
            const filterObj = JSON.parse(filter)
            Object.entries(filterObj).forEach(([key, value]) => {
              query = query.contains('data', { [key]: value })
            })
          } catch (e) {
            return new Response(JSON.stringify({ error: 'Invalid filter format' }), {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' }
            })
          }
        }

        if (cursor) {
          query = query.lt('created_at', cursor)
        }
        query = query.limit(limit)

        const { data, error } = await query
        if (error) throw error

        return new Response(JSON.stringify({ data, pagination: { limit, cursor: data[data.length - 1]?.created_at } }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      if (method === 'POST' && !entryId) {
        // Create entry
        if (!auth.scopes.includes('entries:write')) {
          return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const body = await req.json()
        const { data, error } = await supabase
          .from('entries')
          .insert({
            ...body,
            workspace_id: workspace,
            content_type: contentType,
            status: body.status || 'draft'
          })
          .select()
          .single()

        if (error) throw error

        return new Response(JSON.stringify({ data }), {
          status: 201,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      if (method === 'GET' && entryId) {
        // Get single entry
        const { data, error } = await supabase
          .from('entries')
          .select(fields ? fields.join(',') : '*')
          .eq('workspace_id', workspace)
          .eq('content_type', contentType)
          .eq('id', entryId)
          .single()

        if (error) throw error

        return new Response(JSON.stringify({ data }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      if (method === 'PUT' && entryId) {
        // Update entry
        if (!auth.scopes.includes('entries:write')) {
          return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const body = await req.json()
        const { data, error } = await supabase
          .from('entries')
          .update(body)
          .eq('workspace_id', workspace)
          .eq('content_type', contentType)
          .eq('id', entryId)
          .select()
          .single()

        if (error) throw error

        return new Response(JSON.stringify({ data }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      if (method === 'DELETE' && entryId) {
        // Delete entry
        if (!auth.scopes.includes('entries:delete')) {
          return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const { error } = await supabase
          .from('entries')
          .delete()
          .eq('workspace_id', workspace)
          .eq('content_type', contentType)
          .eq('id', entryId)

        if (error) throw error

        return new Response('', { status: 204, headers: corsHeaders })
      }
    }

    // Assets Routes
    if (resource === 'assets') {
      if (method === 'GET') {
        query = supabase
          .from('assets')
          .select('*')
          .eq('workspace_id', workspace)
          .order('created_at', { ascending: false })

        if (cursor) {
          query = query.lt('created_at', cursor)
        }
        query = query.limit(limit)

        const { data, error } = await query
        if (error) throw error

        return new Response(JSON.stringify({ data, pagination: { limit, cursor: data[data.length - 1]?.created_at } }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      if (method === 'POST') {
        if (!auth.scopes.includes('assets:write')) {
          return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const body = await req.json()
        const { data, error } = await supabase
          .from('assets')
          .insert({ ...body, workspace_id: workspace })
          .select()
          .single()

        if (error) throw error

        return new Response(JSON.stringify({ data }), {
          status: 201,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
    }

    // Search Route
    if (resource === 'search' && method === 'POST') {
      if (!auth.scopes.includes('entries:read')) {
        return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      const body = await req.json()
      const { query: searchQuery, content_types } = body

      let query = supabase
        .from('entries')
        .select('*')
        .eq('workspace_id', workspace)
        .textSearch('search_vector', searchQuery)

      if (content_types && content_types.length > 0) {
        query = query.in('content_type', content_types)
      }

      if (cursor) {
        query = query.lt('created_at', cursor)
      }
      query = query.limit(limit)

      const { data, error } = await query
      if (error) throw error

      return new Response(JSON.stringify({ data, pagination: { limit, cursor: data[data.length - 1]?.created_at } }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('API Error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})