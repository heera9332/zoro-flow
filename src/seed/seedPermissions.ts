import type { Payload } from 'payload'
import { getAllRegisteredPermissions } from '../access/permissionRegistry'

export async function seedPermissions(payload: Payload): Promise<Record<string, string | number>> {
  const registered = getAllRegisteredPermissions()

  // 1. Seed or update permissions
  const permissionDocs: Record<string, string | number> = {}

  for (const item of registered) {
    const existing = await payload.find({
      collection: 'permissions',
      where: {
        slug: {
          equals: item.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      permissionDocs[item.slug] = existing.docs[0].id
    } else {
      const created = await payload.create({
        collection: 'permissions',
        data: item,
        overrideAccess: true,
      })
      permissionDocs[item.slug] = created.id
    }
  }

  // Helper to upsert role and its permissions
  const ensureRoleWithPermissions = async (
    roleData: {
      name: string
      slug: string
      description: string
      isSystem: boolean
      status: 'active' | 'inactive'
    },
    permissions: Array<{ slug: string; scope: 'team' | 'all' | 'own' }>
  ): Promise<string | number> => {
    let roleDoc = (
      await payload.find({
        collection: 'roles',
        where: {
          slug: {
            equals: roleData.slug,
          },
        },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      })
    ).docs[0]

    if (!roleDoc) {
      roleDoc = await payload.create({
        collection: 'roles',
        data: roleData,
        overrideAccess: true,
      })
    }

    for (const { slug, scope } of permissions) {
      const permId = permissionDocs[slug]
      if (!permId) continue

      const existingAssignment = await payload.find({
        collection: 'role-permissions',
        where: {
          and: [
            { role: { equals: roleDoc.id } },
            { permission: { equals: permId } },
          ],
        },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      })

      if (existingAssignment.docs.length === 0) {
        await payload.create({
          collection: 'role-permissions',
          data: {
            role: roleDoc.id as any,
            permission: permId as any,
            scope,
          },
          overrideAccess: true,
        })
      }
    }

    return roleDoc.id
  }

  const roleDocs: Record<string, string | number> = {}

  // 2. Super Admin role
  const allPermsList = Object.keys(permissionDocs).map((slug) => ({
    slug,
    scope: 'all' as const,
  }))
  roleDocs['super-admin'] = await ensureRoleWithPermissions(
    {
      name: 'Super Admin',
      slug: 'super-admin',
      description: 'Super Administrator with unrestricted access to all modules and scopes',
      isSystem: true,
      status: 'active',
    },
    allPermsList
  )

  // 3. Project Manager role
  roleDocs['project-manager'] = await ensureRoleWithPermissions(
    {
      name: 'Project Manager',
      slug: 'project-manager',
      description: 'Manages projects, tasks, and team resources with team-level access',
      isSystem: false,
      status: 'active',
    },
    [
      { slug: 'projects.view', scope: 'team' },
      { slug: 'projects.create', scope: 'team' },
      { slug: 'projects.update', scope: 'team' },
      { slug: 'projects.assign', scope: 'team' },
      { slug: 'tasks.view', scope: 'team' },
      { slug: 'tasks.create', scope: 'team' },
      { slug: 'tasks.update', scope: 'team' },
      { slug: 'tasks.assign', scope: 'team' },
      { slug: 'tasks.complete', scope: 'team' },
      { slug: 'employees.view', scope: 'team' },
      { slug: 'teams.view', scope: 'all' },
      { slug: 'documents.view', scope: 'team' },
      { slug: 'documents.upload', scope: 'team' },
      { slug: 'reports.view', scope: 'team' },
    ]
  )

  // 4. Developer role
  roleDocs['developer'] = await ensureRoleWithPermissions(
    {
      name: 'Developer',
      slug: 'developer',
      description: 'Works on assigned tasks and projects with own-level access',
      isSystem: false,
      status: 'active',
    },
    [
      { slug: 'projects.view', scope: 'own' },
      { slug: 'tasks.view', scope: 'own' },
      { slug: 'tasks.create', scope: 'own' },
      { slug: 'tasks.update', scope: 'own' },
      { slug: 'tasks.complete', scope: 'own' },
      { slug: 'documents.view', scope: 'own' },
      { slug: 'documents.upload', scope: 'own' },
    ]
  )

  // 5. Sales Executive role
  roleDocs['sales-executive'] = await ensureRoleWithPermissions(
    {
      name: 'Sales Executive',
      slug: 'sales-executive',
      description: 'Manages leads, clients, and conversion pipelines with team-level access',
      isSystem: false,
      status: 'active',
    },
    [
      { slug: 'leads.view', scope: 'team' },
      { slug: 'leads.create', scope: 'team' },
      { slug: 'leads.update', scope: 'team' },
      { slug: 'leads.delete', scope: 'own' },
      { slug: 'leads.convert', scope: 'team' },
      { slug: 'clients.view', scope: 'team' },
      { slug: 'clients.create', scope: 'team' },
      { slug: 'clients.update', scope: 'team' },
      { slug: 'clients.delete', scope: 'own' },
      { slug: 'documents.view', scope: 'team' },
      { slug: 'documents.upload', scope: 'team' },
      { slug: 'reports.view', scope: 'own' },
    ]
  )

  // 6. Support role
  roleDocs['support'] = await ensureRoleWithPermissions(
    {
      name: 'Support',
      slug: 'support',
      description: 'Assists customers with ticket/task handling and client view access',
      isSystem: false,
      status: 'active',
    },
    [
      { slug: 'clients.view', scope: 'all' },
      { slug: 'tasks.view', scope: 'team' },
      { slug: 'documents.view', scope: 'team' },
    ]
  )

  return roleDocs
}
