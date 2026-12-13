import { APIError, type CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { isEmployeeInScope } from '@/access/workTracker'
import { logAuditEvent } from '@/services/auditService'

export const workSessionsHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      if (!data) return data

      if (operation === 'create' && !data.employee && req.user?.id) {
        data.employee = req.user.id
      }

      if (!req.context?.skipWorkTrackerScopeCheck && req.user?.id) {
        const permissionSlug =
          operation === 'create' ? 'work-sessions.create' : 'work-sessions.update'
        const targetEmployeeId = getRelationId(data.employee ?? originalDoc?.employee)
        const allowed = await isEmployeeInScope(req, permissionSlug, targetEmployeeId)
        if (!allowed) {
          throw new APIError(
            'You are not authorized to manage work sessions for this employee.',
            403,
          )
        }
      }

      const effectiveStatus = data.status ?? originalDoc?.status
      const effectiveSignIn = data.signInAt ?? originalDoc?.signInAt
      const effectiveSignOut = data.signOutAt ?? originalDoc?.signOutAt

      if (effectiveStatus === 'completed' && !effectiveSignOut) {
        throw new APIError('signOutAt is required when marking a work session completed.', 400)
      }

      if (effectiveSignIn && effectiveSignOut) {
        const inMs = new Date(effectiveSignIn).getTime()
        const outMs = new Date(effectiveSignOut).getTime()
        if (Number.isNaN(inMs) || Number.isNaN(outMs) || outMs < inMs) {
          throw new APIError('signOutAt cannot be earlier than signInAt.', 400)
        }
      }

      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      if (req.context?.skipWorkSessionAudit) return doc

      await logAuditEvent({
        req,
        action: operation === 'create' ? 'work_session.created' : 'work_session.updated',
        module: 'work-sessions',
        resourceId: doc.id,
        details: {
          employee: getRelationId(doc.employee),
          attendance: getRelationId(doc.attendance),
          status: doc.status,
        },
      })

      return doc
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'work_session.deleted',
        module: 'work-sessions',
        resourceId: doc.id,
        details: {
          employee: getRelationId(doc.employee),
          attendance: getRelationId(doc.attendance),
        },
      })

      return doc
    },
  ],
}
