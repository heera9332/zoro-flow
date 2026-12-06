import type { Access, PayloadRequest, Where } from 'payload'
import { resourcePolicies, type ResourcePolicyCollection } from './policies'

export type DataScope = 'own' | 'team' | 'all'

export const scopeRank: Record<DataScope, number> = {
  own: 1,
  team: 2,
  all: 3,
}

export function getRelationId(value: unknown): string | number | undefined {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id: string | number }).id
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }
  return undefined
}

export async function resolvePermission(
  req: PayloadRequest,
  permissionSlug: string,
): Promise<DataScope | null> {
  if (!req.user?.id) return null

  // 1. Fetch user (ensure active status)
  const user = await req.payload.findByID({
    collection: 'users',
    id: req.user.id,
    depth: 0,
    overrideAccess: true,
  })

  if (!user || user.status !== 'active') return null

  // 2. Extract assigned role IDs
  const assignedRoleIds = (user.roles || [])
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)

  if (!assignedRoleIds.length) return null

  // 3. Filter only active roles
  const activeRoles = await req.payload.find({
    collection: 'roles',
    where: {
      and: [
        {
          id: {
            in: assignedRoleIds,
          },
        },
        {
          status: {
            equals: 'active',
          },
        },
      ],
    },
    depth: 0,
    limit: assignedRoleIds.length,
    overrideAccess: true,
  })

  const activeRoleIds = activeRoles.docs.map((r) => r.id)
  if (!activeRoleIds.length) return null

  // 4. Fetch role-permissions assignments for active roles
  const assignments = await req.payload.find({
    collection: 'role-permissions',
    where: {
      role: {
        in: activeRoleIds,
      },
    },
    depth: 1,
    limit: 1000,
    overrideAccess: true,
  })

  let effectiveScope: DataScope | null = null

  for (const assignment of assignments.docs) {
    const scope = assignment.scope as DataScope
    if (!scopeRank[scope]) continue

    // Support both multi-permission relationship (permissions: hasMany) and single (permission)
    const rawPerms = (assignment as any).permissions ?? (assignment as any).permission
    const permList: unknown[] = Array.isArray(rawPerms) ? rawPerms : rawPerms ? [rawPerms] : []

    for (const p of permList) {
      const permObj = typeof p === 'object' && p !== null ? (p as { slug?: string }) : undefined
      if (permObj?.slug === permissionSlug) {
        if (!effectiveScope || scopeRank[scope] > scopeRank[effectiveScope]) {
          effectiveScope = scope
        }
      }
    }
  }

  return effectiveScope
}

export async function isActiveUser(req: PayloadRequest): Promise<boolean> {
  if (!req.user?.id || !req.payload) return false

  try {
    const user = await req.payload.findByID({
      collection: 'users',
      id: req.user.id,
      depth: 0,
      overrideAccess: true,
    })
    return Boolean(user && user.status === 'active')
  } catch {
    return false
  }
}

export async function hasPermission(req: PayloadRequest, permissionSlug: string): Promise<boolean> {
  return Boolean(await resolvePermission(req, permissionSlug))
}

export async function hasAnyPermission(
  req: PayloadRequest,
  permissionSlugs: string[],
): Promise<boolean> {
  for (const slug of permissionSlugs) {
    if (await hasPermission(req, slug)) {
      return true
    }
  }
  return false
}

export async function getScopeFilter(
  req: PayloadRequest,
  collection: ResourcePolicyCollection,
  scope: DataScope,
): Promise<Where | true> {
  if (scope === 'all') return true
  if (!req.user?.id) return { id: { equals: -1 } }

  const user = await req.payload.findByID({
    collection: 'users',
    id: req.user.id,
    depth: 0,
    overrideAccess: true,
  })

  if (!user) return { id: { equals: -1 } }

  const policy = resourcePolicies[collection]
  if (!policy) return { id: { equals: -1 } }

  const conditions: Where[] = []

  // Add own conditions
  if (scope === 'own' || scope === 'team') {
    for (const field of policy.own) {
      conditions.push({
        [field]: {
          equals: req.user.id,
        },
      })
    }
  }

  // Add team conditions if scope is team
  if (scope === 'team') {
    const teamIds = (user.teams || [])
      .map(getRelationId)
      .filter((id): id is string | number => id !== undefined && id !== null)

    if (teamIds.length) {
      conditions.push({
        [policy.team]: {
          in: teamIds,
        },
      })
    }
  }

  if (!conditions.length) {
    return {
      id: {
        equals: -1,
      },
    }
  }

  if (conditions.length === 1) {
    return conditions[0]
  }

  return {
    or: conditions,
  }
}

/**
 * Creates an access control function based on a permission slug and collection
 * @param permissionSlug
 * @param collection
 * @param allowSelf
 * @returns
 */
export function accessFor(
  permissionSlug: string,
  collection?: ResourcePolicyCollection,
  allowSelf?: boolean,
): Access {
  return async ({ req, id }) => {
    if (!req.user?.id) return false

    // Allow self-access if enabled (only for active users)
    if (allowSelf) {
      if (!(await isActiveUser(req))) return false
      if (id !== undefined && id !== null && String(id) === String(req.user.id)) {
        return true
      }
    }

    const scope = await resolvePermission(req, permissionSlug)
    if (!scope) {
      if (allowSelf) {
        return {
          id: {
            equals: req.user.id,
          },
        }
      }
      return false
    }

    if (!collection) return true

    const filter = await getScopeFilter(req, collection, scope)
    if (allowSelf && filter !== true) {
      return {
        or: [
          filter,
          {
            id: {
              equals: req.user.id,
            },
          },
        ],
      }
    }

    return filter
  }
}
