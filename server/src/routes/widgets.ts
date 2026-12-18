import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import type { AppData, IncrementalWidget, TaskItem, Widget } from '../../../shared/types.js'
import { getData, transact } from '../db.js'
import { ApiError, h } from '../errors.js'
import {
  clampLayout,
  createItemSchema,
  createWidgetSchema,
  orderSchema,
  parse,
  patchItemSchema,
  patchWidgetSchema,
} from '../schemas.js'
import { requireAuth } from '../auth/middleware.js'
import { assertUploadExists, removeUploadIfOrphan } from './uploads.js'

const router = Router()

function readData(): AppData {
  const data = getData()
  if (!data) throw new ApiError(500, 'NO_DATA', 'Aucune donnée initialisée.')
  return data
}

function findWidgetIn(data: AppData, id: string): Widget {
  const widget = data.widgets.find((w) => w.id === id)
  if (!widget) throw new ApiError(404, 'NOT_FOUND', 'Widget introuvable.')
  return widget
}

function findIncrementalIn(data: AppData, id: string): IncrementalWidget {
  const widget = findWidgetIn(data, id)
  if (widget.type !== 'incremental') {
    throw new ApiError(400, 'VALIDATION_ERROR', "Ce widget n'accepte pas d'éléments.")
  }
  return widget
}

router.get(
  '/board',
  requireAuth,
  h((_req, res) => {
    const widgets = [...readData().widgets].sort((a, b) => a.layout.z - b.layout.z)
    res.json({ widgets })
  }),
)

router.post(
  '/widgets',
  requireAuth,
  h(async (req, res) => {
    const body = parse(createWidgetSchema, req.body)
    const type = body.type
    const image = body.image ?? null
    if (image) assertUploadExists(image)

    const widget = await transact((data) => {
      const maxZ = data.widgets.reduce((max, w) => Math.max(max, w.layout.z), 0)
      const defaults = type === 'note' ? { width: 300, height: 260 } : { width: 360, height: 420 }
      const layout = clampLayout(
        type,
        {
          x: body.layout?.x ?? 200,
          y: body.layout?.y ?? 160,
          width: body.layout?.width ?? defaults.width,
          height: body.layout?.height ?? defaults.height,
        },
        maxZ + 1,
      )

      const common = {
        id: randomUUID(),
        title: body.title,
        description: body.description ?? '',
        image,
        createdAt: new Date().toISOString(),
        dueDate: body.dueDate ?? null,
        layout,
        visible: true,
      }

      const created: Widget =
        type === 'note'
          ? { ...common, type: 'note' }
          : {
              ...common,
              type: 'incremental',
              fields: {
                description: body.fields?.description ?? true,
                dueDate: body.fields?.dueDate ?? true,
              },
              items: [],
            }

      data.widgets.push(created)
      return created
    })

    res.status(201).json(widget)
  }),
)

router.get(
  '/widgets/:id',
  requireAuth,
  h((req, res) => {
    res.json(findWidgetIn(readData(), req.params.id))
  }),
)

router.patch(
  '/widgets/:id',
  requireAuth,
  h(async (req, res) => {
    const body = parse(patchWidgetSchema, req.body)

    const { widget, previousImage } = await transact((data) => {
      const target = findWidgetIn(data, req.params.id)

      if (body.fields !== undefined && target.type !== 'incremental') {
        throw new ApiError(400, 'VALIDATION_ERROR', "Le widget n'accepte pas de champs d'éléments.")
      }
      if (body.image !== undefined && body.image !== null) {
        assertUploadExists(body.image)
      }

      const before = target.image

      if (body.title !== undefined) target.title = body.title
      if (body.description !== undefined) target.description = body.description
      if (body.dueDate !== undefined) target.dueDate = body.dueDate
      if (body.visible !== undefined) target.visible = body.visible
      if (body.fields !== undefined && target.type === 'incremental') {
        target.fields = body.fields
      }
      if (body.image !== undefined) target.image = body.image
      if (body.layout !== undefined) {
        target.layout = clampLayout(
          target.type,
          {
            x: body.layout.x ?? target.layout.x,
            y: body.layout.y ?? target.layout.y,
            width: body.layout.width ?? target.layout.width,
            height: body.layout.height ?? target.layout.height,
          },
          body.layout.z ?? target.layout.z,
        )
      }

      return { widget: target, previousImage: before }
    })

    if (previousImage && previousImage !== widget.image) {
      await removeUploadIfOrphan(previousImage)
    }
    res.json(widget)
  }),
)

router.delete(
  '/widgets/:id',
  requireAuth,
  h(async (req, res) => {
    const removed = await transact((data) => {
      const index = data.widgets.findIndex((w) => w.id === req.params.id)
      if (index === -1) throw new ApiError(404, 'NOT_FOUND', 'Widget introuvable.')
      const [widget] = data.widgets.splice(index, 1)
      return widget as Widget
    })
    if (removed.image) await removeUploadIfOrphan(removed.image)
    res.status(204).end()
  }),
)

router.post(
  '/widgets/:id/items',
  requireAuth,
  h(async (req, res) => {
    const body = parse(createItemSchema, req.body)
    const item = await transact((data) => {
      const widget = findIncrementalIn(data, req.params.id)
      const created: TaskItem = {
        id: randomUUID(),
        title: body.title,
        description: body.description ?? '',
        dueDate: body.dueDate ?? null,
        done: false,
      }
      widget.items.push(created)
      return created
    })
    res.status(201).json(item)
  }),
)

router.put(
  '/widgets/:id/items/order',
  requireAuth,
  h(async (req, res) => {
    const { ids } = parse(orderSchema, req.body)
    const items = await transact((data) => {
      const widget = findIncrementalIn(data, req.params.id)
      const known = new Set(widget.items.map((item) => item.id))
      if (
        ids.length !== widget.items.length ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !known.has(id))
      ) {
        throw new ApiError(400, 'VALIDATION_ERROR', "Liste d'éléments incohérente.")
      }
      const byId = new Map(widget.items.map((item) => [item.id, item]))
      widget.items = ids.map((id) => byId.get(id) as TaskItem)
      return widget.items
    })
    res.json({ items })
  }),
)

router.patch(
  '/widgets/:id/items/:itemId',
  requireAuth,
  h(async (req, res) => {
    const body = parse(patchItemSchema, req.body)
    const updated = await transact((data) => {
      const widget = findIncrementalIn(data, req.params.id)
      const item = widget.items.find((i) => i.id === req.params.itemId)
      if (!item) throw new ApiError(404, 'NOT_FOUND', 'Élément introuvable.')
      if (body.title !== undefined) item.title = body.title
      if (body.description !== undefined) item.description = body.description
      if (body.dueDate !== undefined) item.dueDate = body.dueDate
      if (body.done !== undefined) item.done = body.done
      return item
    })
    res.json(updated)
  }),
)

router.delete(
  '/widgets/:id/items/:itemId',
  requireAuth,
  h(async (req, res) => {
    await transact((data) => {
      const widget = findIncrementalIn(data, req.params.id)
      const index = widget.items.findIndex((i) => i.id === req.params.itemId)
      if (index === -1) throw new ApiError(404, 'NOT_FOUND', 'Élément introuvable.')
      widget.items.splice(index, 1)
    })
    res.status(204).end()
  }),
)

export default router
