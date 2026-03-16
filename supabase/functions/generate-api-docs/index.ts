import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const workspaceSlug = url.pathname.split('/').pop();

  const { data: workspace } = await supabase
    .from('workspaces').select('id, name, slug').eq('slug', workspaceSlug).single();
  if (!workspace) return new Response('Workspace not found', { status: 404 });

  const { data: contentTypes } = await supabase
    .from('content_types').select('*').eq('workspace_id', workspace.id);

  const paths: Record<string, any> = {};
  for (const ct of contentTypes || []) {
    const basePath = `/api/v1/${workspace.slug}/entries/${ct.slug}`;
    const properties: Record<string, any> = {};
    for (const field of ct.schema as any[]) {
      properties[field.key] = {
        type: field.type === 'number' ? 'number' : field.type === 'boolean' ? 'boolean' : 'string',
        description: field.label,
      };
    }

    paths[basePath] = {
      get: {
        summary: `List ${ct.name} entries`,
        parameters: [
          { name: 'cursor', in: 'query', schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 25 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['draft', 'in_review', 'published', 'archived'] } },
        ],
        responses: { '200': { description: `List of ${ct.name}`, content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { type: 'object', properties } }, cursor: { type: 'string' } } } } } } },
      },
      post: {
        summary: `Create ${ct.name} entry`,
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties } } } },
        responses: { '201': { description: 'Created' } },
      },
    };
    paths[`${basePath}/{id}`] = {
      get: { summary: `Get ${ct.name} entry`, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: ct.name } } },
      put: { summary: `Update ${ct.name} entry`, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Updated' } } },
      delete: { summary: `Delete ${ct.name} entry`, parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '204': { description: 'Deleted' } } },
    };
  }

  const spec = {
    openapi: '3.0.3',
    info: { title: `${workspace.name} API`, version: '1.0.0' },
    servers: [{ url: Deno.env.get('SUPABASE_URL') }],
    security: [{ ApiKeyAuth: [] }],
    components: { securitySchemes: { ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'Authorization' } } },
    paths,
  };

  return new Response(JSON.stringify(spec, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  });
});
