import { APIError, type CollectionConfig } from 'payload'
import { getRelationId } from '@/access/rbac'
import { isEmployeeInScope } from '@/access/workTracker'
import { logAuditEvent } from '@/services/auditService'

export const attendanceHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeChange: [
    async ({ data, req, operation, originalDoc }) => {
      if (!data) return data

      if (operation === 'create' && !data.employee && req.user?.id) {
        data.employee = req.user.id
      }

      if (!req.context?.skipWorkTrackerScopeCheck && req.user?.id) {
        const permissionSlug = operation === 'create' ? 'attendance.create' : 'attendance.update'
        const targetEmployeeId = getRelationId(data.employee ?? originalDoc?.employee)
        const allowed = await isEmployeeInScope(req, permissionSlug, targetEmployeeId)
        if (!allowed) {
          throw new APIError('You are not authorized to manage attendance for this employee.', 403)
        }
      }

      return data
    },
  ],
  afterChange: [
    async ({ doc, req, operation }) => {
      if (req.context?.skipAttendanceAudit) return doc

      await logAuditEvent({
        req,
        action: operation === 'create' ? 'attendance.created' : 'attendance.updated',
        module: 'attendance',
        resourceId: doc.id,
        details: {
          employee: getRelationId(doc.employee),
          workDate: doc.workDate,
          status: doc.status,
          totalWorkingMinutes: doc.totalWorkingMinutes,
        },
      })

      return doc
    },
  ],
  afterDelete: [
    async ({ doc, req }) => {
      await logAuditEvent({
        req,
        action: 'attendance.deleted',
        module: 'attendance',
        resourceId: doc.id,
        details: {
          employee: getRelationId(doc.employee),
          workDate: doc.workDate,
        },
      })

      return doc
    },
  ],
}
