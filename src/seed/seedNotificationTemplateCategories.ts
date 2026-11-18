import type { Payload } from 'payload'

export interface SeedNotificationTemplateCategoryItem {
  name: string
  slug: string
  key: string
  description: string
  type: 'preference' | 'system'
  icon: string
  order: number
  channels: ('inApp' | 'email')[]
  isSystem: boolean
  status: 'active' | 'inactive'
  subcategories: Array<{
    name: string
    key: string
    description: string
    defaultInApp: boolean
    defaultEmail: boolean
    isSystem: boolean
  }>
}

export const DEFAULT_NOTIFICATION_TEMPLATE_CATEGORIES: SeedNotificationTemplateCategoryItem[] = [
  // ----------------------------------------------------
  // PREFERENCE CATEGORIES (Workspace & Workflow Events)
  // ----------------------------------------------------
  {
    name: 'Issues & Tasks',
    slug: 'issues-tasks',
    key: 'issuesAndTasks',
    description: 'Task assignments, mentions, comments, status transitions, and priority updates',
    type: 'preference',
    icon: 'CheckSquare',
    order: 10,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Issue assigned to me',
        key: 'assignedToMe',
        description: 'When a task or issue is directly assigned to you',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Issue mentioned me',
        key: 'mentionedMe',
        description: 'When you are mentioned in an issue title or description',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Issue commented',
        key: 'commented',
        description: 'When comments are posted on tasks you are involved with',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Issue status changed',
        key: 'statusChanged',
        description: 'When the status of a task changes (e.g., To Do, In Progress, Done)',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Issue priority changed',
        key: 'priorityChanged',
        description: 'When the priority level of a task is raised, lowered, or updated',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Projects',
    slug: 'projects',
    key: 'projects',
    description: 'Project invitations, team membership changes, and milestone updates',
    type: 'preference',
    icon: 'Folder',
    order: 20,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Project invitations',
        key: 'projectInvitations',
        description: 'When you are invited to join or collaborate on a project workspace',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Project membership changes',
        key: 'membershipChanges',
        description: 'When members join, leave, or change roles within your projects',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Project updates',
        key: 'projectUpdates',
        description: 'Status changes, roadmap milestones, and general project announcements',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Comments & Mentions',
    slug: 'comments-mentions',
    key: 'commentsAndMentions',
    description: 'Direct @mentions, thread replies, and comments on your authored issues',
    type: 'preference',
    icon: 'MessageSquare',
    order: 30,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Someone mentions me',
        key: 'mentions',
        description: 'When another user tags or mentions you directly using @name',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Replies to my comment',
        key: 'replies',
        description: 'When someone replies directly to a comment you posted',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Comments on my issues',
        key: 'commentsOnMyIssues',
        description: 'When any comment is added to tasks or issues you created',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Assignments',
    slug: 'assignments',
    key: 'assignments',
    description: 'New assignments, unassignments, and task reassignments',
    type: 'preference',
    icon: 'UserCheck',
    order: 40,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Assigned to me',
        key: 'assigned',
        description: 'When work or responsibilities are assigned to you',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Unassigned from me',
        key: 'unassigned',
        description: 'When you are unassigned or removed from a task',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Reassigned',
        key: 'reassigned',
        description: 'When assignments are handed off to another team member or vice versa',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Deadlines & Reminders',
    slug: 'deadlines-reminders',
    key: 'deadlinesAndReminders',
    description: 'Due date alerts, overdue reminders, and approaching milestone notices',
    type: 'preference',
    icon: 'Clock',
    order: 50,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Due dates',
        key: 'dueDates',
        description: 'Reminders on the day a task or milestone is due',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Overdue items',
        key: 'overdueItems',
        description: 'Alerts when assigned tasks pass their due date without completion',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Upcoming deadlines',
        key: 'upcomingDeadlines',
        description: 'Proactive notices 24-48 hours before approaching deadlines',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Approvals',
    slug: 'approvals',
    key: 'approvals',
    description: 'Sign-off requests, formal reviews, and decision notifications',
    type: 'preference',
    icon: 'ThumbsUp',
    order: 60,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Approval requests',
        key: 'approvalRequests',
        description: 'When an item or task requires your review and approval',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Approval completed / rejected',
        key: 'approvalDecisions',
        description: 'When an approval request you submitted is finalized or rejected',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Activity & Updates',
    slug: 'activity-updates',
    key: 'activityAndUpdates',
    description: 'Activity digests and changes to followed tasks, projects, and documents',
    type: 'preference',
    icon: 'Activity',
    order: 70,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: "Changes to issues/projects I'm following",
        key: 'followingChanges',
        description: 'Progress and activity feeds for items on your watchlist',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Product Updates',
    slug: 'product-updates',
    key: 'productUpdates',
    description: 'New feature releases, product roadmap updates, and changelogs',
    type: 'preference',
    icon: 'Sparkles',
    order: 80,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'New features',
        key: 'newFeatures',
        description: 'Highlights of newly launched features and capabilities',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Product announcements',
        key: 'productAnnouncements',
        description: 'Official news and product roadmap announcements',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Release updates',
        key: 'releaseUpdates',
        description: 'Changelog summaries and minor release improvements',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },
  {
    name: 'Marketing',
    slug: 'marketing',
    key: 'marketing',
    description: 'Promotions, community newsletters, and special product offers',
    type: 'preference',
    icon: 'Megaphone',
    order: 90,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Promotions',
        key: 'promotions',
        description: 'Special offers, discount opportunities, and seasonal promotions',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Newsletters',
        key: 'newsletters',
        description: 'Monthly roundups, best practice guides, and community digests',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
      {
        name: 'Product offers',
        key: 'productOffers',
        description: 'Tailored recommendations, partner discounts, and add-on offers',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: false,
      },
    ],
  },

  // ----------------------------------------------------
  // SYSTEM CATEGORIES (Operational, Security, Infrastructure)
  // ----------------------------------------------------
  {
    name: 'System & Infrastructure',
    slug: 'system-infrastructure',
    key: 'systemAndInfrastructure',
    description: 'Service incident reports, deployments, health alerts, and maintenance windows',
    type: 'system',
    icon: 'Server',
    order: 100,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Service incidents',
        key: 'serviceIncidents',
        description: 'Alerts during operational incidents or service degradations',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Deployments',
        key: 'deployments',
        description: 'Notices when major builds or platform releases are deployed',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'System alerts',
        key: 'systemAlerts',
        description: 'Critical system diagnostics, quota warnings, and health checks',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Maintenance',
        key: 'maintenance',
        description: 'Scheduled maintenance windows and downtime announcements',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
    ],
  },
  {
    name: 'Account & Security',
    slug: 'account-security',
    key: 'accountAndSecurity',
    description: 'Login alerts, password changes, MFA/security updates, and suspicious activity alerts',
    type: 'system',
    icon: 'Shield',
    order: 110,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Login alerts',
        key: 'loginAlerts',
        description: 'Alerts when your account is logged into from a new device, IP, or location',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Password changes',
        key: 'passwordChanges',
        description: 'Notifications whenever your password is changed or reset',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'MFA / security changes',
        key: 'securityChanges',
        description: 'Updates to multi-factor authentication, security questions, or active sessions',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Suspicious activity',
        key: 'suspiciousActivity',
        description: 'Urgent security warnings regarding unusual account or network behavior',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
    ],
  },
  {
    name: 'Billing & Payments',
    slug: 'billing-payments',
    key: 'billingAndPayments',
    description: 'Payment confirmations, failed charge notices, invoices, and subscription updates',
    type: 'system',
    icon: 'CreditCard',
    order: 120,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Payment succeeded / failed',
        key: 'paymentSuccessFailure',
        description: 'Real-time notices on payment transactions and processing failures',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Invoice generated',
        key: 'invoiceGenerated',
        description: 'Notices whenever a new billing invoice or receipt is issued',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Subscription changes',
        key: 'subscriptionChanges',
        description: 'Notices regarding plan upgrades, tier changes, or renewals',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
    ],
  },
  {
    name: 'Audit & Compliance',
    slug: 'audit-compliance',
    key: 'auditAndCompliance',
    description: 'Administrative audit logs, permission modifications, role reassignments, and compliance alerts',
    type: 'system',
    icon: 'FileText',
    order: 130,
    channels: ['inApp', 'email'],
    isSystem: true,
    status: 'active',
    subcategories: [
      {
        name: 'Role & permission changes',
        key: 'rolePermissionChanges',
        description: 'Alerts when administrator roles, permissions, or system scopes are modified',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Data export alerts',
        key: 'dataExportAlerts',
        description: 'Notices when reports or sensitive workspace datasets are exported',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
      {
        name: 'Security policy updates',
        key: 'securityPolicyUpdates',
        description: 'Organizational compliance alerts and access policy adjustments',
        defaultInApp: true,
        defaultEmail: true,
        isSystem: true,
      },
    ],
  },
]

export async function seedNotificationTemplateCategories(
  payload: Payload
): Promise<Record<string, string | number>> {
  const categoryDocs: Record<string, string | number> = {}

  for (const category of DEFAULT_NOTIFICATION_TEMPLATE_CATEGORIES) {
    const existing = await payload.find({
      collection: 'notification-template-categories',
      where: {
        slug: {
          equals: category.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      const doc = existing.docs[0]
      categoryDocs[category.slug] = doc.id
      if (category.key) {
        categoryDocs[category.key] = doc.id
      }

      // Update editable metadata while key remains read-only
      await payload.update({
        collection: 'notification-template-categories',
        id: doc.id,
        data: {
          name: category.name,
          description: category.description,
          type: category.type,
          icon: category.icon,
          order: category.order,
          channels: category.channels,
          subcategories: category.subcategories,
          isSystem: category.isSystem,
          status: category.status,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'notification-template-categories',
        data: category,
        overrideAccess: true,
      })
      categoryDocs[category.slug] = created.id
      if (category.key) {
        categoryDocs[category.key] = created.id
      }
    }
  }

  return categoryDocs
}
