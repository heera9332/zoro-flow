import type { CollectionBeforeChangeHook } from 'payload'
import { getRelationId, resolvePermission } from '../access/rbac'

export function enforceRecordScope(
  permissionSlug: string,
  ownerField: string,
  teamField = 'team'
): CollectionBeforeChangeHook {
  return async ({ data, req, operation, originalDoc }) => {
    // Skip enforcement if explicitly requested in internal server context or if run by internal system script without user
    if (req.context?.skipScopeEnforcement || !req.user) {
      return data
    }

    // enforceRecordScope is targeted at creation; updates are validated via update access and assignment hooks
    if (operation === 'update') {
      return data
    }

    const scope = await resolvePermission(req, permissionSlug)
    if (!scope) {
      throw new Error('Permission denied')
    }

    if (scope === 'all') {
      return data
    }

    const user = await req.payload.findByID({
      collection: 'users',
      id: req.user.id,
      depth: 0,
      overrideAccess: true,
    })

    const userId = req.user.id
    const userTeamIds = (user.teams || [])
      .map(getRelationId)
      .filter((id): id is string | number => id !== undefined && id !== null)
      .map(String)

    if (scope === 'own') {
      if (operation === 'create') {
        data[ownerField] = userId
      } else if (operation === 'update') {
        const currentOwner = getRelationId(data[ownerField] ?? originalDoc?.[ownerField])
        if (currentOwner !== undefined && String(currentOwner) !== String(userId)) {
          throw new Error('You cannot reassign ownership outside your own account')
        }
      }
      return data
    }

    if (scope === 'team') {
      const ownerValue = data[ownerField] ?? originalDoc?.[ownerField]
      const teamValue = data[teamField] ?? originalDoc?.[teamField]

      const ownerId = getRelationId(ownerValue)
      const teamId = getRelationId(teamValue)

      const isOwnRecord = ownerId !== undefined && String(ownerId) === String(userId)
      const isTeamRecord = teamId !== undefined && userTeamIds.includes(String(teamId))

      if (!isOwnRecord && !isTeamRecord) {
        throw new Error('You cannot assign or modify records outside your assigned teams')
      }
    }

    return data
  }
}
