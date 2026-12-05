/**
 * Converts a display string into a URL-safe kebab-case slug.
 */
export function slugifyValue(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Populates `data.slug` from `data[sourceField]` when `slug` is missing.
 */
export function applyAutoSlug(data: Record<string, unknown>, sourceField: string): void {
  const sourceValue = data[sourceField]
  if (typeof sourceValue === 'string' && sourceValue && !data.slug) {
    data.slug = slugifyValue(sourceValue)
  }
}
