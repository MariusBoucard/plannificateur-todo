import { z } from 'zod'
import type { IncrementalFields, Layout, WidgetType } from '../../shared/types.js'
import { ApiError } from './errors.js'

export const BOARD_W = 3000
export const BOARD_H = 2000
export const MIN_NOTE_W = 240
export const MIN_NOTE_H = 160
export const MIN_INC_W = 260
export const MIN_INC_H = 240
export const MAX_WIDGET = 2000

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const IMAGE_RE = /^[A-Za-z0-9-]+\.(jpg|jpeg|png|webp|gif)$/i

const dateSchema = z.string().regex(DATE_RE, 'Date attendue au format YYYY-MM-DD.')
const imageRefSchema = z.string().regex(IMAGE_RE, "Nom d'image invalide.")

export const layoutSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite(),
  height: z.number().finite(),
  z: z.number().int().min(0),
})

export const taskItemSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(120),
  description: z.string().max(2000),
  dueDate: dateSchema.nullable(),
  done: z.boolean(),
})

export const fieldsSchema = z.object({
  description: z.boolean(),
  dueDate: z.boolean(),
})

const baseWidgetShape = {
  id: z.string(),
  title: z.string().min(1).max(120),
  description: z.string().max(2000),
  image: imageRefSchema.nullable(),
  createdAt: z.string(),
  dueDate: dateSchema.nullable(),
  layout: layoutSchema,
  visible: z.boolean(),
}

export const noteWidgetSchema = z.object({
  ...baseWidgetShape,
  type: z.literal('note'),
})

export const incrementalWidgetSchema = z.object({
  ...baseWidgetShape,
  type: z.literal('incremental'),
  fields: fieldsSchema,
  items: z.array(taskItemSchema),
})

export const widgetSchema = z.discriminatedUnion('type', [noteWidgetSchema, incrementalWidgetSchema])

export const appDataSchema = z.object({
  schemaVersion: z.literal(1),
  auth: z.object({
    username: z.string().min(1),
    passwordHash: z.string().min(1),
    jwtSecret: z.string().min(1),
    createdAt: z.string(),
  }),
  widgets: z.array(widgetSchema),
})

const titleRequest = z
  .string()
  .trim()
  .min(1, 'Le titre est requis.')
  .max(120, 'Titre trop long (120 caractères max).')
const descriptionRequest = z
  .string()
  .max(2000, 'Description trop longue (2000 caractères max).')

export const credentialsSchema = z.object({
  username: z
    .string()
    .regex(
      /^[A-Za-z0-9._-]{3,40}$/,
      'Identifiant invalide (3 à 40 caractères : lettres, chiffres, . _ -).',
    ),
  password: z
    .string()
    .min(8, 'Mot de passe trop court (8 caractères minimum).')
    .max(200, 'Mot de passe trop long.'),
})

export const loginSchema = z.object({
  username: z.string().min(1, "L'identifiant est requis.").max(100),
  password: z.string().min(1, 'Le mot de passe est requis.').max(200),
})

export const createWidgetSchema = z.object({
  type: z.enum(['note', 'incremental']),
  title: titleRequest,
  description: descriptionRequest.optional(),
  image: imageRefSchema.nullable().optional(),
  dueDate: dateSchema.nullable().optional(),
  fields: fieldsSchema.partial().optional(),
  layout: z
    .object({
      x: z.number().finite().optional(),
      y: z.number().finite().optional(),
      width: z.number().finite().optional(),
      height: z.number().finite().optional(),
    })
    .optional(),
})

export const patchWidgetSchema = z.object({
  title: titleRequest.optional(),
  description: descriptionRequest.optional(),
  image: imageRefSchema.nullable().optional(),
  dueDate: dateSchema.nullable().optional(),
  visible: z.boolean().optional(),
  fields: fieldsSchema.optional(),
  layout: z
    .object({
      x: z.number().finite().optional(),
      y: z.number().finite().optional(),
      width: z.number().finite().optional(),
      height: z.number().finite().optional(),
      z: z.number().int().min(0).optional(),
    })
    .optional(),
})

export const createItemSchema = z.object({
  title: titleRequest,
  description: descriptionRequest.optional(),
  dueDate: dateSchema.nullable().optional(),
})

export const patchItemSchema = z.object({
  title: titleRequest.optional(),
  description: descriptionRequest.optional(),
  dueDate: dateSchema.nullable().optional(),
  done: z.boolean().optional(),
})

export const orderSchema = z.object({
  ids: z.array(z.string()).min(1),
})

export function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    const message = issue?.message ?? 'Requête invalide.'
    throw new ApiError(400, 'VALIDATION_ERROR', message)
  }
  return result.data
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function clampLayout(
  type: WidgetType,
  raw: { x: number; y: number; width: number; height: number },
  z: number,
): Layout {
  const minW = type === 'note' ? MIN_NOTE_W : MIN_INC_W
  const minH = type === 'note' ? MIN_NOTE_H : MIN_INC_H
  const width = Math.min(Math.round(clamp(raw.width, minW, MAX_WIDGET)), BOARD_W)
  const height = Math.min(Math.round(clamp(raw.height, minH, MAX_WIDGET)), BOARD_H)
  const x = Math.round(clamp(raw.x, 0, BOARD_W - width))
  const y = Math.round(clamp(raw.y, 0, BOARD_H - height))
  return { x, y, width, height, z }
}

export type { IncrementalFields }
