/**
 * Guards system roles against deletion or slug/flag tampering.
 */
export function guardSystemRoleUpdate(
  data: Record<string, unknown>,
  originalDoc?: { isSystem?: boolean | null; slug?: string | null }
): Record<string, unknown> {
  if (originalDoc?.isSystem) {
    if (data.isSystem === false) {
      data.isSystem = true
    }
    if (data.slug && data.slug !== originalDoc.slug) {
      throw new Error('System role slugs cannot be modified')
    }
  }
  return data
}
