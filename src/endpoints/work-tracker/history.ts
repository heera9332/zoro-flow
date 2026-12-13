import type { Endpoint, Where } from 'payload'
import { getRelationId, isActiveUser, resolvePermission } from '@/access/rbac'
import { getTeamMemberEmployeeIds } from '@/access/workTracker'
import type { WorkSession } from '@/payload-types'
import {
  WorkTrackerHttpError,
  errorJsonResponse,
  parseBoundedInt,
  serializeAttendanceSummary,
  serializeSession,
  validateWorkDateParam,
} from './utils'

export const historyEndpoint: Endpoint = {
  path: '/work-tracker/history',
  method: 'get',
  handler: async (req) => {
    if (!req.user?.id) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
    }

    if (!(await isActiveUser(req))) {
      return Response.json({ success: false, message: 'Forbidden' }, { status: 403 })
    }

    const permissionScope = await resolvePermission(req, 'attendance.view')
    if (!permissionScope) {
      return Response.json({ success: false, message: 'Forbidden' }, { status: 403 })
    }

    try {
      const url = new URL(req.url || 'http://localhost/api/work-tracker/history')
      const requestedScope = url.searchParams.get('scope') === 'team' ? 'team' : 'own'
      const requestedEmployeeId = url.searchParams.get('employeeId')?.trim() || undefined
      const workDate = validateWorkDateParam(url.searchParams.get('workDate'), 'workDate')
      const from = validateWorkDateParam(url.searchParams.get('from'), 'from')
      const to = validateWorkDateParam(url.searchParams.get('to'), 'to')
      const page = parseBoundedInt(url.searchParams.get('page'), 1, 1, 10000)
      const limit = parseBoundedInt(url.searchParams.get('limit'), 15, 1, 100)

      if (from && to && from > to) {
        throw new WorkTrackerHttpError('`from` date cannot be after `to` date.', 400)
      }

      const canViewTeam = permissionScope === 'team' || permissionScope === 'all'

      if (requestedScope === 'team' && !canViewTeam) {
        throw new WorkTrackerHttpError('You do not have permission to view team attendance.', 403)
      }

      const conditions: Where[] = []

      if (requestedScope === 'own') {
        if (requestedEmployeeId && requestedEmployeeId !== String(req.user.id)) {
          throw new WorkTrackerHttpError(
            'You are not authorized to view another employee attendance.',
            403,
          )
        }
        conditions.push({ employee: { equals: req.user.id } })
      } else if (permissionScope === 'team') {
        const teamMemberIds = await getTeamMemberEmployeeIds(req)
        if (requestedEmployeeId) {
          const allowed = teamMemberIds.some((id) => String(id) === requestedEmployeeId)
          if (!allowed) {
            throw new WorkTrackerHttpError(
              'Requested employee is outside your team scope.',
              403,
            )
          }
          const matchedId = teamMemberIds.find((id) => String(id) === requestedEmployeeId)!
          conditions.push({ employee: { equals: matchedId } })
        } else {
          conditions.push({ employee: { in: teamMemberIds } })
        }
      } else if (requestedEmployeeId) {
        const numericId = Number(requestedEmployeeId)
        conditions.push({
          employee: {
            equals: Number.isNaN(numericId) ? requestedEmployeeId : numericId,
          },
        })
      }

      if (workDate) {
        conditions.push({ workDate: { equals: workDate } })
      } else {
        if (from) {
          conditions.push({ workDate: { greater_than_equal: from } })
        }
        if (to) {
          conditions.push({ workDate: { less_than_equal: to } })
        }
      }

      const where: Where | undefined =
        conditions.length === 0
          ? undefined
          : conditions.length === 1
            ? conditions[0]
            : { and: conditions }

      const attendancePage = await req.payload.find({
        collection: 'attendance',
        where,
        sort: '-workDate',
        page,
        limit,
        depth: 0,
        overrideAccess: true,
      })

      const attendanceIds = attendancePage.docs.map((doc) => doc.id)
      const employeeIds = Array.from(
        new Set(
          attendancePage.docs
            .map((doc) => getRelationId(doc.employee))
            .filter((id): id is string | number => id !== undefined && id !== null),
        ),
      )

      const [employeesRes, sessionsRes] = await Promise.all([
        employeeIds.length > 0
          ? req.payload.find({
              collection: 'users',
              where: { id: { in: employeeIds } },
              depth: 0,
              limit: employeeIds.length,
              pagination: false,
              select: {
                displayName: true,
                email: true,
                status: true,
              },
              overrideAccess: true,
            })
          : Promise.resolve({ docs: [] }),
        attendanceIds.length > 0
          ? req.payload.find({
              collection: 'work-sessions',
              where: { attendance: { in: attendanceIds } },
              sort: 'signInAt',
              depth: 0,
              limit: 1000,
              pagination: false,
              overrideAccess: true,
            })
          : Promise.resolve({ docs: [] }),
      ])

      const employeeMap = new Map(
        employeesRes.docs.map((emp) => [
          String(emp.id),
          {
            id: emp.id,
            displayName: emp.displayName || emp.email,
            email: emp.email,
            status: emp.status,
          },
        ]),
      )

      const sessionsByAttendance = new Map<string, WorkSession[]>()
      for (const session of sessionsRes.docs) {
        const attId = getRelationId(session.attendance)
        if (attId === undefined) continue
        const key = String(attId)
        const list = sessionsByAttendance.get(key)
        if (list) {
          list.push(session)
        } else {
          sessionsByAttendance.set(key, [session])
        }
      }

      const docs = attendancePage.docs.map((doc) => {
        const empId = getRelationId(doc.employee)
        const employeeSummary = empId !== undefined ? employeeMap.get(String(empId)) : undefined
        const sessions = sessionsByAttendance.get(String(doc.id)) ?? []

        return {
          ...serializeAttendanceSummary(doc),
          employee: employeeSummary ?? {
            id: empId ?? null,
            displayName: empId !== undefined ? `User #${empId}` : 'Unknown',
            email: null,
            status: null,
          },
          sessionsCount: sessions.length,
          hasActiveSession: sessions.some((s) => s.status === 'active'),
          sessions: sessions.map(serializeSession),
        }
      })

      return Response.json({
        success: true,
        data: {
          docs,
          totalDocs: attendancePage.totalDocs,
          totalPages: attendancePage.totalPages,
          page: attendancePage.page ?? page,
          limit: attendancePage.limit,
          hasNextPage: attendancePage.hasNextPage,
          hasPrevPage: attendancePage.hasPrevPage,
          scope: requestedScope,
          canViewTeam,
        },
      })
    } catch (error) {
      return errorJsonResponse(error, 'Failed to fetch attendance history.')
    }
  },
}
