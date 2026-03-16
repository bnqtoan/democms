import { z } from 'zod';
import { UserRole, EntryStatus, FieldType, WebhookEvent } from './types';

// Base schemas
export const uuidSchema = z.string().uuid();
export const slugSchema = z.string().min(1).max(100).regex(/^[a-z0-9-]+$/);
export const emailSchema = z.string().email();
export const urlSchema = z.string().url();
export const dateStringSchema = z.string().datetime();

// Profile schemas
export const profileSchema = z.object({
  id: uuidSchema,
  email: emailSchema,
  full_name: z.string().optional(),
  avatar_url: urlSchema.optional(),
  created_at: dateStringSchema,
  updated_at: dateStringSchema
});

// Workspace schemas
export const workspaceSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(255),
  slug: slugSchema,
  description: z.string().max(1000).optional(),
  settings: z.record(z.any()),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  created_by: uuidSchema
});

export const workspaceCreateSchema = workspaceSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  created_by: true
});

export const workspaceUpdateSchema = workspaceCreateSchema.partial();

// User workspace schemas
export const userWorkspaceSchema = z.object({
  id: uuidSchema,
  user_id: uuidSchema,
  workspace_id: uuidSchema,
  role: z.nativeEnum(UserRole),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  profile: profileSchema.optional(),
  workspace: workspaceSchema.optional()
});

// Content type field schemas
export const contentTypeFieldValidationsSchema = z.record(z.any());

export const contentTypeFieldSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(255),
  type: z.nativeEnum(FieldType),
  required: z.boolean(),
  localized: z.boolean(),
  disabled: z.boolean(),
  omitted: z.boolean(),
  validations: contentTypeFieldValidationsSchema,
  settings: z.record(z.any())
});

export const contentTypeFieldCreateSchema = contentTypeFieldSchema.omit({
  id: true
});

// Content type schemas
export const contentTypeSchema = z.object({
  id: uuidSchema,
  workspace_id: uuidSchema,
  name: z.string().min(1).max(255),
  api_id: slugSchema,
  description: z.string().max(1000).optional(),
  display_field: z.string().optional(),
  fields: z.array(contentTypeFieldSchema),
  settings: z.record(z.any()),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  created_by: uuidSchema
});

export const contentTypeCreateSchema = contentTypeSchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  created_by: true
}).extend({
  fields: z.array(contentTypeFieldCreateSchema)
});

export const contentTypeUpdateSchema = contentTypeCreateSchema.partial();

// Entry data validation
export const createEntryDataValidator = (contentType: any) => {
  const fieldValidators: Record<string, z.ZodType> = {};

  for (const field of contentType.fields) {
    let validator: z.ZodType;

    switch (field.type) {
      case FieldType.TEXT:
        validator = z.string();
        if (field.validations?.maxLength) {
          validator = validator.max(field.validations.maxLength);
        }
        if (field.validations?.minLength) {
          validator = validator.min(field.validations.minLength);
        }
        if (field.validations?.pattern) {
          validator = validator.regex(new RegExp(field.validations.pattern));
        }
        break;

      case FieldType.RICHTEXT:
        validator = z.object({
          type: z.literal('doc'),
          content: z.array(z.any())
        });
        break;

      case FieldType.NUMBER:
        validator = z.number();
        if (field.validations?.min !== undefined) {
          validator = validator.min(field.validations.min);
        }
        if (field.validations?.max !== undefined) {
          validator = validator.max(field.validations.max);
        }
        break;

      case FieldType.BOOLEAN:
        validator = z.boolean();
        break;

      case FieldType.DATE:
        validator = z.string().datetime();
        break;

      case FieldType.MEDIA:
        validator = z.object({
          id: uuidSchema,
          url: urlSchema,
          filename: z.string(),
          content_type: z.string(),
          size: z.number()
        });
        break;

      case FieldType.REFERENCE:
        validator = field.validations?.multiple
          ? z.array(uuidSchema)
          : uuidSchema;
        break;

      case FieldType.JSON:
        validator = z.record(z.any());
        break;

      case FieldType.SELECT:
        const selectOptions = field.validations?.options || [];
        validator = z.enum(selectOptions.length > 0 ? selectOptions : ['']);
        break;

      case FieldType.MULTI_SELECT:
        const multiSelectOptions = field.validations?.options || [];
        validator = z.array(z.enum(multiSelectOptions.length > 0 ? multiSelectOptions : ['']));
        break;

      default:
        validator = z.any();
    }

    if (!field.required) {
      validator = validator.optional();
    }

    fieldValidators[field.name] = validator;
  }

  return z.object(fieldValidators);
};

