import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { beforeAll, describe, expect, it } from 'vitest'
import { GET as getHealth } from '@/app/api/health/route'
import { seedUsers } from '@/seed/seedUsers'

let payload: Payload

describe('Production Security & Readiness Hardening', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it('returns 200 ok from /api/health when database is reachable', async () => {
    const response = await getHealth()
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')

    const body = (await response.json()) as { status: string; timestamp: string }
    expect(body.status).toBe('ok')
    expect(typeof body.timestamp).toBe('string')
  })

  it('refuses to run seedUsers in production when default password env vars are unset', async () => {
    const prevNodeEnv = process.env.NODE_ENV
    const prevAdminPass = process.env.ADMIN_DEFAULT_PASSWORD
    ;(process.env as { NODE_ENV?: string }).NODE_ENV = 'production'
    delete process.env.ADMIN_DEFAULT_PASSWORD

    try {
      await expect(seedUsers(payload, {}, {})).rejects.toThrow(
        /Refusing to seed users with default fallback passwords in production/,
      )
    } finally {
      ;(process.env as { NODE_ENV?: string }).NODE_ENV = prevNodeEnv
      if (prevAdminPass !== undefined) {
        process.env.ADMIN_DEFAULT_PASSWORD = prevAdminPass
      }
    }
  })
})
