export const NOTIFICATION_CATEGORIES = [
  {
    key: 'accountAndSecurity',
    label: 'Account & Security',
    description: 'Login alerts, password changes, MFA/security updates, and suspicious activity alerts',
    icon: 'Shield',
    items: [
      {
        key: 'loginAlerts',
        label: 'Login alerts',
        description: 'Alerts when your account is logged into from a new device, IP, or location',
      },
      {
        key: 'passwordChanges',
        label: 'Password changes',
        description: 'Notifications whenever your password is changed or reset',
      },
      {
        key: 'securityChanges',
        label: 'MFA / security changes',
        description: 'Updates to multi-factor authentication, security questions, or active sessions',
      },
      {
        key: 'suspiciousActivity',
        label: 'Suspicious activity',
        description: 'Urgent security warnings regarding unusual account or network behavior',
      },
    ],
  },
  {
    key: 'projects',
    label: 'Projects',
    description: 'Project invitations, team membership changes, and milestone updates',
    icon: 'Folder',
    items: [
      {
        key: 'projectInvitations',
        label: 'Project invitations',
        description: 'When you are invited to join or collaborate on a project workspace',
      },
      {
        key: 'membershipChanges',
        label: 'Project membership changes',
        description: 'When members join, leave, or change roles within your projects',
      },
      {
        key: 'projectUpdates',
        label: 'Project updates',
        description: 'Status changes, roadmap milestones, and general project announcements',
      },
    ],
  },
  {
    key: 'issuesAndTasks',
    label: 'Issues / Tasks',
    description: 'Task assignments, mentions, comments, status transitions, and priority updates',
    icon: 'CheckSquare',
    items: [
      {
        key: 'assignedToMe',
        label: 'Issue assigned to me',
        description: 'When a task or issue is directly assigned to you',
      },
      {
        key: 'mentionedMe',
        label: 'Issue mentioned me',
        description: 'When you are mentioned in an issue title or description',
      },
      {
        key: 'commented',
        label: 'Issue commented',
        description: 'When comments are posted on tasks you are involved with',
      },
      {
        key: 'statusChanged',
        label: 'Issue status changed',
        description: 'When the status of a task changes (e.g., To Do, In Progress, Done)',
      },
      {
        key: 'priorityChanged',
        label: 'Issue priority changed',
        description: 'When the priority level of a task is raised, lowered, or updated',
      },
    ],
  },
  {
    key: 'commentsAndMentions',
    label: 'Comments & Mentions',
    description: 'Direct @mentions, thread replies, and comments on your authored issues',
    icon: 'MessageSquare',
    items: [
      {
        key: 'mentions',
        label: 'Someone mentions me',
        description: 'When another user tags or mentions you directly using @name',
      },
      {
        key: 'replies',
        label: 'Replies to my comment',
        description: 'When someone replies directly to a comment you posted',
      },
      {
        key: 'commentsOnMyIssues',
        label: 'Comments on my issues',
        description: 'When any comment is added to tasks or issues you created',
      },
    ],
  },
  {
    key: 'assignments',
    label: 'Assignments',
    description: 'New assignments, unassignments, and task reassignments',
    icon: 'UserCheck',
    items: [
      {
        key: 'assigned',
        label: 'Assigned to me',
        description: 'When work or responsibilities are assigned to you',
      },
      {
        key: 'unassigned',
        label: 'Unassigned from me',
        description: 'When you are unassigned or removed from a task',
      },
      {
        key: 'reassigned',
        label: 'Reassigned',
        description: 'When assignments are handed off to another team member or vice versa',
      },
    ],
  },
  {
    key: 'activityAndUpdates',
    label: 'Activity & Updates',
    description: 'Activity digests and changes to followed tasks, projects, and documents',
    icon: 'Activity',
    items: [
      {
        key: 'followingChanges',
        label: "Changes to issues/projects I'm following",
        description: 'Progress and activity feeds for items on your watchlist',
      },
      {
        key: 'newJoinees',
        label: 'New joinees',
        description: 'In-app and email announcements when a new member joins the workspace',
      },
    ],
  },
  {
    key: 'approvals',
    label: 'Approvals',
    description: 'Sign-off requests, formal reviews, and decision notifications',
    icon: 'ThumbsUp',
    items: [
      {
        key: 'approvalRequests',
        label: 'Approval requests',
        description: 'When an item or task requires your review and approval',
      },
      {
        key: 'approvalDecisions',
        label: 'Approval completed / rejected',
        description: 'When an approval request you submitted is finalized or rejected',
      },
    ],
  },
  {
    key: 'deadlinesAndReminders',
    label: 'Deadlines & Reminders',
    description: 'Due date alerts, overdue reminders, and approaching milestone notices',
    icon: 'Clock',
    items: [
      {
        key: 'dueDates',
        label: 'Due dates',
        description: 'Reminders on the day a task or milestone is due',
      },
      {
        key: 'overdueItems',
        label: 'Overdue items',
        description: 'Alerts when assigned tasks pass their due date without completion',
      },
      {
        key: 'upcomingDeadlines',
        label: 'Upcoming deadlines',
        description: 'Proactive notices 24-48 hours before approaching deadlines',
      },
    ],
  },
  {
    key: 'billingAndPayments',
    label: 'Billing & Payments',
    description: 'Payment confirmations, failed charge notices, invoices, and subscription updates',
    icon: 'CreditCard',
    items: [
      {
        key: 'paymentSuccessFailure',
        label: 'Payment succeeded / failed',
        description: 'Real-time notices on payment transactions and processing failures',
      },
      {
        key: 'invoiceGenerated',
        label: 'Invoice generated',
        description: 'Notices whenever a new billing invoice or receipt is issued',
      },
      {
        key: 'subscriptionChanges',
        label: 'Subscription changes',
        description: 'Notices regarding plan upgrades, tier changes, or renewals',
      },
    ],
  },
  {
    key: 'systemAndInfrastructure',
    label: 'System & Infrastructure',
    description: 'Service incident reports, deployments, health alerts, and maintenance windows',
    icon: 'Server',
    items: [
      {
        key: 'serviceIncidents',
        label: 'Service incidents',
        description: 'Alerts during operational incidents or service degradations',
      },
      {
        key: 'deployments',
        label: 'Deployments',
        description: 'Notices when major builds or platform releases are deployed',
      },
      {
        key: 'systemAlerts',
        label: 'System alerts',
        description: 'Critical system diagnostics, quota warnings, and health checks',
      },
      {
        key: 'maintenance',
        label: 'Maintenance',
        description: 'Scheduled maintenance windows and downtime announcements',
      },
    ],
  },
  {
    key: 'productUpdates',
    label: 'Product Updates',
    description: 'New feature releases, product roadmap updates, and changelogs',
    icon: 'Sparkles',
    items: [
      {
        key: 'newFeatures',
        label: 'New features',
        description: 'Highlights of newly launched features and capabilities',
      },
      {
        key: 'productAnnouncements',
        label: 'Product announcements',
        description: 'Official news and product roadmap announcements',
      },
      {
        key: 'releaseUpdates',
        label: 'Release updates',
        description: 'Changelog summaries and minor release improvements',
      },
    ],
  },
  {
    key: 'marketing',
    label: 'Marketing',
    description: 'Promotions, community newsletters, and special product offers',
    icon: 'Megaphone',
    items: [
      {
        key: 'promotions',
        label: 'Promotions',
        description: 'Special offers, discount opportunities, and seasonal promotions',
      },
      {
        key: 'newsletters',
        label: 'Newsletters',
        description: 'Monthly roundups, best practice guides, and community digests',
      },
      {
        key: 'productOffers',
        label: 'Product offers',
        description: 'Tailored recommendations, partner discounts, and add-on offers',
      },
    ],
  },
]

