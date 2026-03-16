# Product Requirements Document
## CMS Platform — Supabase Edition

| | |
|---|---|
| **Version** | 1.0 |
| **Date** | March 2026 |
| **Author** | [Product Owner] |
| **Status** | Draft |

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Technical Architecture](#2-technical-architecture)
3. [Feature Requirements](#3-feature-requirements)
4. [Supabase Implementation Details](#4-supabase-implementation-details)
5. [Non-Functional Requirements](#5-non-functional-requirements)
6. [Milestones & Roadmap](#6-milestones--roadmap)
7. [Success Metrics](#7-success-metrics)
8. [Open Questions & Risks](#8-open-questions--risks)

---

## 1. Product Overview

A modern, headless CMS platform built on Supabase (PostgreSQL + Auth + Storage + Realtime). Designed for content teams who need a fast, extensible, API-first content management system with real-time collaboration and fine-grained access control.

### 1.1 Problem Statement

- Existing CMS solutions are either too rigid (WordPress) or too expensive (Contentful, Sanity at scale)
- Teams need real-time collaboration but most open-source CMS lack it
- Developer experience suffers from poor API design and vendor lock-in
- Content modeling is inflexible, requiring code changes for schema updates

### 1.2 Product Vision

Build a CMS that gives content teams the speed of a SaaS product with the flexibility of a self-hosted solution, powered by Supabase's real-time PostgreSQL infrastructure.

### 1.3 Target Users

| Persona | Description | Key Need |
|---|---|---|
| Content Editor | Non-technical, writes/publishes daily | Simple UI, media management, scheduling |
| Developer | Builds frontends consuming CMS API | Clean REST/GraphQL API, webhooks, SDK |
| Admin | Manages team, roles, content models | RBAC, audit logs, schema builder |
| Agency | Manages multiple client sites | Multi-tenancy, white-label, bulk ops |

---

## 2. Technical Architecture

### 2.1 Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Database | Supabase (PostgreSQL 15+) | RLS, realtime subscriptions, JSON columns |
| Auth | Supabase Auth + custom RBAC | OAuth, magic links, JWT + role-based policies |
| Storage | Supabase Storage | S3-compatible, image transforms, CDN-ready |
| API | Supabase Edge Functions + PostgREST | Auto-generated REST, custom logic at edge |
| Admin UI | React + TailwindCSS | Component-driven, responsive, accessible |
| Realtime | Supabase Realtime (Channels) | Live content editing, presence indicators |

### 2.2 Database Schema (Core Tables)

| Table | Purpose | Key Columns |
|---|---|---|
| `workspaces` | Multi-tenancy root | id, name, slug, settings (jsonb), plan |
| `content_types` | Dynamic schema definitions | id, workspace_id, name, slug, schema (jsonb) |
| `entries` | Content records | id, content_type_id, data (jsonb), status, published_at |
| `entry_versions` | Version history | id, entry_id, data (jsonb), version, created_by |
| `assets` | Media files metadata | id, workspace_id, path, mime_type, metadata (jsonb) |
| `users_workspaces` | RBAC junction | user_id, workspace_id, role (enum) |
| `webhooks` | Event-driven integrations | id, workspace_id, url, events[], active |
| `api_keys` | External API access | id, workspace_id, key_hash, scopes[], expires_at |

### 2.3 Row Level Security (RLS) Strategy

Every table enforces RLS policies. Access is determined by the user's role within the workspace context:

- **Super Admin:** Full access across all workspaces
- **Admin:** Full CRUD within their workspace
- **Editor:** Create/update entries + manage assets in their workspace
- **Viewer:** Read-only access to published content
- **API Key:** Scoped access per key configuration

---

## 3. Feature Requirements

### 3.1 Content Modeling (P0)

| Feature | Description | Acceptance Criteria |
|---|---|---|
| Schema Builder | Visual UI to define content types with field types | Support: text, rich text, number, boolean, date, media, reference, JSON, select, multi-select |
| Field Validation | Per-field validation rules stored in schema | Required, min/max length, regex, unique, custom |
| Schema Versioning | Track schema changes over time | Migration auto-generated, backward-compatible API |
| Relationships | One-to-many, many-to-many references | Reference fields with inline preview, cascading options |

### 3.2 Content Management (P0)

- Rich text editor with media embedding (TipTap/ProseMirror)
- Draft → In Review → Published → Archived status workflow
- Version history with diff view and one-click rollback
- Scheduled publishing with cron-based Edge Functions
- Bulk operations: publish, unpublish, delete, tag, export
- Real-time collaborative editing with presence cursors via Supabase Realtime

### 3.3 Media Management (P0)

- Upload to Supabase Storage with automatic image optimization
- Folder structure with drag-and-drop organization
- On-the-fly image transforms (resize, crop, format conversion)
- Asset usage tracking: see which entries reference an asset
- Bulk upload with progress indicators

### 3.4 API Layer (P0)

| Endpoint Pattern | Method | Description |
|---|---|---|
| `/api/v1/{workspace}/content-types` | GET, POST | List/create content types |
| `/api/v1/{workspace}/entries/{type}` | GET, POST | List/create entries by type |
| `/api/v1/{workspace}/entries/{type}/{id}` | GET, PUT, DELETE | CRUD single entry |
| `/api/v1/{workspace}/assets` | GET, POST | List/upload assets |
| `/api/v1/{workspace}/search` | POST | Full-text search across entries |

All endpoints support: pagination (cursor-based), filtering (jsonb operators), sorting, field selection, and population of references.

### 3.5 Authentication & Authorization (P0)

- Supabase Auth: Email/password, Google, GitHub OAuth
- Magic link login for content editors
- Workspace-scoped RBAC with 4 roles (Super Admin, Admin, Editor, Viewer)
- API key management with granular scopes
- Session management with refresh token rotation

### 3.6 Webhooks & Integrations (P1)

- Configurable webhooks per event type (entry.created, entry.published, asset.uploaded, etc.)
- Webhook delivery with retry logic (exponential backoff, max 5 retries)
- Webhook logs with request/response inspection
- Built-in integrations: Vercel deploy hooks, Cloudflare Pages, Netlify

### 3.7 Search & Filtering (P1)

- PostgreSQL full-text search with GIN indexes on content fields
- Faceted filtering by content type, status, tags, date range
- Search suggestions with tsvector ranking

### 3.8 Analytics & Audit (P2)

- Content analytics: publish frequency, editor activity, popular entries
- API usage dashboard: requests/day, latency percentiles, error rates
- Full audit log: who changed what, when, with diff

---

## 4. Supabase Implementation Details

### 4.1 Edge Functions

| Function | Trigger | Purpose |
|---|---|---|
| `process-image` | Storage upload webhook | Generate thumbnails, extract metadata, optimize |
| `publish-scheduled` | pg_cron (every minute) | Check + publish entries with scheduled publish_at |
| `dispatch-webhooks` | Database trigger on entries | Fan out webhook deliveries with retry queue |
| `generate-api-docs` | Content type schema change | Auto-generate OpenAPI spec per workspace |
| `search-reindex` | Entry create/update/delete | Update tsvector search index |

### 4.2 Realtime Subscriptions

Channels used for real-time features:

- `workspace:{id}:entries` — Live content list updates
- `entry:{id}:editing` — Collaborative editing with presence
- `workspace:{id}:notifications` — System alerts, publish events

### 4.3 Storage Buckets

| Bucket | Access | Policy |
|---|---|---|
| `workspace-{id}-assets` | Authenticated (workspace members) | RLS: workspace role >= Editor for upload, >= Viewer for read |
| `workspace-{id}-public` | Public (CDN) | Read: anyone. Write: workspace role >= Editor |
| `system-avatars` | Authenticated | Users can only upload/read their own avatar |

---

## 5. Non-Functional Requirements

| Category | Requirement | Target |
|---|---|---|
| Performance | API response time (p95) | < 200ms for content reads |
| Performance | Admin UI Time to Interactive | < 2s on 4G connection |
| Scalability | Concurrent editors per entry | Up to 20 simultaneous |
| Scalability | Entries per workspace | 1M+ with consistent query perf |
| Availability | Uptime SLA | 99.9% (Supabase Pro tier) |
| Security | Data encryption | At rest (AES-256) + in transit (TLS 1.3) |
| Security | OWASP Top 10 | Full compliance, quarterly pen tests |
| Compliance | Data residency | Configurable per workspace (Supabase regions) |
| Compliance | GDPR | Data export, right to deletion, consent management |

---

## 6. Milestones & Roadmap

| Phase | Duration | Deliverables | Priority |
|---|---|---|---|
| Phase 1: Foundation | 6 weeks | DB schema, Auth, RLS, basic CRUD API, Storage setup | P0 |
| Phase 2: Admin UI | 6 weeks | Content type builder, entry editor, media manager, RBAC UI | P0 |
| Phase 3: API & Realtime | 4 weeks | Public API with docs, realtime editing, webhooks | P0-P1 |
| Phase 4: Polish | 4 weeks | Search, bulk ops, scheduled publishing, analytics | P1 |
| Phase 5: Scale | Ongoing | Multi-tenancy optimization, caching layer, CDN, monitoring | P2 |

---

## 7. Success Metrics

| Metric | Target | Measurement |
|---|---|---|
| API Latency (p95) | < 200ms | Supabase dashboard + custom logging |
| Editor Satisfaction (NPS) | > 40 | In-app survey quarterly |
| Content Publish Cycle Time | < 5 min from draft to live | Analytics tracking |
| API Adoption | 3+ frontend consumers per workspace | API key usage stats |
| Uptime | 99.9% | External monitoring (Checkly/UptimeRobot) |
| Developer Onboarding | < 30 min to first API call | SDK quickstart tracking |

---

## 8. Open Questions & Risks

| Item | Type | Status |
|---|---|---|
| Supabase free tier limits for dev/staging | Risk | Evaluate Pro tier cost vs self-hosted |
| GraphQL support (pg_graphql) maturity | Question | Benchmark before committing |
| Multi-region replication strategy | Question | Depends on target market geography |
| Rich text storage format (HTML vs JSON) | Decision | TipTap JSON preferred, needs validation |
| Vendor lock-in mitigation | Risk | Standard PostgreSQL = portable, document escape path |
