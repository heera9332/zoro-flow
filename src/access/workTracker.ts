import type { Access, PayloadRequest, Where } from 'payload'
import { getRelationId, getUserTeamIds, isActiveUser, resolvePermission } from './rbac'

/**
 * Resolves all user IDs whose teams overlap with the current user's teams (always includes self).
 */
export async function getTeamMemberEmployeeIds(
  req: PayloadRequest,
): Promise<Array<string | number>> {
  if (!req.user?.id || !req.payload) return []

  const teamIds = await getUserTeamIds(req)
  const memberIds = new Set<string | number>([req.user.id])

  if (teamIds.length > 0) {
    const teammates = await req.payload.find({
      collection: 'users',
      where: {
        teams: {
          in: teamIds,
        },
      },
      depth: 0,
      limit: 500,
      pagination: false,
      select: {
        email: true,
      },
      overrideAccess: true,
    })

    for (const member of teammates.docs) {
      if (member.id !== undefined && member.id !== null) {
        memberIds.add(member.id)
      }
    }
  }

  return Array.from(memberIds)
}

/**
 * Builds a Payload `Where` filter (or `true`) for collections keyed by an `employee` relationship.
 */
export async function getEmployeeScopeWhere(
  req: PayloadRequest,
  permissionSlug: string,
): Promise<Where | boolean> {
  if (!req.user?.id) return false
  if (!(await isActiveUser(req))) return false

  const scope = await resolvePermission(req, permissionSlug)
  if (!scope) return false
  if (scope === 'all') return true

  if (scope === 'own') {
    return {
      employee: {
        equals: req.user.id,
      },
    }
  }

  const memberIds = await getTeamMemberEmployeeIds(req)
  return {
    employee: {
      in: memberIds,
    },
  }
}

/**
 * Collection access factory for `attendance` and `work-sessions` (scoped by `employee` -> `users`).
 */
export function employeeScopedAccess(permissionSlug: string): Access {
  return async ({ req }) => getEmployeeScopeWhere(req, permissionSlug)
}

/**
 * Validates that a target `employeeId` is within the requesting user's RBAC scope for `permissionSlug`.
 */
export async function isEmployeeInScope(
  req: PayloadRequest,
  permissionSlug: string,
  targetEmployeeId: string | number | undefined,
): Promise<boolean> {
  if (!req.user?.id || targetEmployeeId === undefined) return false
  if (!(await isActiveUser(req))) return false

  const scope = await resolvePermission(req, permissionSlug)
  if (!scope) return false
  if (scope === 'all') return true

  const normalizedTarget = String(getRelationId(targetEmployeeId) ?? targetEmployeeId)
  if (scope === 'own') {
    return normalizedTarget === String(req.user.id)
  }

  const memberIds = await getTeamMemberEmployeeIds(req)
  return memberIds.some((id) => String(id) === normalizedTarget)
}
