import type { Payload } from 'payload'

export interface SeedNotificationTemplateItem {
  name: string
  slug: string
  key: string
  categorySlug: string
  type: 'preference' | 'system'
  channels: ('inApp' | 'email')[]
  subject: string
  inAppMessage: string
  emailBody: string
  variables: Array<{
    name: string
    description: string
    sampleValue: string
  }>
  isSystem: boolean
  status: 'active' | 'inactive'
}

export const DEFAULT_NOTIFICATION_TEMPLATES: SeedNotificationTemplateItem[] = [
  // ----------------------------------------------------
  // ISSUES & TASKS TEMPLATES
  // ----------------------------------------------------
  {
    name: 'Task Assigned',
    slug: 'task-assigned',
    key: 'task_assigned',
    categorySlug: 'issues-tasks',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Assigned to task: {{taskTitle}}',
    inAppMessage: '{{actorName}} assigned you to "{{taskTitle}}" with {{priority}} priority in {{projectName}}.',
    emailBody:
      'Hello {{recipientName}},\n\nYou have been assigned to task "{{taskTitle}}" by {{actorName}} in project "{{projectName}}".\nStatus: {{status}}\nPriority: {{priority}}\nDue Date: {{dueDate}}\n\nView task: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of the recipient user', sampleValue: 'Alex Developer' },
      { name: 'actorName', description: 'Name of the user assigning the task', sampleValue: 'Sarah Manager' },
      { name: 'taskTitle', description: 'Title of the assigned task', sampleValue: 'Implement Tasks API' },
      { name: 'projectName', description: 'Project the task belongs to', sampleValue: 'ZoroFlow Core' },
      { name: 'priority', description: 'Task priority level', sampleValue: 'High' },
      { name: 'status', description: 'Task current status', sampleValue: 'In Progress' },
      { name: 'dueDate', description: 'Task deadline date', sampleValue: 'Nov 30, 2026' },
      { name: 'link', description: 'Direct URL to view the task', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Task Status Changed',
    slug: 'task-status-changed',
    key: 'task_status_changed',
    categorySlug: 'issues-tasks',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Status updated for: {{taskTitle}}',
    inAppMessage: 'Task "{{taskTitle}}" status changed from {{oldStatus}} to {{newStatus}} by {{actorName}}.',
    emailBody:
      'Hello {{recipientName}},\n\nThe status of task "{{taskTitle}}" has been changed from {{oldStatus}} to {{newStatus}} by {{actorName}}.\n\nView task: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of the recipient user', sampleValue: 'Alex Developer' },
      { name: 'actorName', description: 'Name of the user who updated the status', sampleValue: 'Sarah Manager' },
      { name: 'taskTitle', description: 'Title of the task', sampleValue: 'Implement Tasks API' },
      { name: 'oldStatus', description: 'Previous status', sampleValue: 'To Do' },
      { name: 'newStatus', description: 'New status', sampleValue: 'In Progress' },
      { name: 'link', description: 'Direct URL to view the task', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Task Completed',
    slug: 'task-completed',
    key: 'task_completed',
    categorySlug: 'issues-tasks',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Task completed: {{taskTitle}}',
    inAppMessage: '{{actorName}} marked task "{{taskTitle}}" as completed.',
    emailBody:
      'Hello {{recipientName}},\n\nTask "{{taskTitle}}" in project "{{projectName}}" has been marked as completed by {{actorName}}.\n\nView task: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of the task creator or watcher', sampleValue: 'Sarah Manager' },
      { name: 'actorName', description: 'Name of the user who completed the task', sampleValue: 'Alex Developer' },
      { name: 'taskTitle', description: 'Title of the completed task', sampleValue: 'Implement Tasks API' },
      { name: 'projectName', description: 'Project name', sampleValue: 'ZoroFlow Core' },
      { name: 'link', description: 'Direct URL to view the task', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // COMMENTS & MENTIONS TEMPLATES
  // ----------------------------------------------------
  {
    name: 'User Mentioned',
    slug: 'user-mentioned',
    key: 'mention',
    categorySlug: 'comments-mentions',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: '{{actorName}} mentioned you in a comment',
    inAppMessage: '{{actorName}} mentioned you in "{{contextTitle}}": "{{commentSnippet}}"',
    emailBody:
      'Hello {{recipientName}},\n\n{{actorName}} mentioned you in a comment on "{{contextTitle}}":\n\n"{{commentSnippet}}"\n\nView discussion: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of the mentioned user', sampleValue: 'Alex Developer' },
      { name: 'actorName', description: 'Name of the author who mentioned you', sampleValue: 'Sarah Manager' },
      { name: 'contextTitle', description: 'Title of the task or record being discussed', sampleValue: 'Implement Tasks API' },
      { name: 'commentSnippet', description: 'Excerpt of the comment text', sampleValue: 'Please verify the scoped access hooks' },
      { name: 'link', description: 'Direct URL to the comment or thread', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Comment Reply',
    slug: 'comment-reply',
    key: 'comment_reply',
    categorySlug: 'comments-mentions',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'New reply to your comment',
    inAppMessage: '{{actorName}} replied to your comment on "{{contextTitle}}".',
    emailBody:
      'Hello {{recipientName}},\n\n{{actorName}} replied to your comment on "{{contextTitle}}":\n\n"{{commentSnippet}}"\n\nView reply: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Author of the parent comment', sampleValue: 'Sarah Manager' },
      { name: 'actorName', description: 'User replying to your comment', sampleValue: 'Alex Developer' },
      { name: 'contextTitle', description: 'Title of the discussed item', sampleValue: 'Implement Tasks API' },
      { name: 'commentSnippet', description: 'Excerpt of the reply comment', sampleValue: 'Working on that right now' },
      { name: 'link', description: 'Direct URL to the thread', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // PROJECTS TEMPLATES
  // ----------------------------------------------------
  {
    name: 'Project Invitation',
    slug: 'project-invitation',
    key: 'project_invitation',
    categorySlug: 'projects',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'You were added to project: {{projectName}}',
    inAppMessage: '{{actorName}} added you to the project "{{projectName}}" as {{roleName}}.',
    emailBody:
      'Hello {{recipientName}},\n\nYou have been added to the project "{{projectName}}" by {{actorName}} with role "{{roleName}}".\n\nAccess project: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of the invited member', sampleValue: 'Alex Developer' },
      { name: 'actorName', description: 'Project manager or admin inviting member', sampleValue: 'Sarah Manager' },
      { name: 'projectName', description: 'Name of the project', sampleValue: 'ZoroFlow Core' },
      { name: 'roleName', description: 'Assigned project role', sampleValue: 'Developer' },
      { name: 'link', description: 'Direct URL to project workspace', sampleValue: '/admin/collections/projects/456' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Project Updated',
    slug: 'project-updated',
    key: 'project_updated',
    categorySlug: 'projects',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Project updated: {{projectName}}',
    inAppMessage: 'Project "{{projectName}}" status is now {{status}}.',
    emailBody:
      'Hello {{recipientName}},\n\nProject "{{projectName}}" has been updated.\nStatus: {{status}}\nUpdated by: {{actorName}}\n\nView project: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of project team member', sampleValue: 'Alex Developer' },
      { name: 'projectName', description: 'Name of the project', sampleValue: 'ZoroFlow Core' },
      { name: 'status', description: 'New project status', sampleValue: 'Active' },
      { name: 'actorName', description: 'User who modified project', sampleValue: 'Sarah Manager' },
      { name: 'link', description: 'Direct URL to project workspace', sampleValue: '/admin/collections/projects/456' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Team Membership Changed',
    slug: 'team-membership-changed',
    key: 'team_membership',
    categorySlug: 'projects',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Team membership update: {{teamName}}',
    inAppMessage: '{{actorName}} updated your membership in team "{{teamName}}".',
    emailBody:
      'Hello {{recipientName}},\n\nYour membership or role in team "{{teamName}}" was updated by {{actorName}}.\n\nView team: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of the user or manager', sampleValue: 'Alex Developer' },
      { name: 'actorName', description: 'Administrator or manager making the change', sampleValue: 'System Admin' },
      { name: 'teamName', description: 'Name of the team', sampleValue: 'Engineering' },
      { name: 'link', description: 'Direct URL to team details', sampleValue: '/admin/collections/teams/1' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Team Updated',
    slug: 'team-updated',
    key: 'team_updated',
    categorySlug: 'projects',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Team updated: {{teamName}}',
    inAppMessage: 'Team "{{teamName}}" status is now {{status}}.',
    emailBody:
      'Hello {{recipientName}},\n\nTeam "{{teamName}}" has been updated.\nStatus: {{status}}\nUpdated by: {{actorName}}\n\nView team: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Name of team member or manager', sampleValue: 'Alex Developer' },
      { name: 'teamName', description: 'Name of the team', sampleValue: 'Engineering' },
      { name: 'status', description: 'Updated team status', sampleValue: 'active' },
      { name: 'actorName', description: 'Administrator who modified the team', sampleValue: 'System Admin' },
      { name: 'link', description: 'Direct URL to team details', sampleValue: '/admin/collections/teams/1' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // DEADLINES & REMINDERS TEMPLATES
  // ----------------------------------------------------
  {
    name: 'Due Date Reminder',
    slug: 'due-date-reminder',
    key: 'due_date_reminder',
    categorySlug: 'deadlines-reminders',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Reminder: {{taskTitle}} is due soon',
    inAppMessage: 'Task "{{taskTitle}}" is due on {{dueDate}}.',
    emailBody:
      'Hello {{recipientName}},\n\nThis is a reminder that task "{{taskTitle}}" is due on {{dueDate}}.\nProject: {{projectName}}\nPriority: {{priority}}\n\nView task: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Task assignee', sampleValue: 'Alex Developer' },
      { name: 'taskTitle', description: 'Task title', sampleValue: 'Implement Tasks API' },
      { name: 'dueDate', description: 'Task deadline date', sampleValue: 'Nov 30, 2026' },
      { name: 'projectName', description: 'Project name', sampleValue: 'ZoroFlow Core' },
      { name: 'priority', description: 'Priority level', sampleValue: 'Urgent' },
      { name: 'link', description: 'Direct URL to task', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Task Overdue Alert',
    slug: 'task-overdue-alert',
    key: 'overdue_reminder',
    categorySlug: 'deadlines-reminders',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Urgent: {{taskTitle}} is overdue',
    inAppMessage: 'Task "{{taskTitle}}" was due on {{dueDate}} and is currently overdue.',
    emailBody:
      'Hello {{recipientName}},\n\nTask "{{taskTitle}}" in project "{{projectName}}" was due on {{dueDate}} and is now overdue.\n\nPlease review and update: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Task assignee or manager', sampleValue: 'Alex Developer' },
      { name: 'taskTitle', description: 'Task title', sampleValue: 'Implement Tasks API' },
      { name: 'dueDate', description: 'Due date passed', sampleValue: 'Nov 15, 2026' },
      { name: 'projectName', description: 'Project name', sampleValue: 'ZoroFlow Core' },
      { name: 'link', description: 'Direct URL to task', sampleValue: '/admin/collections/tasks/123' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // APPROVALS TEMPLATES
  // ----------------------------------------------------
  {
    name: 'Approval Requested',
    slug: 'approval-requested',
    key: 'approval_requested',
    categorySlug: 'approvals',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Approval requested: {{itemTitle}}',
    inAppMessage: '{{actorName}} requested your approval for "{{itemTitle}}".',
    emailBody:
      'Hello {{recipientName}},\n\n{{actorName}} has requested your review and approval for "{{itemTitle}}".\n\nReview request: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Approver name', sampleValue: 'Sarah Manager' },
      { name: 'actorName', description: 'Requestor name', sampleValue: 'Alex Developer' },
      { name: 'itemTitle', description: 'Title of the request', sampleValue: 'Q4 Budget Release' },
      { name: 'link', description: 'Direct link to review request', sampleValue: '/admin/collections/approvals/789' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Approval Decision',
    slug: 'approval-decision',
    key: 'approval_decision',
    categorySlug: 'approvals',
    type: 'preference',
    channels: ['inApp', 'email'],
    subject: 'Approval {{decision}}: {{itemTitle}}',
    inAppMessage: 'Your request for "{{itemTitle}}" was {{decision}} by {{actorName}}.',
    emailBody:
      'Hello {{recipientName}},\n\nYour approval request for "{{itemTitle}}" has been {{decision}} by {{actorName}}.\nNotes: {{decisionNotes}}\n\nView details: {{link}}',
    variables: [
      { name: 'recipientName', description: 'Request submitter name', sampleValue: 'Alex Developer' },
      { name: 'actorName', description: 'Approver name', sampleValue: 'Sarah Manager' },
      { name: 'itemTitle', description: 'Title of requested item', sampleValue: 'Q4 Budget Release' },
      { name: 'decision', description: 'Outcome (approved / rejected)', sampleValue: 'approved' },
      { name: 'decisionNotes', description: 'Notes or feedback from approver', sampleValue: 'Approved as per roadmap goals' },
      { name: 'link', description: 'Direct URL to view request', sampleValue: '/admin/collections/approvals/789' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // ACCOUNT & SECURITY TEMPLATES (SYSTEM)
  // ----------------------------------------------------
  {
    name: 'New Device Login Alert',
    slug: 'new-device-login-alert',
    key: 'login_alerts',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Security Alert: New login from {{device}} in {{location}}',
    inAppMessage: 'A new sign-in was detected on your account from {{device}} (IP: {{ipAddress}}) at {{timestamp}}.',
    emailBody:
      'Hello {{recipientName}},\n\nWe detected a sign-in to your ZoroFlow account from a new device or location:\n- Device / Browser: {{device}}\n- IP Address: {{ipAddress}}\n- Location: {{location}}\n- Time: {{timestamp}}\n\nIf this was not you, please secure your account immediately: {{securityUrl}}',
    variables: [
      { name: 'recipientName', description: 'Account holder name', sampleValue: 'Alex Developer' },
      { name: 'device', description: 'Browser and operating system', sampleValue: 'Chrome on macOS' },
      { name: 'ipAddress', description: 'Client IP address', sampleValue: '192.168.1.1' },
      { name: 'location', description: 'Approximate geolocation', sampleValue: 'San Francisco, CA' },
      { name: 'timestamp', description: 'Sign-in time', sampleValue: 'Nov 18, 2026, 12:00 PM' },
      { name: 'securityUrl', description: 'Direct URL to change password / review active sessions', sampleValue: '/admin/account/security' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Password Changed',
    slug: 'password-changed',
    key: 'password_changes',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Security Alert: Your password has been changed',
    inAppMessage: 'Your account password was successfully updated at {{timestamp}}.',
    emailBody:
      'Hello {{recipientName}},\n\nYour ZoroFlow account password was changed at {{timestamp}}.\n\nIf you did not make this change, please contact your workspace administrator immediately: {{securityUrl}}',
    variables: [
      { name: 'recipientName', description: 'Account holder name', sampleValue: 'Alex Developer' },
      { name: 'timestamp', description: 'Change timestamp', sampleValue: 'Nov 18, 2026, 12:00 PM' },
      { name: 'securityUrl', description: 'Security recovery URL', sampleValue: '/admin/account/security' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Welcome & User Invitation',
    slug: 'auth-welcome',
    key: 'auth_welcome',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Welcome to ZoroFlow, {{recipientName}}!',
    inAppMessage: 'Welcome to ZoroFlow! Your account has been created by {{adminName}}.',
    emailBody:
      'Hello {{recipientName}},\n\nWelcome to ZoroFlow! Your workspace account has been created by {{adminName}}.\n\nUsername: {{email}}\nTemporary Password: {{temporaryPassword}}\n\nPlease sign in and set your new password:\n{{loginUrl}}\n\nThis invitation link expires in {{expiresIn}}.\n\nBest regards,\nThe ZoroFlow Team',
    variables: [
      { name: 'recipientName', description: 'Name of the new user', sampleValue: 'Jane Doe' },
      { name: 'adminName', description: 'Administrator who invited the user', sampleValue: 'Admin User' },
      { name: 'email', description: "User's registered email address", sampleValue: 'jane@example.com' },
      { name: 'temporaryPassword', description: 'Temporary one-time password', sampleValue: 'TempPass#2026' },
      { name: 'loginUrl', description: 'Sign-in / onboarding URL', sampleValue: '/login' },
      { name: 'expiresIn', description: 'Invitation validity period', sampleValue: '48 hours' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Password Reset Request',
    slug: 'auth-password-reset',
    key: 'auth_password_reset',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Reset your ZoroFlow password',
    inAppMessage: 'A password reset request was initiated for your account at {{timestamp}}.',
    emailBody:
      'Hello {{recipientName}},\n\nWe received a request to reset the password for your ZoroFlow account ({{email}}).\n\nClick the link below to choose a new password:\n{{resetUrl}}\n\nThis reset link is valid for {{expiresIn}}. If you did not request a password reset, you can safely ignore this email.\n\nSecurity details:\n- Time: {{timestamp}}\n- IP Address: {{ipAddress}}\n- Device: {{device}}\n\nBest regards,\nZoroFlow Security Team',
    variables: [
      { name: 'recipientName', description: 'Name of the user', sampleValue: 'Jane Doe' },
      { name: 'email', description: "User's registered email address", sampleValue: 'jane@example.com' },
      { name: 'resetUrl', description: 'Password reset link', sampleValue: '/reset-password?token=abc' },
      { name: 'expiresIn', description: 'Token expiry duration', sampleValue: '1 hour' },
      { name: 'ipAddress', description: 'Requesting IP address', sampleValue: '192.168.1.1' },
      { name: 'timestamp', description: 'Time of the request', sampleValue: 'Nov 18, 2026, 12:00 PM' },
      { name: 'device', description: 'Device / browser user agent', sampleValue: 'Chrome on macOS' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Email Address Verification',
    slug: 'auth-verify-email',
    key: 'auth_verify_email',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Verify your email address for ZoroFlow',
    inAppMessage: 'Please verify your email address ({{email}}) to activate all workspace features.',
    emailBody:
      'Hello {{recipientName}},\n\nPlease verify your email address to complete your ZoroFlow registration:\n{{verifyUrl}}\n\nThis link will expire in {{expiresIn}}.\n\nIf you did not sign up for ZoroFlow, please ignore this email.\n\nBest regards,\nThe ZoroFlow Team',
    variables: [
      { name: 'recipientName', description: 'Name of the user', sampleValue: 'Jane Doe' },
      { name: 'email', description: 'Email address to verify', sampleValue: 'jane@example.com' },
      { name: 'verifyUrl', description: 'Verification link', sampleValue: '/verify-email?token=xyz' },
      { name: 'expiresIn', description: 'Token expiration time', sampleValue: '24 hours' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Two-Factor Authentication Code',
    slug: 'auth-mfa-code',
    key: 'auth_mfa_code',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Your ZoroFlow verification code: {{otpCode}}',
    inAppMessage: 'A verification code was requested for sign-in at {{timestamp}}. Code: {{otpCode}}',
    emailBody:
      'Hello {{recipientName}},\n\nYour one-time verification code for ZoroFlow sign-in is:\n\n  {{otpCode}}\n\nThis code expires in {{expiresIn}}. Never share this code with anyone.\n\nSign-in details:\n- Time: {{timestamp}}\n- IP Address: {{ipAddress}}\n- Device: {{device}}\n\nIf you did not attempt to sign in, please secure your account immediately: {{securityUrl}}',
    variables: [
      { name: 'recipientName', description: 'Name of the user', sampleValue: 'Jane Doe' },
      { name: 'otpCode', description: 'Numeric OTP / MFA code', sampleValue: '482910' },
      { name: 'expiresIn', description: 'Code validity duration', sampleValue: '10 minutes' },
      { name: 'timestamp', description: 'Timestamp of sign-in attempt', sampleValue: 'Nov 18, 2026, 12:00 PM' },
      { name: 'ipAddress', description: 'IP address of sign-in attempt', sampleValue: '192.168.1.1' },
      { name: 'device', description: 'Device of sign-in attempt', sampleValue: 'Chrome on macOS' },
      { name: 'securityUrl', description: 'Security settings URL', sampleValue: '/admin/account/security' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Account Locked Alert',
    slug: 'auth-account-locked',
    key: 'auth_account_locked',
    categorySlug: 'account-security',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Security Alert: ZoroFlow account locked',
    inAppMessage: 'Your account was temporarily locked due to {{failedAttempts}} consecutive failed login attempts.',
    emailBody:
      'Hello {{recipientName}},\n\nYour ZoroFlow account has been temporarily locked following {{failedAttempts}} consecutive failed sign-in attempts.\n\nIncident details:\n- Time: {{timestamp}}\n- IP Address: {{ipAddress}}\n- Device: {{device}}\n\nTo unlock your account, click here: {{unlockUrl}}\nOr contact your workspace administrator at {{supportEmail}}.\n\nBest regards,\nZoroFlow Security Team',
    variables: [
      { name: 'recipientName', description: 'Name of the user', sampleValue: 'Jane Doe' },
      { name: 'failedAttempts', description: 'Number of failed attempts', sampleValue: '5' },
      { name: 'ipAddress', description: 'IP address of attempts', sampleValue: '192.168.1.1' },
      { name: 'timestamp', description: 'Timestamp of lock', sampleValue: 'Nov 18, 2026, 12:00 PM' },
      { name: 'device', description: 'Device used during attempts', sampleValue: 'Firefox on Linux' },
      { name: 'unlockUrl', description: 'Account unlock / recovery link', sampleValue: '/unlock-account?token=123' },
      { name: 'supportEmail', description: 'Helpdesk / admin contact email', sampleValue: 'security@zoroflow.com' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // SYSTEM & INFRASTRUCTURE TEMPLATES (SYSTEM)
  // ----------------------------------------------------
  {
    name: 'System Alert',
    slug: 'system-alert',
    key: 'system_alert',
    categorySlug: 'system-infrastructure',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'System Notice: {{alertTitle}}',
    inAppMessage: 'System alert [{{severity}}]: {{alertMessage}}',
    emailBody:
      'Notice for all ZoroFlow users:\n\nSeverity: {{severity}}\nDetails: {{alertMessage}}\nScheduled Time / Event: {{timestamp}}\n\nStatus updates: {{statusUrl}}',
    variables: [
      { name: 'recipientName', description: 'Recipient user name', sampleValue: 'Alex Developer' },
      { name: 'alertTitle', description: 'Headline summary of notice', sampleValue: 'Database Optimization' },
      { name: 'severity', description: 'Alert level (info, warning, critical)', sampleValue: 'warning' },
      { name: 'alertMessage', description: 'Detailed diagnostic or operational message', sampleValue: 'System performance degradation detected.' },
      { name: 'timestamp', description: 'Timestamp of event', sampleValue: 'Nov 18, 2026, 12:00 PM' },
      { name: 'statusUrl', description: 'Platform health status URL', sampleValue: 'https://status.zoroflow.com' },
    ],
    isSystem: true,
    status: 'active',
  },
  {
    name: 'Scheduled Maintenance',
    slug: 'scheduled-maintenance',
    key: 'maintenance',
    categorySlug: 'system-infrastructure',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Maintenance Notice: Platform maintenance on {{maintenanceDate}}',
    inAppMessage: 'Scheduled maintenance window will occur on {{maintenanceDate}} for approximately {{duration}}.',
    emailBody:
      'Hello {{recipientName}},\n\nZoroFlow will undergo scheduled maintenance on {{maintenanceDate}} from {{startTime}} to {{endTime}} (approx. {{duration}}).\n\nService impact: {{impactDetails}}\n\nFor questions, contact support: {{supportUrl}}',
    variables: [
      { name: 'recipientName', description: 'Recipient user name', sampleValue: 'Alex Developer' },
      { name: 'maintenanceDate', description: 'Date of scheduled maintenance', sampleValue: 'Nov 25, 2026' },
      { name: 'startTime', description: 'Window start time', sampleValue: '02:00 UTC' },
      { name: 'endTime', description: 'Window end time', sampleValue: '04:00 UTC' },
      { name: 'duration', description: 'Estimated downtime', sampleValue: '2 hours' },
      { name: 'impactDetails', description: 'Expected impact on services', sampleValue: 'Read-only access during database upgrade' },
      { name: 'supportUrl', description: 'Support contact link', sampleValue: '/help/support' },
    ],
    isSystem: true,
    status: 'active',
  },

  // ----------------------------------------------------
  // BILLING & PAYMENTS TEMPLATES (SYSTEM)
  // ----------------------------------------------------
  {
    name: 'Invoice Generated',
    slug: 'invoice-generated',
    key: 'invoice_generated',
    categorySlug: 'billing-payments',
    type: 'system',
    channels: ['inApp', 'email'],
    subject: 'Invoice #{{invoiceNumber}} is ready',
    inAppMessage: 'A new invoice #{{invoiceNumber}} for {{amount}} has been generated.',
    emailBody:
      'Hello {{recipientName}},\n\nYour invoice #{{invoiceNumber}} for {{amount}} is ready.\nDue Date: {{dueDate}}\n\nView and download invoice: {{invoiceUrl}}',
    variables: [
      { name: 'recipientName', description: 'Billing contact name', sampleValue: 'Finance Manager' },
      { name: 'invoiceNumber', description: 'Invoice reference ID', sampleValue: 'INV-2026-001' },
      { name: 'amount', description: 'Invoice total with currency', sampleValue: '$499.00 USD' },
      { name: 'dueDate', description: 'Payment due date', sampleValue: 'Dec 01, 2026' },
      { name: 'invoiceUrl', description: 'Link to view/pay invoice', sampleValue: '/billing/invoices/INV-2026-001' },
    ],
    isSystem: true,
    status: 'active',
  },
]

export async function seedNotificationTemplates(
  payload: Payload,
  categoryDocs: Record<string, string | number>
): Promise<Record<string, string | number>> {
  const templateDocs: Record<string, string | number> = {}

  for (const template of DEFAULT_NOTIFICATION_TEMPLATES) {
    const categoryId = categoryDocs[template.categorySlug]
    if (!categoryId) {
      console.warn(`Category slug "${template.categorySlug}" not found for template "${template.slug}"`)
      continue
    }

    const existing = await payload.find({
      collection: 'notification-templates',
      where: {
        slug: {
          equals: template.slug,
        },
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
    })

    if (existing.docs.length > 0) {
      const doc = existing.docs[0]
      templateDocs[template.slug] = doc.id
      if (template.key) {
        templateDocs[template.key] = doc.id
      }

      // Update editable metadata while key remains read-only
      await payload.update({
        collection: 'notification-templates',
        id: doc.id,
        data: {
          name: template.name,
          category: categoryId as any,
          type: template.type,
          channels: template.channels,
          subject: template.subject,
          inAppMessage: template.inAppMessage,
          emailBody: template.emailBody,
          variables: template.variables,
          isSystem: template.isSystem,
          status: template.status,
        },
        overrideAccess: true,
      })
    } else {
      const created = await payload.create({
        collection: 'notification-templates',
        data: {
          name: template.name,
          slug: template.slug,
          key: template.key,
          category: categoryId as any,
          type: template.type,
          channels: template.channels,
          subject: template.subject,
          inAppMessage: template.inAppMessage,
          emailBody: template.emailBody,
          variables: template.variables,
          isSystem: template.isSystem,
          status: template.status,
        },
        overrideAccess: true,
      })
      templateDocs[template.slug] = created.id
      if (template.key) {
        templateDocs[template.key] = created.id
      }
    }
  }

  return templateDocs
}
