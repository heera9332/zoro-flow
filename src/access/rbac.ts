import type { Access, PayloadRequest, Where } from 'payload'
import { resourcePolicies, type ResourcePolicyCollection } from './policies'

export type DataScope = 'own' | 'team' | 'all'

export const scopeRank: Record<DataScope, number> = {
  own: 1,
  team: 2,
  all: 3,
}

const RBAC_CACHE_KEY = '__zoroFlowRbacCache'

interface UserRbacSnapshot {
  isActive: boolean
  teamIds: Array<string | number>
  permissions: Map<string, DataScope>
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

async function loadUserRbacSnapshot(req: PayloadRequest): Promise<UserRbacSnapshot | null> {
  if (!req.user?.id || !req.payload) return null

  // 1. Fetch user (ensure active status and extract teams/roles)
  const user = await req.payload.findByID({
    collection: 'users',
    id: req.user.id,
    depth: 0,
    overrideAccess: true,
  })

  if (!user) return null

  const teamIds = (user.teams || [])
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)

  const permissions = new Map<string, DataScope>()

  if (user.status !== 'active') {
    return {
      isActive: false,
      teamIds,
      permissions,
    }
  }

  // 2. Extract assigned role IDs
  const assignedRoleIds = (user.roles || [])
    .map(getRelationId)
    .filter((id): id is string | number => id !== undefined && id !== null)

  if (!assignedRoleIds.length) {
    return {
      isActive: true,
      teamIds,
      permissions,
    }
  }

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
  if (!activeRoleIds.length) {
    return {
      isActive: true,
      teamIds,
      permissions,
    }
  }

  // 4. Fetch all role-permissions assignments for active roles in one query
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

  for (const assignment of assignments.docs) {
    const scope = assignment.scope as DataScope
    if (!scopeRank[scope]) continue

    // Support both multi-permission relationship (permissions: hasMany) and single (permission)
    const rawPerms = (assignment as any).permissions ?? (assignment as any).permission
    const permList: unknown[] = Array.isArray(rawPerms) ? rawPerms : rawPerms ? [rawPerms] : []

    for (const p of permList) {
      const permObj = typeof p === 'object' && p !== null ? (p as { slug?: string }) : undefined
      const slug = permObj?.slug
      if (!slug) continue
      const existing = permissions.get(slug)
      if (!existing || scopeRank[scope] > scopeRank[existing]) {
        permissions.set(slug, scope)
      }
    }
  }

  return {
    isActive: true,
    teamIds,
    permissions,
  }
}

async function getUserRbacSnapshot(req: PayloadRequest): Promise<UserRbacSnapshot | null> {
  if (!req.user?.id || !req.payload) return null

  const context = req.context
  if (!context || typeof context !== 'object') {
    return loadUserRbacSnapshot(req)
  }

  const cacheKey = String(req.user.id)
  let cacheMap = (context as Record<string, unknown>)[RBAC_CACHE_KEY] as
    | Map<string, Promise<UserRbacSnapshot | null>>
    | undefined

  if (!(cacheMap instanceof Map)) {
    cacheMap = new Map()
    ;(context as Record<string, unknown>)[RBAC_CACHE_KEY] = cacheMap
  }

  const cached = cacheMap.get(cacheKey)
  if (cached) {
    return cached
  }

  const pending = loadUserRbacSnapshot(req).catch((err) => {
    cacheMap?.delete(cacheKey)
    throw err
  })
  cacheMap.set(cacheKey, pending)
  return pending
}

export async function resolvePermission(
  req: PayloadRequest,
  permissionSlug: string,
): Promise<DataScope | null> {
  const snapshot = await getUserRbacSnapshot(req)
  if (!snapshot || !snapshot.isActive) return null
  return snapshot.permissions.get(permissionSlug) ?? null
}

export async function getUserTeamIds(req: PayloadRequest): Promise<Array<string | number>> {
  const snapshot = await getUserRbacSnapshot(req)
  if (!snapshot || !snapshot.isActive) return []
  return snapshot.teamIds
}

export async function isActiveUser(req: PayloadRequest): Promise<boolean> {
  if (!req.user?.id || !req.payload) return false

  try {
    const snapshot = await getUserRbacSnapshot(req)
    return Boolean(snapshot?.isActive)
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

  const snapshot = await getUserRbacSnapshot(req)
  if (!snapshot) return { id: { equals: -1 } }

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
    if (snapshot.teamIds.length) {
      conditions.push({
        [policy.team]: {
          in: snapshot.teamIds,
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
