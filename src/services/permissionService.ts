import type { PayloadRequest } from 'payload'
import { getRelationId, resolvePermission, type DataScope } from '../access/rbac'
import { resourcePolicies, type ResourcePolicyCollection } from '../access/policies'

export async function requirePermission(
  req: PayloadRequest,
  permission: string
): Promise<DataScope> {
  const scope = await resolvePermission(req, permission)
  if (!scope) {
    throw new Error('You do not have permission to perform this action')
  }
  return scope
}

export async function isRecordInScope(
  req: PayloadRequest,
  collection: ResourcePolicyCollection,
  doc: Record<string, unknown>,
  scope: DataScope
): Promise<boolean> {
  if (scope === 'all') return true
  if (!req.user?.id) return false

  const policy = resourcePolicies[collection]
  if (!policy) return false

  const userId = String(req.user.id)

  // Check own fields
  for (const field of policy.own) {
    const ownerId = getRelationId(doc[field])
    if (ownerId !== undefined && String(ownerId) === userId) {
      return true
    }
  }

  // Check team fields
  if (scope === 'team') {
    const user = await req.payload.findByID({
      collection: 'users',
      id: req.user.id,
      depth: 0,
      overrideAccess: true,
    })

    const teamIds = (user.teams || [])
      .map(getRelationId)
      .filter((id): id is string | number => id !== undefined && id !== null)
      .map(String)

    const docTeamId = getRelationId(doc[policy.team])
    if (docTeamId !== undefined && teamIds.includes(String(docTeamId))) {
      return true
    }
  }

  return false
}
