# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Headless CMS platform built on Supabase. Multi-tenant, API-first, with real-time collaborative editing.

## Tech Stack

- **Database:** Supabase (PostgreSQL 15+) with RLS on every table
- **Auth:** Supabase Auth (email/password, Google, GitHub OAuth, magic links) + custom RBAC
- **Storage:** Supabase Storage (per-workspace buckets)
- **API:** Supabase Edge Functions + PostgREST
- **Admin UI:** React + TailwindCSS
- **Rich Text:** TipTap/ProseMirror (JSON format)
- **Realtime:** Supabase Realtime Channels

## Architecture

### Multi-tenancy
Workspace is the tenancy root. All data is workspace-scoped. RLS policies enforce access based on user role within workspace context.

### Roles (workspace-scoped)
Super Admin > Admin > Editor > Viewer. API keys have separate scoped access.

### Core Tables
- `workspaces` — tenancy root with settings (jsonb)
- `content_types` — dynamic schemas stored as jsonb
- `entries` — content records with data (jsonb), status workflow: Draft → In Review → Published → Archived
- `entry_versions` — version history per entry
- `assets` — media metadata, linked to Supabase Storage
- `users_workspaces` — RBAC junction (user + workspace + role)
- `webhooks`, `api_keys` — integrations and external access

### API Pattern
`/api/v1/{workspace}/...` — all endpoints workspace-scoped. Cursor-based pagination, jsonb filtering, field selection, reference population.

### Edge Functions
- `process-image` — thumbnail generation, optimization on upload
- `publish-scheduled` — pg_cron every minute, publishes entries at scheduled time
- `dispatch-webhooks` — fan-out with retry queue (exponential backoff, max 5)
- `search-reindex` — update tsvector on entry changes

### Realtime Channels
- `workspace:{id}:entries` — live content list
- `entry:{id}:editing` — collaborative editing + presence
- `workspace:{id}:notifications` — system alerts

### Storage Buckets
- `workspace-{id}-assets` — authenticated, Editor+ to write, Viewer+ to read
- `workspace-{id}-public` — public CDN reads, Editor+ to write
- `system-avatars` — user-scoped

## Key Constraints
- API p95 response < 200ms for reads
- Admin UI TTI < 2s on 4G
- Support 20 concurrent editors per entry
- 1M+ entries per workspace with consistent query performance
- Full-text search via PostgreSQL GIN indexes + tsvector
