export const resourcePolicies = {
  projects: {
    own: ['owner'],
    team: 'team',
  },
  tasks: {
    own: ['assignee', 'createdBy'],
    team: 'team',
  },
  'task-series': {
    own: ['createdBy', 'assignee'],
    team: 'team',
  },
  leads: {
    own: ['assignedTo', 'createdBy'],
    team: 'team',
  },
  clients: {
    own: ['owner'],
    team: 'team',
  },
  documents: {
    own: ['owner'],
    team: 'team',
  },
  employees: {
    own: ['id'],
    team: 'teams',
  },
} as const

export type ResourcePolicyCollection = keyof typeof resourcePolicies
