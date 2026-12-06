import { redirect } from 'next/navigation'
import config from '@/payload.config'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const payloadConfig = await config
  redirect(payloadConfig.routes?.admin || '/admin')
}