// Entry schemas
export const entrySchema = z.object({
  id: uuidSchema,
  workspace_id: uuidSchema,
  content_type_id: uuidSchema,
  data: z.record(z.any()),
  status: z.nativeEnum(EntryStatus),
  published_at: dateStringSchema.optional(),
  scheduled_at: dateStringSchema.optional(),
  locale: z.string().optional(),
  version: z.number().int().positive(),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  created_by: uuidSchema,
  updated_by: uuidSchema,
  content_type: contentTypeSchema.optional()
});

export const entryCreateSchema = z.object({
  content_type_id: uuidSchema,
  data: z.record(z.any()),
  status: z.nativeEnum(EntryStatus).default(EntryStatus.DRAFT),
  scheduled_at: dateStringSchema.optional(),
  locale: z.string().optional()
});

export const entryUpdateSchema = entryCreateSchema.partial();

// Entry version schemas
export const entryVersionSchema = z.object({
  id: uuidSchema,
  entry_id: uuidSchema,
  version: z.number().int().positive(),
  data: z.record(z.any()),
  status: z.nativeEnum(EntryStatus),
  created_at: dateStringSchema,
  created_by: uuidSchema,
  entry: entrySchema.optional()
});

// Asset schemas
export const assetSchema = z.object({
  id: uuidSchema,
  workspace_id: uuidSchema,
  filename: z.string().min(1).max(255),
  content_type: z.string(),
  size: z.number().positive(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  alt_text: z.string().max(255).optional(),
  description: z.string().max(1000).optional(),
  url: urlSchema,
  public_url: urlSchema.optional(),
  metadata: z.record(z.any()),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  created_by: uuidSchema
});

export const assetCreateSchema = assetSchema.omit({
  id: true,
  workspace_id: true,
  url: true,
  created_at: true,
  updated_at: true,
  created_by: true
});

export const assetUpdateSchema = assetCreateSchema.partial();

// Webhook schemas
export const webhookSchema = z.object({
  id: uuidSchema,
  workspace_id: uuidSchema,
  name: z.string().min(1).max(255),
  url: urlSchema,
  events: z.array(z.nativeEnum(WebhookEvent)),
  active: z.boolean(),
  secret: z.string().optional(),
  filters: z.record(z.any()),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  created_by: uuidSchema
});

export const webhookCreateSchema = webhookSchema.omit({
  id: true,
  workspace_id: true,
  created_at: true,
  updated_at: true,
  created_by: true
});

export const webhookUpdateSchema = webhookCreateSchema.partial();

// Webhook delivery schemas
export const webhookDeliverySchema = z.object({
  id: uuidSchema,
  webhook_id: uuidSchema,
  event: z.nativeEnum(WebhookEvent),
  payload: z.record(z.any()),
  response_status: z.number().optional(),
  response_body: z.string().optional(),
  error_message: z.string().optional(),
  delivered_at: dateStringSchema.optional(),
  attempts: z.number().int().min(0),
  created_at: dateStringSchema,
  webhook: webhookSchema.optional()
});

// API Key schemas
export const apiKeySchema = z.object({
  id: uuidSchema,
  workspace_id: uuidSchema,
  name: z.string().min(1).max(255),
  key: z.string(),
  permissions: z.array(z.string()),
  last_used_at: dateStringSchema.optional(),
  expires_at: dateStringSchema.optional(),
  created_at: dateStringSchema,
  updated_at: dateStringSchema,
  created_by: uuidSchema
});

export const apiKeyCreateSchema = z.object({
  name: z.string().min(1).max(255),
  permissions: z.array(z.string()),
  expires_at: dateStringSchema.optional()
});

export const apiKeyUpdateSchema = apiKeyCreateSchema.partial();

// Pagination schemas
export const cursorPaginationSchema = z.object({
  limit: z.number().int().positive().max(100).default(20),
  cursor: z.string().optional(),
  direction: z.enum(['forward', 'backward']).default('forward')
});

export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  per_page: z.number().int().positive().max(100).default(20)
});

// Filter schemas
export const filterSchema = z.object({
  select: z.array(z.string()).optional(),
  where: z.record(z.any()).optional(),
  order: z.record(z.enum(['asc', 'desc'])).optional(),
  include: z.array(z.string()).optional()
});

// API Response schemas
export const apiResponseSchema = z.object({
  data: z.any(),
  success: z.boolean(),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.any()).optional()
  }).optional()
});

export const paginatedResponseSchema = z.object({
  data: z.array(z.any()),
  meta: z.object({
    total: z.number().int().min(0),
    page: z.number().int().positive(),
    per_page: z.number().int().positive(),
    has_next: z.boolean(),
    has_prev: z.boolean()
  })
});

export const cursorPaginatedResponseSchema = z.object({
  data: z.array(z.any()),
  meta: z.object({
    has_next: z.boolean(),
    has_prev: z.boolean(),
    next_cursor: z.string().optional(),
    prev_cursor: z.string().optional()
  })
});