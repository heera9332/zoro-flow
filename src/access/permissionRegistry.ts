export interface ModulePermissions {
  module: string
  actions: string[]
}

export const permissionRegistry: ModulePermissions[] = [
  {
    module: 'projects',
    actions: ['view', 'create', 'update', 'delete', 'assign'],
  },
  {
    module: 'tasks',
    actions: ['view', 'create', 'update', 'delete', 'assign', 'complete'],
  },
  {
    module: 'leads',
    actions: ['view', 'create', 'update', 'delete', 'convert'],
  },
  {
    module: 'clients',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'employees',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'documents',
    actions: ['view', 'upload', 'update', 'delete'],
  },
  {
    module: 'reports',
    actions: ['view', 'export'],
  },
  {
    module: 'settings',
    actions: ['view', 'update'],
  },
  {
    module: 'roles',
    actions: ['view', 'create', 'update', 'delete', 'manage_permissions'],
  },
  {
    module: 'permissions',
    actions: ['view'],
  },
  {
    module: 'teams',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'categories',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'tags',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'invitations',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'notes',
    actions: ['view', 'create', 'update', 'delete', 'share'],
  },
  {
    module: 'note-folders',
    actions: ['view', 'create', 'update', 'delete'],
  },
  {
    module: 'attendance',
    actions: ['view', 'track', 'create', 'update', 'delete'],
  },
  {
    module: 'work-sessions',
    actions: ['view', 'create', 'update', 'delete'],
  },
]

export interface RegisteredPermission {
  name: string
  slug: string
  module: string
  action: string
  isSystem: boolean
  description: string
}

export function getAllRegisteredPermissions(): RegisteredPermission[] {
  return permissionRegistry.flatMap(({ module, actions }) =>
    actions.map((action) => ({
      name: `${module} ${action}`,
      slug: `${module}.${action}`,
      module,
      action,
      isSystem: true,
      description: `Permission to ${action} ${module}`,
    }))
  )
}
