import { APIError } from 'payload'

export type RadiusPreset = 'subtle' | 'sharp' | 'rounded' | 'pill' | 'custom'

export interface AppAppearanceConfig {
  primaryColor?: string | null
  lightBackground?: string | null
  lightSurface?: string | null
  darkBackground?: string | null
  darkSurface?: string | null
  radiusPreset?: RadiusPreset | null
  customRadiusPx?: number | null
}

export interface AppearancePreset {
  id: string
  label: string
  description: string
  values: Required<{
    primaryColor: string
    lightBackground: string
    lightSurface: string
    darkBackground: string
    darkSurface: string
    radiusPreset: RadiusPreset
    customRadiusPx: number
  }>
}

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/

export const COLOR_SWATCHES = [
  '#2563EB',
  '#4F46E5',
  '#7C3AED',
  '#0D9488',
  '#16A34A',
  '#D97706',
  '#DC2626',
  '#0F172A',
] as const

export const APPEARANCE_PRESETS: AppearancePreset[] = [
  {
    id: 'default',
    label: 'Default Neutral',
    description: 'Zoro Flow clean monochrome palette with subtle corners',
    values: {
      primaryColor: '',
      lightBackground: '',
      lightSurface: '',
      darkBackground: '',
      darkSurface: '',
      radiusPreset: 'subtle',
      customRadiusPx: 6,
    },
  },
  {
    id: 'ocean-blue',
    label: 'Ocean Blue',
    description: 'Crisp blue accent on cool slate surfaces',
    values: {
      primaryColor: '#2563EB',
      lightBackground: '#FFFFFF',
      lightSurface: '#F1F5F9',
      darkBackground: '#0B1120',
      darkSurface: '#1E293B',
      radiusPreset: 'rounded',
      customRadiusPx: 8,
    },
  },
  {
    id: 'emerald-mint',
    label: 'Emerald Workspace',
    description: 'Fresh emerald accent with balanced contrast',
    values: {
      primaryColor: '#059669',
      lightBackground: '#FFFFFF',
      lightSurface: '#F3F7F5',
      darkBackground: '#0C1412',
      darkSurface: '#182622',
      radiusPreset: 'rounded',
      customRadiusPx: 8,
    },
  },
  {
    id: 'royal-violet',
    label: 'Modern Violet',
    description: 'Soft pill corners with indigo-violet highlights',
    values: {
      primaryColor: '#6D28D9',
      lightBackground: '#FCFCFF',
      lightSurface: '#F4F3FA',
      darkBackground: '#12101B',
      darkSurface: '#1E1B2E',
      radiusPreset: 'pill',
      customRadiusPx: 14,
    },
  },
  {
    id: 'precision-sharp',
    label: 'Precision Sharp',
    description: 'Zero-radius editorial layout with amber accent',
    values: {
      primaryColor: '#D97706',
      lightBackground: '#FFFDF9',
      lightSurface: '#F6F3EC',
      darkBackground: '#141210',
      darkSurface: '#211E1A',
      radiusPreset: 'sharp',
      customRadiusPx: 0,
    },
  },
]

export const RADIUS_PRESET_OPTIONS: Array<{ label: string; value: RadiusPreset }> = [
  { label: 'Subtle (Default · 4px)', value: 'subtle' },
  { label: 'Sharp (0px)', value: 'sharp' },
  { label: 'Rounded (8px)', value: 'rounded' },
  { label: 'Pill (14px)', value: 'pill' },
  { label: 'Custom (px)', value: 'custom' },
]

const RADIUS_SCALE_BY_PRESET: Record<Exclude<RadiusPreset, 'custom'>, { s: number; m: number; l: number }> = {
  sharp: { s: 0, m: 0, l: 0 },
  subtle: { s: 3, m: 4, l: 8 },
  rounded: { s: 6, m: 8, l: 12 },
  pill: { s: 10, m: 14, l: 18 },
}

export function normalizeHexColor(value: unknown, fieldLabel?: string): string {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'string') {
    if (fieldLabel) {
      throw new APIError(`${fieldLabel} must be a hex color string (e.g. #2563EB).`, 400)
    }
    return ''
  }

  const trimmed = value.trim()
  if (!trimmed) return ''

  if (!HEX_COLOR_REGEX.test(trimmed)) {
    if (fieldLabel) {
      throw new APIError(`${fieldLabel} must be a valid 6-digit hex color (e.g. #2563EB).`, 400)
    }
    return ''
  }

  return trimmed.toUpperCase()
}

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_REGEX.test(value.trim())
}

export function clampRadiusPx(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 6
  }
  return Math.max(0, Math.min(24, Math.round(value)))
}

export function resolveRadiusScale(
  preset?: RadiusPreset | string | null,
  customRadiusPx?: number | null,
): { s: number; m: number; l: number } {
  if (preset === 'custom') {
    const base = clampRadiusPx(customRadiusPx)
    if (base === 0) {
      return { s: 0, m: 0, l: 0 }
    }
    return {
      s: Math.max(2, Math.round(base * 0.65)),
      m: base,
      l: Math.min(28, Math.round(base * 1.5)),
    }
  }

  if (preset && preset in RADIUS_SCALE_BY_PRESET) {
    return RADIUS_SCALE_BY_PRESET[preset as Exclude<RadiusPreset, 'custom'>]
  }

  return RADIUS_SCALE_BY_PRESET.subtle
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [r, g, b]
}

