import type { Payload } from 'payload'
import { type AppAppearanceConfig, sanitizeAppAppearance } from './feature'

/**
 * Loads the system-level appearance config safely for rendering CSS variables.
 * Never returns sensitive settings or throws during build/migration bootstrap.
 */
export async function loadAppAppearanceSafe(payload?: Payload): Promise<AppAppearanceConfig> {
  if (!payload) {
    return sanitizeAppAppearance(null)
  }

  try {
    const doc = await payload.findGlobal({
      slug: 'app-appearance',
      depth: 0,
      overrideAccess: true,
    })
    return sanitizeAppAppearance(doc as Partial<AppAppearanceConfig>)
  } catch {
    return sanitizeAppAppearance(null)
  }
}
