import { getPayload } from 'payload'
import React from 'react'
import config from '@/payload.config'
import { buildAppAppearanceCss } from '@/global/app-appearance/feature'
import { loadAppAppearanceSafe } from '@/global/app-appearance/service'
import './styles.css'

export const metadata = {
  description: 'Internal company management platform for projects, tasks, teams, and operations.',
  icons: {
    icon: '/assets/images/zoro.png',
    apple: '/assets/images/zoro.png',
  },
  title: 'Zoro Flow',
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props
  let appearanceCss = ''

  if (process.env.NEXT_PHASE !== 'phase-production-build') {
    try {
      const payloadConfig = await config
      const payload = await getPayload({ config: payloadConfig })
      const appearance = await loadAppAppearanceSafe(payload)
      appearanceCss = buildAppAppearanceCss(appearance)
    } catch {
      appearanceCss = ''
    }
  }

  return (
    <html lang="en">
      <body>
        {appearanceCss ? (
          <style id="zoroflow-app-appearance" dangerouslySetInnerHTML={{ __html: appearanceCss }} />
        ) : null}
        <main>{children}</main>
      </body>
    </html>
  )
}
