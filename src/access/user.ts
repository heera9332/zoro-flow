import type { PayloadRequest } from 'payload'
import { getRelationId } from './rbac'

/**
 * Synchronous check for admin / super-admin role when user roles are populated or strings.
 */
export const isAdmin = (user: any): boolean => {
  if (!user?.roles || !Array.isArray(user.roles)) return false

  return user.roles.some((role: any) => {
    if (typeof role === 'string') {
      return role === 'super-admin' || role === 'admin'
    }
    if (typeof role === 'object' && role !== null) {
      return role.slug === 'super-admin' || role.slug === 'admin'
    }
    return false
  })
}

/**
 * Asynchronous check to determine if the requesting user has super-admin or admin privileges.
 * Supports populated role objects, string role slugs, and unpopulated role IDs.
 */
export const isSuperAdmin = async (req: PayloadRequest): Promise<boolean> => {
  if (!req.user?.id) return false

  // 1. Fast path: check populated roles or string slugs on req.user
  if (isAdmin(req.user)) {
    return true
  }

  // 2. Fallback: if roles are stored as unpopulated IDs, query the roles collection
  if (req.payload && Array.isArray(req.user.roles) && req.user.roles.length > 0) {
    const roleIds = req.user.roles
      .map(getRelationId)
      .filter((id): id is string | number => id !== undefined && id !== null)

    if (roleIds.length > 0) {
      const adminRoles = await req.payload.find({
        collection: 'roles',
        where: {
          and: [
            { id: { in: roleIds } },
            { slug: { in: ['super-admin', 'admin'] } },
            { status: { equals: 'active' } },
          ],
        },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      })

      if (adminRoles.totalDocs > 0) {
        return true
      }
    }
  }

  return false
}
