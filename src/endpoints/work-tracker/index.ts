import type { Endpoint } from 'payload'
import { historyEndpoint } from './history'
import { signInEndpoint } from './sign-in'
import { signOffEndpoint } from './sign-off'
import { todayEndpoint } from './today'

export const workTrackerEndpoints: Endpoint[] = [
  todayEndpoint,
  signInEndpoint,
  signOffEndpoint,
  historyEndpoint,
]
