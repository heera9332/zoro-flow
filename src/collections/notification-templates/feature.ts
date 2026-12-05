export interface TemplateVariableDef {
  name: string
  description?: string
  sampleValue?: string
}

/**
 * Enforces immutability of system template flags/keys/variables and validates `{{placeholder}}` tags.
 */
export function validateAndFormatNotificationTemplate({
  data,
  originalDoc,
  operation,
}: {
  data: Record<string, unknown>
  originalDoc?: Record<string, unknown>
  operation: 'create' | 'update'
}): Record<string, unknown> {
  if (operation === 'update' && originalDoc) {
    if ('key' in data && data.key !== originalDoc.key) {
      throw new Error('Notification template key is read-only and cannot be modified')
    }

    if (originalDoc.variables) {
      data.variables = originalDoc.variables
    }

    if (originalDoc.isSystem) {
      if (data.isSystem === false) {
        data.isSystem = true
      }
      if (data.slug && data.slug !== originalDoc.slug) {
        throw new Error('System notification template slugs cannot be modified')
      }
    }
  }

  const variablesList = (data.variables ||
    originalDoc?.variables ||
    []) as TemplateVariableDef[]

  if (variablesList.length > 0) {
    data.availablePlaceholders = variablesList
      .map(
        (v) =>
          `{{${v.name}}}${v.description ? ` — ${v.description}` : ''}${
            v.sampleValue ? ` (e.g. "${v.sampleValue}")` : ''
          }`
      )
      .join('\n')
  }

  const allowedVariableNames = new Set(variablesList.map((v) => v.name))
  const fieldsToCheck = [data.subject, data.inAppMessage, data.emailBody].filter(
    Boolean
  ) as string[]

  for (const text of fieldsToCheck) {
    const matches = text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)
    for (const match of matches) {
      const varName = match[1]
      if (!allowedVariableNames.has(varName)) {
        throw new Error(
          `Invalid placeholder "{{${varName}}}". Hardcoded placeholders for this template are: ${Array.from(
            allowedVariableNames
          )
            .map((n) => `{{${n}}}`)
            .join(', ')}`
        )
      }
    }
  }

  return data
}
