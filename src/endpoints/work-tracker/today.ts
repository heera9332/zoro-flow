import type { Endpoint } from 'payload'
import { getRelationId, hasAnyPermission, hasPermission, isActiveUser, resolvePermission } from '@/access/rbac'
import {
  WORK_TRACKER_TIMEZONE,
  errorJsonResponse,
  getWorkDate,
  serializeAttendanceSummary,
  serializeSession,
} from './utils'

export const todayEndpoint: Endpoint = {
  path: '/work-tracker/today',
  method: 'get',
  handler: async (req) => {
    if (!req.user?.id) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
    }

    if (!(await isActiveUser(req))) {
      return Response.json({ success: false, message: 'Forbidden' }, { status: 403 })
    }

    const canView = await hasAnyPermission(req, ['attendance.view', 'attendance.track'])
    if (!canView) {
      return Response.json({ success: false, message: 'Forbidden' }, { status: 403 })
    }

    try {
      const employeeId = req.user.id
      const now = new Date()
      const workDate = getWorkDate(now)

      const [attendanceRes, activeSessionRes, canTrack, viewScope] = await Promise.all([
        req.payload.find({
          collection: 'attendance',
          where: {
            and: [
              { employee: { equals: employeeId } },
              { workDate: { equals: workDate } },
            ],
          },
          depth: 0,
          limit: 1,
          pagination: false,
          overrideAccess: true,
        }),
        req.payload.find({
          collection: 'work-sessions',
          where: {
            and: [
              { employee: { equals: employeeId } },
              { status: { equals: 'active' } },
            ],
          },
          depth: 0,
          limit: 1,
          pagination: false,
          overrideAccess: true,
        }),
        hasPermission(req, 'attendance.track'),
        resolvePermission(req, 'attendance.view'),
      ])

      const attendanceDoc = attendanceRes.docs[0] ?? null
      const activeSessionDoc = activeSessionRes.docs[0] ?? null

      const sessionsRes = attendanceDoc
        ? await req.payload.find({
            collection: 'work-sessions',
            where: {
              attendance: { equals: attendanceDoc.id },
            },
            sort: 'signInAt',
            depth: 0,
            limit: 200,
            pagination: false,
            overrideAccess: true,
          })
        : { docs: [] }

      const sessions = [...sessionsRes.docs]
      if (
        activeSessionDoc &&
        !sessions.some((s) => String(s.id) === String(activeSessionDoc.id))
      ) {
        sessions.push(activeSessionDoc)
      }

      const activeAttendanceId = activeSessionDoc
        ? getRelationId(activeSessionDoc.attendance)
        : undefined
      const activeIsForToday =
        activeSessionDoc && attendanceDoc && String(activeAttendanceId) === String(attendanceDoc.id)

      const completedMinutes = attendanceDoc?.totalWorkingMinutes ?? 0
      const activeElapsedMs = activeSessionDoc
        ? Math.max(0, now.getTime() - new Date(activeSessionDoc.signInAt).getTime())
        : 0
      const activeElapsedMinutes = Math.floor(activeElapsedMs / 60000)

      return Response.json({
        success: true,
        data: {
          workDate,
          timezone: WORK_TRACKER_TIMEZONE,
          serverTime: now.toISOString(),
          isWorking: Boolean(activeSessionDoc),
          attendance: attendanceDoc ? serializeAttendanceSummary(attendanceDoc) : null,
          activeSession: activeSessionDoc ? serializeSession(activeSessionDoc) : null,
          sessions: sessions.map(serializeSession),
          completedWorkingMinutes: completedMinutes,
          activeSessionElapsedSeconds: Math.floor(activeElapsedMs / 1000),
          liveTotalWorkingMinutes:
            completedMinutes + (activeIsForToday || !attendanceDoc ? activeElapsedMinutes : 0),
          permissions: {
            canTrack,
            canViewTeam: viewScope === 'team' || viewScope === 'all',
            scope: viewScope ?? 'own',
          },
        },
      })
    } catch (error) {
      return errorJsonResponse(error, 'Failed to fetch today attendance.')
    }
  },
}
