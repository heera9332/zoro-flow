import type { GlobalConfig } from 'payload'
import { logAuditEvent } from '@/services/auditService'
import { clampRadiusPx, normalizeHexColor } from './feature'

export const appAppearanceHooks: NonNullable<GlobalConfig['hooks']> = {
  beforeValidate: [
    ({ data }) => {
      if (!data || typeof data !== 'object') return data

      return {
        ...data,
        ...(Object.prototype.hasOwnProperty.call(data, 'primaryColor')
          ? { primaryColor: normalizeHexColor(data.primaryColor, 'Primary / Accent Color') }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(data, 'lightBackground')
          ? {
              lightBackground: normalizeHexColor(
                data.lightBackground,
                'Background Color (Light Mode)',
              ),
            }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(data, 'lightSurface')
          ? {
              lightSurface: normalizeHexColor(
                data.lightSurface,
                'Sidebar & Card Surface (Light Mode)',
              ),
            }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(data, 'darkBackground')
          ? {
              darkBackground: normalizeHexColor(
                data.darkBackground,
                'Background Color (Dark Mode)',
              ),
            }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(data, 'darkSurface')
          ? {
              darkSurface: normalizeHexColor(
                data.darkSurface,
                'Sidebar & Card Surface (Dark Mode)',
              ),
            }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(data, 'customRadiusPx')
          ? { customRadiusPx: clampRadiusPx(data.customRadiusPx) }
          : {}),
      }
    },
  ],
  afterChange: [
    ({ doc, req }) => {
      void logAuditEvent({
        req,
        action: 'settings.app_appearance_update',
        module: 'settings',
        resourceId: 'app-appearance',
        details: {
          primaryColor: doc?.primaryColor || null,
          lightBackground: doc?.lightBackground || null,
          lightSurface: doc?.lightSurface || null,
          darkBackground: doc?.darkBackground || null,
          darkSurface: doc?.darkSurface || null,
          radiusPreset: doc?.radiusPreset || 'subtle',
          customRadiusPx: doc?.customRadiusPx ?? null,
        },
      })
    },
  ],
}
