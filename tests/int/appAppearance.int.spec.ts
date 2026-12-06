import { getPayload, type Payload, type TypedUser } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildAppAppearanceCss } from '@/global/app-appearance/feature'
import { loadAppAppearanceSafe } from '@/global/app-appearance/service'
import { seedAll } from '@/seed/index'

let payload: Payload

describe('System App Appearance Global & Theme Tokens', () => {
  let adminUser: TypedUser
  let devUser: TypedUser
  let originalAppearance: Record<string, unknown>

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    const seededData = await seedAll(payload)

    adminUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['admin@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser

    devUser = (await payload.findByID({
      collection: 'users',
      id: seededData.users['dev@zoroflow.com'],
      overrideAccess: true,
    })) as TypedUser

    const existing = await payload.findGlobal({
      slug: 'app-appearance',
      overrideAccess: true,
    })

    originalAppearance = {
      primaryColor: existing?.primaryColor ?? '',
      lightBackground: existing?.lightBackground ?? '',
      lightSurface: existing?.lightSurface ?? '',
      darkBackground: existing?.darkBackground ?? '',
      darkSurface: existing?.darkSurface ?? '',
      radiusPreset: existing?.radiusPreset ?? 'subtle',
      customRadiusPx: existing?.customRadiusPx ?? 6,
    }
  })

  afterAll(async () => {
    if (!payload || !originalAppearance) return
    await payload.updateGlobal({
      slug: 'app-appearance',
      data: originalAppearance,
      overrideAccess: true,
    })
  })

  it('denies unauthenticated read and update access to app-appearance global', async () => {
    await expect(
      payload.findGlobal({
        slug: 'app-appearance',
        overrideAccess: false,
      }),
    ).rejects.toThrow()

    await expect(
      payload.updateGlobal({
        slug: 'app-appearance',
        data: { primaryColor: '#2563EB' },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('denies Developer without settings.view / settings.update access', async () => {
    await expect(
      payload.findGlobal({
        slug: 'app-appearance',
        user: devUser,
        overrideAccess: false,
      }),
    ).rejects.toThrow()

    await expect(
      payload.updateGlobal({
        slug: 'app-appearance',
        user: devUser,
        data: { primaryColor: '#16A34A' },
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('allows Super Admin with settings permissions to update color, background, and radius', async () => {
    const updated = await payload.updateGlobal({
      slug: 'app-appearance',
      user: adminUser,
      overrideAccess: false,
      data: {
        primaryColor: '#2563eb',
        lightBackground: '#f8fafc',
        lightSurface: '#eef2f6',
        darkBackground: '#0b1120',
        darkSurface: '#1e293b',
        radiusPreset: 'custom',
        customRadiusPx: 10,
      },
    })

    expect(updated.primaryColor).toBe('#2563EB')
    expect(updated.lightBackground).toBe('#F8FAFC')
    expect(updated.lightSurface).toBe('#EEF2F6')
    expect(updated.darkBackground).toBe('#0B1120')
    expect(updated.darkSurface).toBe('#1E293B')
    expect(updated.radiusPreset).toBe('custom')
    expect(updated.customRadiusPx).toBe(10)

    const fetched = await payload.findGlobal({
      slug: 'app-appearance',
      user: adminUser,
      overrideAccess: false,
    })

    expect(fetched.primaryColor).toBe('#2563EB')
    expect(fetched.radiusPreset).toBe('custom')

    const safeLoaded = await loadAppAppearanceSafe(payload)
    expect(safeLoaded.primaryColor).toBe('#2563EB')
    expect(safeLoaded.customRadiusPx).toBe(10)
  })

  it('rejects invalid hex color inputs', async () => {
    await expect(
      payload.updateGlobal({
        slug: 'app-appearance',
        user: adminUser,
        overrideAccess: false,
        data: {
          primaryColor: 'not-a-hex-color',
        },
      }),
    ).rejects.toThrow()
  })

  it('builds sanitized light/dark scoped CSS custom properties without XSS or theme leaks', () => {
    const css = buildAppAppearanceCss({
      primaryColor: '#f59e0b',
      lightBackground: '#ffffff',
      lightSurface: '#f1f5f9',
      darkBackground: '#0f172a',
      darkSurface: '#1e293b',
      radiusPreset: 'rounded',
    })

    expect(css).toContain('--style-radius-s: 6px;')
    expect(css).toContain('--style-radius-m: 8px;')
    expect(css).toContain('--style-radius-l: 12px;')
    expect(css).toContain('--zf-accent: #F59E0B;')
    expect(css).toContain('--zf-accent-fg: #0F172A;')
    expect(css).toContain("html:not([data-theme='dark'])")
    expect(css).toContain('--theme-bg: #FFFFFF;')
    expect(css).toContain('--theme-elevation-50: #F1F5F9;')
    expect(css).toContain("html[data-theme='dark']")
    expect(css).toContain('--theme-bg: #0F172A;')
    expect(css).toContain('--theme-elevation-50: #1E293B;')

    const injectedCss = buildAppAppearanceCss({
      primaryColor: 'red; } body { display: none; }',
      lightBackground: 'url(javascript:alert(1))',
      radiusPreset: 'custom',
      customRadiusPx: 999,
    })

    expect(injectedCss).not.toContain('javascript')
    expect(injectedCss).not.toContain('display: none')
    expect(injectedCss).toContain('--style-radius-m: 24px;')
  })
})
