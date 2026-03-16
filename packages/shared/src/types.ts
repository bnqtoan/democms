export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  EDITOR = 'editor',
  VIEWER = 'viewer'
}

export enum EntryStatus {
  DRAFT = 'draft',
  IN_REVIEW = 'in_review',
  PUBLISHED = 'published',
  ARCHIVED = 'archived'
}

export enum FieldType {
  TEXT = 'text',
  RICHTEXT = 'richtext',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  DATE = 'date',
  MEDIA = 'media',
  REFERENCE = 'reference',
  JSON = 'json',
  SELECT = 'select',
  MULTI_SELECT = 'multi-select'
}

export enum WebhookEvent {
  ENTRY_CREATED = 'entry.created',
  ENTRY_UPDATED = 'entry.updated',
  ENTRY_PUBLISHED = 'entry.published',
  ENTRY_DELETED = 'entry.deleted',
  ASSET_UPLOADED = 'asset.uploaded',
  ASSET_DELETED = 'asset.deleted'
}

export interface Profile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description?: string;
  settings: Record<string, any>;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface UserWorkspace {
  id: string;
  user_id: string;
  workspace_id: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
  profile?: Profile;
  workspace?: Workspace;
}

export interface ContentTypeField {
  id: string;
  name: string;
  type: FieldType;
  required: boolean;
  localized: boolean;
  disabled: boolean;
  omitted: boolean;
  validations: Record<string, any>;
  settings: Record<string, any>;
}

export interface ContentType {
  id: string;
  workspace_id: string;
  name: string;
  api_id: string;
  description?: string;
  display_field?: string;
  fields: ContentTypeField[];
  settings: Record<string, any>;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface Entry {
  id: string;
  workspace_id: string;
  content_type_id: string;
  data: Record<string, any>;
  status: EntryStatus;
  published_at?: string;
  scheduled_at?: string;
  locale?: string;
  version: number;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  content_type?: ContentType;
}

export interface EntryVersion {
  id: string;
  entry_id: string;
  version: number;
  data: Record<string, any>;
  status: EntryStatus;
  created_at: string;
  created_by: string;
  entry?: Entry;
}

export interface Asset {
  id: string;
  workspace_id: string;
  filename: string;
  content_type: string;
  size: number;
  width?: number;
  height?: number;
  alt_text?: string;
  description?: string;
  url: string;
  public_url?: string;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface Webhook {
  id: string;
  workspace_id: string;
  name: string;
  url: string;
  events: WebhookEvent[];
  active: boolean;
  secret?: string;
  filters: Record<string, any>;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event: WebhookEvent;
  payload: Record<string, any>;
  response_status?: number;
  response_body?: string;
  error_message?: string;
  delivered_at?: string;
  attempts: number;
  created_at: string;
  webhook?: Webhook;
}

export interface ApiKey {
  id: string;
  workspace_id: string;
  name: string;
  key: string;
  permissions: string[];
  last_used_at?: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    has_next: boolean;
    has_prev: boolean;
  };
}

export interface CursorPaginatedResponse<T> {
  data: T[];
  meta: {
    has_next: boolean;
    has_prev: boolean;
    next_cursor?: string;
    prev_cursor?: string;
  };
}

export interface CursorPaginationParams {
  limit?: number;
  cursor?: string;
  direction?: 'forward' | 'backward';
}

export interface PaginationParams {
  page?: number;
  per_page?: number;
}

export interface FilterParams {
  select?: string[];
  where?: Record<string, any>;
  order?: Record<string, 'asc' | 'desc'>;
  include?: string[];
}

export interface ApiResponse<T = any> {
  data: T;
  success: boolean;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
}