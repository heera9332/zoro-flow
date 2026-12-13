import type { Endpoint } from 'payload'
import { getRelationId, hasPermission, isActiveUser } from '@/access/rbac'
import { logAuditEvent } from '@/services/auditService'
import {
  WorkTrackerHttpError,
  buildInternalWorkTrackerContext,
  calculateCompletedMinutes,
  errorJsonResponse,
  serializeSession,
  withTransaction,
} from './utils'

export const signOffEndpoint: Endpoint = {
  path: '/work-tracker/sign-off',
  method: 'post',
  handler: async (req) => {
    if (!req.user?.id) {
      return Response.json({ success: false, message: 'Unauthorized' }, { status: 401 })
    }

    if (!(await isActiveUser(req)) || !(await hasPermission(req, 'attendance.track'))) {
      return Response.json({ success: false, message: 'Forbidden' }, { status: 403 })
    }

    try {
      const employeeId = req.user.id
      const result = await withTransaction(req, async (txReq) => {
        const now = new Date()
        const nowIso = now.toISOString()
        const internalContext = buildInternalWorkTrackerContext(txReq)

        const activeSession = await req.payload.find({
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
          req: txReq,
        })

        const session = activeSession.docs[0]
        if (!session) {
          throw new WorkTrackerHttpError('No active session found.', 404)
        }

        const attendanceId = getRelationId(session.attendance)
        if (attendanceId === undefined) {
          throw new WorkTrackerHttpError('Active session is missing its attendance link.', 500)
        }

        const signInTime = new Date(session.signInAt).getTime()
        const signOutTime = now.getTime()

        if (Number.isNaN(signInTime) || signOutTime < signInTime) {
          throw new WorkTrackerHttpError('Invalid session duration.', 400)
        }

        const updatedSession = await req.payload.update({
          collection: 'work-sessions',
          id: session.id,
          data: {
            signOutAt: nowIso,
            status: 'completed',
          },
          context: internalContext,
          overrideAccess: true,
          req: txReq,
        })

        const completedSessions = await req.payload.find({
          collection: 'work-sessions',
          where: {
            and: [
              { attendance: { equals: attendanceId } },
              { status: { equals: 'completed' } },
            ],
          },
          depth: 0,
          limit: 1000,
          pagination: false,
          overrideAccess: true,
          req: txReq,
        })

        const totalWorkingMinutes = calculateCompletedMinutes(completedSessions.docs)

        await req.payload.update({
          collection: 'attendance',
          id: attendanceId,
          data: {
            lastSignOut: nowIso,
            totalWorkingMinutes,
          },
          context: internalContext,
          overrideAccess: true,
          req: txReq,
        })

        return {
          attendanceId,
          sessionId: session.id,
          signOutAt: nowIso,
          totalWorkingMinutes,
          session: serializeSession(updatedSession),
        }
      })

      await logAuditEvent({
        req,
        action: 'work_tracker.sign_off',
        module: 'attendance',
        resourceId: result.attendanceId,
        details: {
          employeeId: req.user.id,
          sessionId: result.sessionId,
          signOutAt: result.signOutAt,
          totalWorkingMinutes: result.totalWorkingMinutes,
        },
      })

      return Response.json({
        success: true,
        message: 'Signed off successfully.',
        data: result,
      })
    } catch (error) {
      return errorJsonResponse(error, 'Sign-off failed.')
    }
  },
}