export function resolveContrastForeground(hex: string): '#FFFFFF' | '#0F172A' {
  const [r, g, b] = parseHexRgb(hex)
  const toLinear = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
  return luminance > 0.42 ? '#0F172A' : '#FFFFFF'
}

export function darkenHex(hex: string, ratio = 0.14): string {
  const [r, g, b] = parseHexRgb(hex)
  const factor = Math.max(0, Math.min(1, 1 - ratio))
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n * factor)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase()
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function alphaHex(hex: string, alpha = 0.12): string {
  const [r, g, b] = parseHexRgb(hex)
  const clamped = Math.max(0, Math.min(1, alpha))
  return `rgba(${r}, ${g}, ${b}, ${clamped})`
}

export function sanitizeAppAppearance(raw?: Partial<AppAppearanceConfig> | null): Required<{
  primaryColor: string
  lightBackground: string
  lightSurface: string
  darkBackground: string
  darkSurface: string
  radiusPreset: RadiusPreset
  customRadiusPx: number
}> {
  const presetRaw = raw?.radiusPreset
  const radiusPreset: RadiusPreset =
    presetRaw === 'sharp' ||
    presetRaw === 'subtle' ||
    presetRaw === 'rounded' ||
    presetRaw === 'pill' ||
    presetRaw === 'custom'
      ? presetRaw
      : 'subtle'

  return {
    primaryColor: normalizeHexColor(raw?.primaryColor),
    lightBackground: normalizeHexColor(raw?.lightBackground),
    lightSurface: normalizeHexColor(raw?.lightSurface),
    darkBackground: normalizeHexColor(raw?.darkBackground),
    darkSurface: normalizeHexColor(raw?.darkSurface),
    radiusPreset,
    customRadiusPx: clampRadiusPx(raw?.customRadiusPx ?? 6),
  }
}

export function buildAppAppearanceCss(raw?: Partial<AppAppearanceConfig> | null): string {
  const clean = sanitizeAppAppearance(raw)
  const radius = resolveRadiusScale(clean.radiusPreset, clean.customRadiusPx)

  const rootVars: string[] = []
  const lightVars: string[] = []
  const darkVars: string[] = []
  const extraRules: string[] = []

  // Emit radius scale whenever customized or non-default
  if (clean.radiusPreset !== 'subtle') {
    rootVars.push(
      `--style-radius-s: ${radius.s}px;`,
      `--style-radius-m: ${radius.m}px;`,
      `--style-radius-l: ${radius.l}px;`,
    )
  }

  if (clean.primaryColor) {
    const hover = darkenHex(clean.primaryColor, 0.14)
    const fg = resolveContrastForeground(clean.primaryColor)
    const soft = alphaHex(clean.primaryColor, 0.14)

    rootVars.push(
      `--zf-accent: ${clean.primaryColor};`,
      `--zf-accent-hover: ${hover};`,
      `--zf-accent-fg: ${fg};`,
      `--zf-accent-soft: ${soft};`,
    )

    extraRules.push(
      `.btn--style-primary { --bg-color: ${clean.primaryColor}; --hover-bg: ${hover}; --color: ${fg}; --hover-color: ${fg}; }`,
      `.nav__link-indicator { background: ${clean.primaryColor}; }`,
      `.nav .nav__link.active, .nav .nav__link:has(.nav__link-indicator) { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05), inset 0 0 0 1px ${soft}; }`,
    )
  }

  if (clean.lightBackground) {
    lightVars.push(
      `--theme-bg: ${clean.lightBackground};`,
      `--theme-elevation-0: ${clean.lightBackground};`,
      `--zf-frontend-bg: ${clean.lightBackground};`,
    )
  }

  if (clean.lightSurface) {
    lightVars.push(
      `--theme-elevation-50: ${clean.lightSurface};`,
      `--zf-frontend-surface: ${clean.lightSurface};`,
    )
  }

  if (clean.darkBackground) {
    darkVars.push(
      `--theme-bg: ${clean.darkBackground};`,
      `--theme-elevation-0: ${clean.darkBackground};`,
    )
  }

  if (clean.darkSurface) {
    darkVars.push(
      `--theme-elevation-50: ${clean.darkSurface};`,
      `--theme-input-bg: ${clean.darkSurface};`,
    )
  }

  const blocks: string[] = []
  if (rootVars.length > 0) {
    blocks.push(`:root {\n  ${rootVars.join('\n  ')}\n}`)
  }
  if (lightVars.length > 0) {
    blocks.push(`html:not([data-theme='dark']) {\n  ${lightVars.join('\n  ')}\n}`)
  }
  if (darkVars.length > 0) {
    blocks.push(`html[data-theme='dark'] {\n  ${darkVars.join('\n  ')}\n}`)
  }
  if (extraRules.length > 0) {
    blocks.push(...extraRules)
  }

  return blocks.join('\n')
}
