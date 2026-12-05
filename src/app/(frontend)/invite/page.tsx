import { headers as getHeaders } from 'next/headers.js'
import { getPayload } from 'payload'
import React from 'react'
import config from '@/payload.config'
import { isGoogleOAuthConfigured } from '@/services/googleOAuthService'
import { InviteAcceptClient } from './InviteAcceptClient'
import './invite.css'

export const dynamic = 'force-dynamic'

interface InvitePageProps {
  searchParams: Promise<{
    token?: string | string[]
    googleError?: string | string[]
  }>
}

export default async function InvitePage({ searchParams }: InvitePageProps) {
  const params = await searchParams
  const tokenParam = Array.isArray(params.token) ? params.token[0] : params.token || ''
  const googleErrorParam = Array.isArray(params.googleError)
    ? params.googleError[0]
    : params.googleError || ''

  const headers = await getHeaders()
  const payloadConfig = await config
  const payload = await getPayload({ config: payloadConfig })
  const { user } = await payload.auth({ headers })

  return (
    <InviteAcceptClient
      adminRoute={payloadConfig.routes?.admin || '/admin'}
      apiRoute={payloadConfig.routes?.api || '/api'}
      currentUserEmail={user?.email || null}
      googleConfigured={isGoogleOAuthConfigured()}
      googleError={googleErrorParam || null}
      token={tokenParam}
    />
  )
}
