'use client'

import React, { useEffect, useState } from 'react'
import { type AppAppearanceConfig, buildAppAppearanceCss } from '../feature'
import { APPEARANCE_UPDATED_EVENT } from './AppAppearancePreviewField'

interface AppAppearanceRuntimeProps {
  initialData: AppAppearanceConfig
  children?: React.ReactNode
}

export const AppAppearanceRuntime: React.FC<AppAppearanceRuntimeProps> = ({
  initialData,
  children,
}) => {
  const [liveOverride, setLiveOverride] = useState<AppAppearanceConfig | null>(null)

  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<AppAppearanceConfig>
      if (customEvent.detail) {
        setLiveOverride(customEvent.detail)
      }
    }

    window.addEventListener(APPEARANCE_UPDATED_EVENT, handleUpdate)
    return () => {
      window.removeEventListener(APPEARANCE_UPDATED_EVENT, handleUpdate)
    }
  }, [])

  const css = buildAppAppearanceCss(liveOverride ?? initialData)

  return (
    <>
      {css ? <style id="zoroflow-app-appearance" dangerouslySetInnerHTML={{ __html: css }} /> : null}
      {children}
    </>
  )
}
