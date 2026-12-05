import type { PayloadRequest } from 'payload'
import { getRelationId, hasPermission } from '@/access/rbac'

/**
 * Ensures reassigning project owner or members on update requires `projects.assign`.
 */
export async function validateProjectAssignment({
  data,
  req,
  operation,
  originalDoc,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
  operation: 'create' | 'update'
  originalDoc?: Record<string, unknown>
}): Promise<void> {
  if (operation !== 'update' || !originalDoc) return

  const ownerChanged =
    'owner' in data &&
    getRelationId(data.owner) !== undefined &&
    String(getRelationId(data.owner)) !== String(getRelationId(originalDoc.owner))

  const membersChanged =
    'members' in data &&
    JSON.stringify(data.members ?? []) !== JSON.stringify(originalDoc.members ?? [])

  if (ownerChanged || membersChanged) {
    const canAssign = await hasPermission(req, 'projects.assign')
    if (!canAssign) {
      throw new Error('You do not have permission to assign or reassign projects')
    }
  }
}
