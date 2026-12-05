/**
 * Guards immutable key and system category flags/slugs on update.
 */
export function guardNotificationTemplateCategoryUpdate({
  data,
  originalDoc,
}: {
  data: Record<string, unknown>
  originalDoc: Record<string, unknown>
}): Record<string, unknown> {
  if ('key' in data && data.key !== originalDoc.key) {
    throw new Error('Notification template category key is read-only and cannot be modified')
  }

  if (originalDoc.isSystem) {
    if (data.isSystem === false) {
      data.isSystem = true
    }
    if (data.slug && data.slug !== originalDoc.slug) {
      throw new Error('System notification template category slugs cannot be modified')
    }
  }

  return data
}
