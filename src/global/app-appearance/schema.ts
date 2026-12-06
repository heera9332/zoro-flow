import type { GlobalConfig } from 'payload'
import { accessFor } from '@/access/rbac'
import { HEX_COLOR_REGEX, RADIUS_PRESET_OPTIONS } from './feature'

function validateOptionalHex(label: string) {
  return (value: unknown): true | string => {
    if (value === null || value === undefined || value === '') return true
    if (typeof value !== 'string' || !HEX_COLOR_REGEX.test(value.trim())) {
      return `${label} must be a 6-digit hex color such as #2563EB`
    }
    return true
  }
}

export const appAppearanceSchema: Omit<GlobalConfig, 'hooks'> = {
  slug: 'app-appearance',
  label: 'App Appearance',
  admin: {
    group: 'Settings',
    description:
      'System-wide appearance settings applied across ZoroFlow: accent color, light/dark backgrounds, sidebar/card surfaces, and corner radius.',
  },
  access: {
    read: accessFor('settings.view'),
    update: accessFor('settings.update'),
  },
  fields: [
    {
      name: 'appearancePreview',
      type: 'ui',
      admin: {
        components: {
          Field: '@/global/app-appearance/components/AppAppearancePreviewField#AppAppearancePreviewField',
        },
      },
    },
    {
      name: 'primaryColor',
      label: 'Primary / Accent Color',
      type: 'text',
      validate: validateOptionalHex('Primary / Accent Color'),
      admin: {
        description:
          'Brand accent color used for primary buttons, active navigation indicators, and highlights (leave blank for default).',
        components: {
          Field: '@/global/app-appearance/components/HexColorField#HexColorField',
        },
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'lightBackground',
          label: 'Background Color (Light Mode)',
          type: 'text',
          validate: validateOptionalHex('Background Color (Light Mode)'),
          admin: {
            width: '50%',
            description: 'Main page canvas background in light mode (e.g. #FFFFFF or #F8FAFC).',
            components: {
              Field: '@/global/app-appearance/components/HexColorField#HexColorField',
            },
          },
        },
        {
          name: 'lightSurface',
          label: 'Sidebar & Card Surface (Light Mode)',
          type: 'text',
          validate: validateOptionalHex('Sidebar & Card Surface (Light Mode)'),
          admin: {
            width: '50%',
            description: 'Sidebar and secondary panel surface in light mode (e.g. #F5F5F5 or #F1F5F9).',
            components: {
              Field: '@/global/app-appearance/components/HexColorField#HexColorField',
            },
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'darkBackground',
          label: 'Background Color (Dark Mode)',
          type: 'text',
          validate: validateOptionalHex('Background Color (Dark Mode)'),
          admin: {
            width: '50%',
            description: 'Main page canvas background in dark mode (e.g. #141414 or #0B1120).',
            components: {
              Field: '@/global/app-appearance/components/HexColorField#HexColorField',
            },
          },
        },
        {
          name: 'darkSurface',
          label: 'Sidebar & Card Surface (Dark Mode)',
          type: 'text',
          validate: validateOptionalHex('Sidebar & Card Surface (Dark Mode)'),
          admin: {
            width: '50%',
            description: 'Sidebar and secondary panel surface in dark mode (e.g. #222222 or #1E293B).',
            components: {
              Field: '@/global/app-appearance/components/HexColorField#HexColorField',
            },
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'radiusPreset',
          label: 'Corner Radius',
          type: 'select',
          required: true,
          defaultValue: 'subtle',
          options: RADIUS_PRESET_OPTIONS,
          admin: {
            width: '50%',
            description: 'Controls roundness of buttons, cards, inputs, modals, and sidebar items.',
          },
        },
        {
          name: 'customRadiusPx',
          label: 'Custom Radius (px)',
          type: 'number',
          min: 0,
          max: 24,
          defaultValue: 6,
          admin: {
            width: '50%',
            description: 'Medium corner radius in pixels (0–24px). Small and large scales derive automatically.',
            condition: (data) => data?.radiusPreset === 'custom',
          },
        },
      ],
    },
  ],
}
