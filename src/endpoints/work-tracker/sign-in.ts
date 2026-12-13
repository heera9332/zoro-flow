import type { Endpoint } from 'payload'
import { hasPermission, isActiveUser } from '@/access/rbac'
import { logAuditEvent } from '@/services/auditService'
import {
  WorkTrackerHttpError,
  buildInternalWorkTrackerContext,
  errorJsonResponse,
  getWorkDate,
  isUniqueViolationError,
  serializeSession,
  withTransaction,
} from './utils'

export const signInEndpoint: Endpoint = {
  path: '/work-tracker/sign-in',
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
        const workDate = getWorkDate(now)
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

        if (activeSession.docs.length > 0) {
          throw new WorkTrackerHttpError('You already have an active session.', 409)
        }

        const attendanceQuery = await req.payload.find({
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
          req: txReq,
        })

        let attendanceDoc = attendanceQuery.docs[0]

        if (!attendanceDoc) {
          attendanceDoc = await req.payload.create({
            collection: 'attendance',
            data: {
              employee: employeeId as number,
              workDate,
              status: 'present',
              firstSignIn: nowIso,
              totalWorkingMinutes: 0,
            },
            context: internalContext,
            overrideAccess: true,
            req: txReq,
          })
        } else if (!attendanceDoc.firstSignIn || attendanceDoc.status === 'absent') {
          attendanceDoc = await req.payload.update({
            collection: 'attendance',
            id: attendanceDoc.id,
            data: {
              ...(!attendanceDoc.firstSignIn ? { firstSignIn: nowIso } : {}),
              status: attendanceDoc.status === 'absent' ? 'present' : attendanceDoc.status,
            },
            context: internalContext,
            overrideAccess: true,
            req: txReq,
          })
        }

        const session = await req.payload.create({
          collection: 'work-sessions',
          data: {
            employee: employeeId as number,
            attendance: attendanceDoc.id,
            signInAt: nowIso,
            status: 'active',
          },
          context: internalContext,
          overrideAccess: true,
          req: txReq,
        })

        return {
          attendanceId: attendanceDoc.id,
          sessionId: session.id,
          signInAt: nowIso,
          workDate,
          session: serializeSession(session),
        }
      })

      await logAuditEvent({
        req,
        action: 'work_tracker.sign_in',
        module: 'attendance',
        resourceId: result.attendanceId,
        details: {
          employeeId: req.user.id,
          sessionId: result.sessionId,
          workDate: result.workDate,
          signInAt: result.signInAt,
        },
      })

      return Response.json({
        success: true,
        message: 'Signed in successfully.',
        data: result,
      })
    } catch (error) {
      if (isUniqueViolationError(error)) {
        return Response.json(
          {
            success: false,
            message: 'You already have an active session or concurrent attendance conflict.',
          },
          { status: 409 },
        )
      }
      return errorJsonResponse(error, 'Sign-in failed.')
    }
  },
}
