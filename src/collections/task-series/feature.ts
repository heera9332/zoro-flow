import type { CollectionConfig, PayloadRequest } from 'payload'
import { hasPermission, resolvePermission } from '@/access/rbac'
import {
  createTaskSeriesFromTask,
  generateNextOccurrenceForSeries,
  runScheduledTaskSeriesGeneration,
  TaskSeriesError,
} from '@/services/taskSeriesService'

async function readJsonBody(req: PayloadRequest): Promise<Record<string, unknown> | null> {
  try {
    const rawReq = req as PayloadRequest & { data?: unknown; body?: unknown }
    if (typeof req.json === 'function') {
      return (await req.json()) as Record<string, unknown>
    }
    if (rawReq.data && typeof rawReq.data === 'object') {
      return rawReq.data as Record<string, unknown>
    }
    if (
      rawReq.body &&
      typeof rawReq.body === 'object' &&
      !(rawReq.body instanceof ReadableStream)
    ) {
      return rawReq.body as Record<string, unknown>
    }
    return null
  } catch {
    return null
  }
}

export const taskSeriesEndpoints: NonNullable<CollectionConfig['endpoints']> = [
  {
    path: '/from-task',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const body = await readJsonBody(req)
      if (!body || body.sourceTaskId === undefined || body.sourceTaskId === null) {
        return Response.json({ error: 'sourceTaskId is required' }, { status: 400 })
      }

      const repeatType =
        body.repeatType === 'after-completion' ? 'after-completion' : 'scheduled'

      try {
        const result = await createTaskSeriesFromTask({
          payload: req.payload,
          req,
          input: {
            sourceTaskId: body.sourceTaskId as string | number,
            title: typeof body.title === 'string' ? body.title : undefined,
            repeatType,
            recurrenceRule:
              typeof body.recurrenceRule === 'string' ? body.recurrenceRule : undefined,
            timezone: typeof body.timezone === 'string' ? body.timezone : undefined,
            startDate: typeof body.startDate === 'string' ? body.startDate : undefined,
            endType:
              body.endType === 'date' || body.endType === 'count' ? body.endType : 'never',
            endDate: typeof body.endDate === 'string' ? body.endDate : undefined,
            occurrenceLimit:
              body.occurrenceLimit !== undefined ? Number(body.occurrenceLimit) : undefined,
            startDateShiftDays:
              body.startDateShiftDays !== undefined ? Number(body.startDateShiftDays) : undefined,
            dueDateShiftDays:
              body.dueDateShiftDays !== undefined ? Number(body.dueDateShiftDays) : undefined,
          },
        })

        return Response.json(
          {
            success: true,
            series: result.series,
            sourceTask: result.sourceTask,
          },
          { status: 201 },
        )
      } catch (err) {
        if (err instanceof TaskSeriesError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
  {
    path: '/:id/generate',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const seriesId = req.routeParams?.id
      if (!seriesId) {
        return Response.json({ error: 'Series ID is required' }, { status: 400 })
      }

      const canUpdate = await hasPermission(req, 'tasks.update')
      if (!canUpdate) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      // Enforce row-level scope on the target TaskSeries
      const accessible = await req.payload
        .find({
          collection: 'task-series',
          where: { id: { equals: seriesId } },
          depth: 0,
          limit: 1,
          overrideAccess: false,
          user: req.user,
          req,
        })
        .catch(() => ({ totalDocs: 0 }))

      if (accessible.totalDocs === 0) {
        return Response.json({ error: 'TaskSeries not found or forbidden' }, { status: 404 })
      }

      try {
        const result = await generateNextOccurrenceForSeries({
          payload: req.payload,
          req,
          seriesId: seriesId as string | number,
        })

        return Response.json({
          success: true,
          ...result,
        })
      } catch (err) {
        if (err instanceof TaskSeriesError) {
          return Response.json({ error: err.message, code: err.code }, { status: err.status })
        }
        throw err
      }
    },
  },
  {
    path: '/run-scheduled',
    method: 'post',
    handler: async (req) => {
      if (!req.user?.id) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const tasksScope = await resolvePermission(req, 'tasks.update')
      const canUpdateSettings = await hasPermission(req, 'settings.update')
      if (tasksScope !== 'all' && !canUpdateSettings) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      const body = await readJsonBody(req)
      const asOfDate =
        body && typeof body.asOfDate === 'string' ? new Date(body.asOfDate) : new Date()

      if (Number.isNaN(asOfDate.getTime())) {
        return Response.json({ error: 'Invalid asOfDate' }, { status: 400 })
      }

      const summary = await runScheduledTaskSeriesGeneration({
        payload: req.payload,
        req,
        asOfDate,
      })

      return Response.json({
        success: true,
        ...summary,
      })
    },
  },
]
