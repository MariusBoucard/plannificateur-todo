import { defineStore } from 'pinia'
import type {
  IncrementalWidget,
  Layout,
  TaskItem,
  Widget,
} from '../../../shared/types'
import { API } from '../api/endpoints'
import type {
  CreateItemPayload,
  CreateWidgetPayload,
  UpdateItemPatch,
  UpdateWidgetPatch,
} from '../api/endpoints'
import { fire } from '../lib/ui'

function applyPatch(widget: Widget, patch: UpdateWidgetPatch): void {
  if (patch.title !== undefined) widget.title = patch.title
  if (patch.description !== undefined) widget.description = patch.description
  if (patch.image !== undefined) widget.image = patch.image
  if (patch.dueDate !== undefined) widget.dueDate = patch.dueDate
  if (patch.visible !== undefined) widget.visible = patch.visible
  if (patch.layout) widget.layout = { ...widget.layout, ...patch.layout }
  if (patch.fields && widget.type === 'incremental') {
    widget.fields = { ...patch.fields }
  }
}

export const useBoardStore = defineStore('board', {
  state: () => ({
    widgets: [] as Widget[],
    loaded: false,
    loadError: null as string | null,
  }),

  getters: {
    visible(state): Widget[] {
      return state.widgets
        .filter((w) => w.visible)
        .sort((a, b) => a.layout.z - b.layout.z)
    },
    hidden(state): Widget[] {
      return state.widgets.filter((w) => !w.visible)
    },
    maxZ(state): number {
      return state.widgets.reduce((max, w) => Math.max(max, w.layout.z), 0)
    },
  },

  actions: {
    find(id: string): Widget | undefined {
      return this.widgets.find((w) => w.id === id)
    },

    findIncremental(id: string): IncrementalWidget | undefined {
      const widget = this.widgets.find((w) => w.id === id)
      return widget && widget.type === 'incremental' ? widget : undefined
    },

    async load(): Promise<void> {
      this.loadError = null
      try {
        const result = await API.getBoard()
        this.widgets = result.widgets
        this.loaded = true
      } catch (err) {
        this.loadError = err instanceof Error ? err.message : 'Chargement impossible.'
        throw err
      }
    },

    async createWidget(payload: CreateWidgetPayload): Promise<Widget> {
      const widget = await API.createWidget(payload)
      this.widgets.push(widget)
      return widget
    },

    async updateWidget(id: string, patch: UpdateWidgetPatch): Promise<void> {
      const widget = this.find(id)
      if (!widget) return
      const snapshot = JSON.parse(JSON.stringify(widget)) as Widget
      applyPatch(widget, patch)
      try {
        const updated = await API.updateWidget(id, patch)
        const index = this.widgets.findIndex((w) => w.id === id)
        if (index !== -1) this.widgets[index] = updated
      } catch (err) {
        const index = this.widgets.findIndex((w) => w.id === id)
        if (index !== -1) this.widgets[index] = snapshot
        throw err
      }
    },

    updateLayout(id: string, layout: Layout): Promise<void> {
      return this.updateWidget(id, {
        layout: {
          x: layout.x,
          y: layout.y,
          width: layout.width,
          height: layout.height,
          z: layout.z,
        },
      })
    },

    bringToFront(id: string): void {
      const widget = this.find(id)
      if (!widget) return
      const maxZ = this.maxZ
      if (widget.layout.z >= maxZ) return
      fire(this.updateWidget(id, { layout: { z: maxZ + 1 } }))
    },

    async deleteWidget(id: string): Promise<void> {
      const index = this.widgets.findIndex((w) => w.id === id)
      if (index === -1) return
      const snapshot = this.widgets[index] as Widget
      this.widgets.splice(index, 1)
      try {
        await API.deleteWidget(id)
      } catch (err) {
        this.widgets.push(snapshot)
        this.widgets.sort((a, b) => a.layout.z - b.layout.z)
        throw err
      }
    },

    async addItem(widgetId: string, payload: CreateItemPayload): Promise<TaskItem> {
      const item = await API.addItem(widgetId, payload)
      const widget = this.findIncremental(widgetId)
      if (widget) widget.items.push(item)
      return item
    },

    async updateItem(widgetId: string, itemId: string, patch: UpdateItemPatch): Promise<void> {
      const widget = this.findIncremental(widgetId)
      const item = widget?.items.find((i) => i.id === itemId)
      if (!item) return
      const snapshot = { ...item }
      Object.assign(item, patch)
      try {
        const updated = await API.updateItem(widgetId, itemId, patch)
        Object.assign(item, updated)
      } catch (err) {
        Object.assign(item, snapshot)
        throw err
      }
    },

    async deleteItem(widgetId: string, itemId: string): Promise<void> {
      const widget = this.findIncremental(widgetId)
      if (!widget) return
      const index = widget.items.findIndex((i) => i.id === itemId)
      if (index === -1) return
      const [snapshot] = widget.items.splice(index, 1)
      try {
        await API.deleteItem(widgetId, itemId)
      } catch (err) {
        if (snapshot) widget.items.splice(Math.min(index, widget.items.length), 0, snapshot)
        throw err
      }
    },

    async reorderItems(widgetId: string, ids: string[]): Promise<void> {
      const widget = this.findIncremental(widgetId)
      if (!widget) return
      const snapshot = [...widget.items]
      const byId = new Map(widget.items.map((item) => [item.id, item]))
      widget.items = ids
        .map((id) => byId.get(id))
        .filter((item): item is TaskItem => item !== undefined)
      try {
        const result = await API.reorderItems(widgetId, ids)
        widget.items = result.items
      } catch (err) {
        widget.items = snapshot
        throw err
      }
    },

    reset(): void {
      this.widgets = []
      this.loaded = false
      this.loadError = null
    },
  },
})
