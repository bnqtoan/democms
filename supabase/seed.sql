-- Seed: demo workspace + blog content type + sample entries
-- Run after migrations. Assumes a user exists in auth.users.

-- Demo workspace
INSERT INTO workspaces (id, name, slug, settings, plan) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Demo Workspace', 'demo', '{"locale": "en"}', 'pro');

-- Blog Post content type
INSERT INTO content_types (id, workspace_id, name, slug, description, schema) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Blog Post', 'blog-post', 'Standard blog post',
  '[
    {"key": "title", "type": "text", "label": "Title", "required": true},
    {"key": "slug", "type": "text", "label": "Slug", "required": true},
    {"key": "excerpt", "type": "text", "label": "Excerpt", "required": false},
    {"key": "body", "type": "richtext", "label": "Body", "required": true},
    {"key": "cover_image", "type": "media", "label": "Cover Image", "required": false},
    {"key": "tags", "type": "multi-select", "label": "Tags", "options": ["tech", "design", "news", "tutorial"]}
  ]');

-- Sample entries
INSERT INTO entries (id, content_type_id, workspace_id, title, slug, data, status, published_at) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'Getting Started with Our CMS', 'getting-started',
   '{"title": "Getting Started with Our CMS", "slug": "getting-started", "excerpt": "Learn how to use the headless CMS", "body": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Welcome to our headless CMS platform."}]}]}, "tags": ["tutorial"]}',
   'published', now()),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'API-First Content Management', 'api-first',
   '{"title": "API-First Content Management", "slug": "api-first", "excerpt": "Why API-first matters", "body": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "API-first architecture enables flexible content delivery."}]}]}, "tags": ["tech"]}',
   'published', now()),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'Design System Integration', 'design-system',
   '{"title": "Design System Integration", "slug": "design-system", "excerpt": "Connecting your design system", "body": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "A headless CMS pairs perfectly with component-driven design systems."}]}]}, "tags": ["design"]}',
   'draft', NULL),
  ('c0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'Real-time Collaboration Features', 'realtime-collab',
   '{"title": "Real-time Collaboration Features", "slug": "realtime-collab", "excerpt": "Edit together in real time", "body": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Multiple editors can work on the same entry simultaneously."}]}]}, "tags": ["news"]}',
   'in_review', NULL),
  ('c0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'Webhook Integration Guide', 'webhook-guide',
   '{"title": "Webhook Integration Guide", "slug": "webhook-guide", "excerpt": "Connect external services", "body": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Webhooks allow you to notify external services when content changes."}]}]}, "tags": ["tutorial", "tech"]}',
   'published', now());
