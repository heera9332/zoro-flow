import type { TaskConfig } from 'payload'
import type { User } from '@/payload-types'
import {
  isNotificationEnabled,
  renderNotificationTemplate,
  type NotificationType,
} from '@/services/notificationService'

const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  task_assigned: 'Task Assigned',
  task_status_changed: 'Task Status Changed',
  mention: 'Mention',
  task_completed: 'Task Completed',
  comment_reply: 'Comment Reply',
  due_date_reminder: 'Due Date Reminder',
  project_invitation: 'Project Invitation',
  project_updated: 'Project Updated',
  team_membership: 'Team Membership',
  team_updated: 'Team Updated',
  new_joinee: 'New Joinee',
  system: 'System Notice',
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function resolveNotificationUrl(rawLink?: string | null, origin?: string | null): string | null {
  if (!rawLink || !rawLink.trim()) return null
  const trimmed = rawLink.trim()

  if (trimmed.startsWith('/')) {
    const base = (origin || process.env.SITE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '')
    return `${base}${trimmed}`
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
  } catch {
    return null
  }

  return null
}

function textToHtmlParagraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((para) => `<p style="margin:0 0 12px;">${escapeHtml(para).replace(/\n/g, '<br />')}</p>`)
    .join('')
}

function buildNotificationEmailContent({
  type,
  title,
  message,
  recipientName,
  actionUrl,
}: {
  type: NotificationType
  title: string
  message?: string | null
  recipientName?: string | null
  actionUrl: string | null
}): { subject: string; html: string; text: string } {
  const typeLabel = NOTIFICATION_TYPE_LABELS[type] || 'Notification'
  const greetingName = recipientName?.trim() || 'there'
  const safeTitle = escapeHtml(title)
  const safeTypeLabel = escapeHtml(typeLabel)
  const safeGreeting = escapeHtml(greetingName)

  const messageBlock = message?.trim()
    ? `<div style="margin:12px 0 18px;color:#3f3f46;font-size:14px;">${textToHtmlParagraphs(message.trim())}</div>`
    : ''

  const ctaBlock = actionUrl
    ? `<p style="margin:24px 0 16px;">
        <a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:10px 18px;background:#18181b;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">
          View in ZoroFlow
        </a>
      </p>
      <p style="font-size:12px;color:#71717a;word-break:break-all;">Or open this link: <a href="${escapeHtml(actionUrl)}">${escapeHtml(actionUrl)}</a></p>`
    : ''

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#18181b;line-height:1.5;">
      <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#52525b;margin:0 0 8px;">${safeTypeLabel}</p>
      <h2 style="margin:0 0 14px;font-size:20px;">${safeTitle}</h2>
      <p style="margin:0 0 12px;">Hello ${safeGreeting},</p>
      ${messageBlock}
      ${ctaBlock}
      <hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0 12px;" />
      <p style="font-size:12px;color:#71717a;margin:0;">You received this notification from ZoroFlow. You can manage email preferences in your profile.</p>
    </div>
  `

  const textParts = [`${typeLabel}: ${title}`, `Hello ${greetingName},`]
  if (message?.trim()) {
    textParts.push(message.trim())
  }
  if (actionUrl) {
    textParts.push(`View in ZoroFlow: ${actionUrl}`)
  }

  return {
    subject: title,
    html,
    text: textParts.join('\n\n'),
  }
}

export const sendNotificationEmailTask: TaskConfig<'sendNotificationEmail'> = {
  slug: 'sendNotificationEmail',
  label: 'Send Notification Email',
  retries: 0,
  inputSchema: [
    { name: 'recipientId', type: 'text', required: true },
    { name: 'recipientEmail', type: 'text' },
    { name: 'recipientName', type: 'text' },
    { name: 'type', type: 'text', required: true },
    { name: 'title', type: 'text', required: true },
    { name: 'message', type: 'text' },
    { name: 'link', type: 'text' },
    { name: 'templateId', type: 'text' },
    { name: 'notificationId', type: 'text' },
    { name: 'origin', type: 'text' },
  ],
  outputSchema: [
    { name: 'status', type: 'text', required: true },
    { name: 'recipientEmail', type: 'text' },
    { name: 'reason', type: 'text' },
  ],
  handler: async ({ input, req }) => {
    const type = input.type as NotificationType

    // Re-check recipient user so inactive accounts or newly disabled email prefs are honored
    let recipientUser: User | null = null

    try {
      const numericId = Number(input.recipientId)
      const lookupId = !Number.isNaN(numericId) && String(numericId) === input.recipientId.trim()
        ? numericId
        : input.recipientId

      recipientUser = await req.payload.findByID({
        collection: 'users',
        id: lookupId,
        depth: 0,
        overrideAccess: true,
        req,
      })
    } catch {
      recipientUser = null
    }

    if (!recipientUser) {
      return {
        output: {
          status: 'skipped',
          recipientEmail: input.recipientEmail || undefined,
          reason: 'Recipient user not found',
        },
      }
    }

    if (recipientUser.status && recipientUser.status !== 'active') {
      return {
        output: {
          status: 'skipped',
          recipientEmail: recipientUser.email || undefined,
          reason: 'Recipient user is not active',
        },
      }
    }

    if (!isNotificationEnabled(recipientUser, type, 'email')) {
      return {
        output: {
          status: 'skipped',
          recipientEmail: recipientUser.email || undefined,
          reason: 'Email notifications disabled by user preference',
        },
      }
    }

    const toEmail = recipientUser.email?.trim() || input.recipientEmail?.trim()
    if (!toEmail) {
      return {
        output: {
          status: 'skipped',
          reason: 'Recipient has no email address',
        },
      }
    }

    if (!req.payload.email) {
      return {
        output: {
          status: 'not_configured',
          recipientEmail: toEmail,
          reason: 'Email adapter is not configured',
        },
      }
    }

    const recipientName = recipientUser.displayName || input.recipientName || toEmail
    const actionUrl = resolveNotificationUrl(input.link, input.origin)

    let subject = input.title
    let bodyMessage = input.message

    if (input.templateId) {
      try {
        const numericTemplateId = Number(input.templateId)
        const tplId =
          !Number.isNaN(numericTemplateId) && String(numericTemplateId) === input.templateId.trim()
            ? numericTemplateId
            : input.templateId

        const template = await req.payload.findByID({
          collection: 'notification-templates',
          id: tplId,
          depth: 0,
          overrideAccess: true,
          req,
        })

        const supportsEmail =
          Array.isArray(template?.channels) && template.channels.includes('email')
        if (template && template.status === 'active' && supportsEmail) {
          const vars = {
            recipientName,
            title: input.title,
            message: input.message || '',
            link: actionUrl || input.link || '',
          }
          if (template.subject) {
            subject = renderNotificationTemplate(template.subject, vars) || input.title
          }
          if (template.emailBody) {
            bodyMessage = renderNotificationTemplate(template.emailBody, vars)
          }
        }
      } catch {
        // Fallback to direct notification title/message if template lookup fails
      }
    }

    const emailContent = buildNotificationEmailContent({
      type,
      title: subject,
      message: bodyMessage,
      recipientName,
      actionUrl,
    })

    try {
      await req.payload.sendEmail({
        to: toEmail,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
      })

      return {
        output: {
          status: 'sent',
          recipientEmail: toEmail,
        },
      }
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Failed to send notification email'
      req.payload.logger?.warn?.(
        `Failed to send notification email to ${toEmail} (notification ${input.notificationId || 'email-only'}): ${errMsg}`
      )
      throw error
    }
  },
}
