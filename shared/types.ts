export type WidgetType = 'note' | 'incremental'

export interface Layout {
  x: number
  y: number
  width: number
  height: number
  z: number
}

export interface BaseWidget {
  id: string
  type: WidgetType
  title: string
  description: string
  image: string | null
  createdAt: string
  dueDate: string | null
  layout: Layout
  visible: boolean
}

export interface NoteWidget extends BaseWidget {
  type: 'note'
}

export interface TaskItem {
  id: string
  title: string
  description: string
  dueDate: string | null
  done: boolean
}

export interface IncrementalFields {
  description: boolean
  dueDate: boolean
}

export interface IncrementalWidget extends BaseWidget {
  type: 'incremental'
  fields: IncrementalFields
  items: TaskItem[]
}

export type Widget = NoteWidget | IncrementalWidget

export interface AppData {
  schemaVersion: 1
  auth: {
    username: string
    passwordHash: string
    jwtSecret: string
    createdAt: string
  }
  widgets: Widget[]
}
