import type { ServerProps } from 'payload'
import React from 'react'
import '@/styles/tailwind-admin.css'
import { loadAppAppearanceSafe } from '../service'
import { AppAppearanceRuntime } from './AppAppearanceRuntime'

type AppAppearanceProviderProps = ServerProps & {
  children?: React.ReactNode
}

export async function AppAppearanceProvider(
  props: AppAppearanceProviderProps,
): Promise<React.ReactElement> {
  const initialData = await loadAppAppearanceSafe(props.payload)

  return (
    <AppAppearanceRuntime initialData={initialData} key={JSON.stringify(initialData)}>
      {props.children}
    </AppAppearanceRuntime>
  )
}