export type NotificationChannelPreference = {
  inApp: boolean
  email: boolean
}

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  accountAndSecurity: {
    loginAlerts: { inApp: true, email: true },
    passwordChanges: { inApp: true, email: true },
    securityChanges: { inApp: true, email: true },
    suspiciousActivity: { inApp: true, email: true },
  },
  projects: {
    projectInvitations: { inApp: true, email: true },
    membershipChanges: { inApp: true, email: true },
    projectUpdates: { inApp: true, email: true },
  },
  issuesAndTasks: {
    assignedToMe: { inApp: true, email: true },
    mentionedMe: { inApp: true, email: true },
    commented: { inApp: true, email: true },
    statusChanged: { inApp: true, email: true },
    priorityChanged: { inApp: true, email: true },
  },
  commentsAndMentions: {
    mentions: { inApp: true, email: true },
    replies: { inApp: true, email: true },
    commentsOnMyIssues: { inApp: true, email: true },
  },
  assignments: {
    assigned: { inApp: true, email: true },
    unassigned: { inApp: true, email: true },
    reassigned: { inApp: true, email: true },
  },
  activityAndUpdates: {
    followingChanges: { inApp: true, email: true },
    newJoinees: { inApp: true, email: true },
  },
  approvals: {
    approvalRequests: { inApp: true, email: true },
    approvalDecisions: { inApp: true, email: true },
  },
  deadlinesAndReminders: {
    dueDates: { inApp: true, email: true },
    overdueItems: { inApp: true, email: true },
    upcomingDeadlines: { inApp: true, email: true },
  },
  billingAndPayments: {
    paymentSuccessFailure: { inApp: true, email: true },
    invoiceGenerated: { inApp: true, email: true },
    subscriptionChanges: { inApp: true, email: true },
  },
  systemAndInfrastructure: {
    serviceIncidents: { inApp: true, email: true },
    deployments: { inApp: true, email: true },
    systemAlerts: { inApp: true, email: true },
    maintenance: { inApp: true, email: true },
  },
  productUpdates: {
    newFeatures: { inApp: true, email: true },
    productAnnouncements: { inApp: true, email: true },
    releaseUpdates: { inApp: true, email: true },
  },
  marketing: {
    promotions: { inApp: true, email: true },
    newsletters: { inApp: true, email: true },
    productOffers: { inApp: true, email: true },
  },
}

export function deepMergePreferences(
  target: Record<string, Record<string, NotificationChannelPreference>>,
  source: unknown
): Record<string, Record<string, NotificationChannelPreference>> {
  const result: Record<string, Record<string, NotificationChannelPreference>> = {}

  for (const catKey of Object.keys(target)) {
    result[catKey] = {}
    const targetCat = target[catKey]
    const sourceCat =
      source && typeof source === 'object' && catKey in (source as Record<string, unknown>)
        ? ((source as Record<string, unknown>)[catKey] as Record<string, unknown>)
        : null

    for (const prefKey of Object.keys(targetCat)) {
      const targetPref = targetCat[prefKey]
      const sourcePref =
        sourceCat && typeof sourceCat === 'object' && prefKey in sourceCat
          ? (sourceCat[prefKey] as Record<string, unknown>)
          : null

      result[catKey][prefKey] = {
        inApp:
          sourcePref && typeof sourcePref.inApp === 'boolean'
            ? sourcePref.inApp
            : targetPref.inApp,
        email:
          sourcePref && typeof sourcePref.email === 'boolean'
            ? sourcePref.email
            : targetPref.email,
      }
    }
  }

  return result
}
