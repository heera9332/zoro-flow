import type { ServerProps } from 'payload'
import React from 'react'
import { isGoogleOAuthConfigured, resolveSafeOAuthRedirect } from '@/services/googleOAuthService'
import { GoogleLoginButton } from './GoogleLoginButton'

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  account_not_found:
    'No active ZoroFlow account matches this Google account. Sign in with your email and password and connect Google in Account Settings, or contact an administrator.',
  account_inactive: 'Your account is inactive or suspended. Please contact an administrator.',
  account_locked: 'Your account is temporarily locked. Please try again later.',
  google_account_mismatch:
    'This user account is linked to a different Google account. Sign in with the connected Google account or email and password.',
  google_email_unverified: 'Your Google account email address is not verified.',
  oauth_denied: 'Google sign-in was cancelled.',
  invalid_state: 'Your Google sign-in session expired. Please try again.',
  not_configured: 'Google sign-in is not configured on the server.',
  unauthorized: 'Please sign in first before connecting a Google account.',
  oauth_failed: 'Unable to sign in with Google. Please try again.',
}

type GoogleLoginSectionProps = ServerProps & {
  searchParams?: {
    [key: string]: string | string[] | undefined
  }
}

export async function GoogleLoginSection(
  props: GoogleLoginSectionProps,
): Promise<React.ReactElement | null> {
  if (!isGoogleOAuthConfigured()) {
    return null
  }

  const adminRoute = props.payload?.config?.routes?.admin || '/admin'
  const rawRedirect = props.searchParams?.redirect
  const redirectParam = Array.isArray(rawRedirect) ? rawRedirect[0] : rawRedirect
  const redirectTo = resolveSafeOAuthRedirect(redirectParam, adminRoute)

  const rawError = props.searchParams?.googleError
  const errorCode = Array.isArray(rawError) ? rawError[0] : rawError
  const errorMessage = errorCode
    ? LOGIN_ERROR_MESSAGES[errorCode] || LOGIN_ERROR_MESSAGES.oauth_failed
    : null

  return <GoogleLoginButton errorMessage={errorMessage} redirectTo={redirectTo} />
}
