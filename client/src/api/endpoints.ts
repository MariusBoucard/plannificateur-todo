import type {
  IncrementalFields,
  TaskItem,
  Widget,
  WidgetType,
} from '../../../shared/types'
import { http } from './client'

export interface LayoutPatch {
  x?: number
  y?: number
  width?: number
  height?: number
  z?: number
}

export interface CreateWidgetPayload {
  type: WidgetType
  title: string
  description?: string
  image?: string | null
  dueDate?: string | null
  fields?: Partial<IncrementalFields>
  layout?: { x?: number; y?: number; width?: number; height?: number }
}

export interface UpdateWidgetPatch {
  title?: string
  description?: string
  image?: string | null
  dueDate?: string | null
  visible?: boolean
  fields?: IncrementalFields
  layout?: LayoutPatch
}

export interface CreateItemPayload {
  title: string
  description?: string
  dueDate?: string | null
}

export interface UpdateItemPatch {
  title?: string
  description?: string
  dueDate?: string | null
  done?: boolean
}

export const API = {
  authStatus: () => http<{ registered: boolean }>('/api/auth/status'),

  register: (username: string, password: string) =>
    http<{ username: string }>('/api/auth/register', {
      method: 'POST',
      body: { username, password },
    }),

  login: (username: string, password: string) =>
    http<{ username: string }>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
      silent401: true,
    }),

  me: () => http<{ username: string }>('/api/auth/me', { silent401: true }),

  logout: () => http<void>('/api/auth/logout', { method: 'POST' }),

  getBoard: () => http<{ widgets: Widget[] }>('/api/board'),

  createWidget: (payload: CreateWidgetPayload) =>
    http<Widget>('/api/widgets', { method: 'POST', body: payload }),

  updateWidget: (id: string, patch: UpdateWidgetPatch) =>
    http<Widget>(`/api/widgets/${id}`, { method: 'PATCH', body: patch }),

  deleteWidget: (id: string) =>
    http<void>(`/api/widgets/${id}`, { method: 'DELETE' }),

  addItem: (widgetId: string, payload: CreateItemPayload) =>
    http<TaskItem>(`/api/widgets/${widgetId}/items`, { method: 'POST', body: payload }),

  updateItem: (widgetId: string, itemId: string, patch: UpdateItemPatch) =>
    http<TaskItem>(`/api/widgets/${widgetId}/items/${itemId}`, {
      method: 'PATCH',
      body: patch,
    }),

  deleteItem: (widgetId: string, itemId: string) =>
    http<void>(`/api/widgets/${widgetId}/items/${itemId}`, { method: 'DELETE' }),

  reorderItems: (widgetId: string, ids: string[]) =>
    http<{ items: TaskItem[] }>(`/api/widgets/${widgetId}/items/order`, {
      method: 'PUT',
      body: { ids },
    }),

  uploadImage: (file: File) => {
    const formData = new FormData()
    formData.append('image', file)
    return http<{ filename: string; url: string }>('/api/uploads', {
      method: 'POST',
      formData,
    })
  },
}
