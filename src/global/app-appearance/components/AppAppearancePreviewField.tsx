'use client'

import { useAllFormFields, useDocumentInfo, useForm } from '@payloadcms/ui'
import type { UIFieldClientComponent } from 'payload'
import React, { useEffect, useState } from 'react'
import {
  APPEARANCE_PRESETS,
  type AppAppearanceConfig,
  type AppearancePreset,
  type RadiusPreset,
  resolveContrastForeground,
  resolveRadiusScale,
  sanitizeAppAppearance,
} from '../feature'
import './AppAppearancePreviewField.scss'

export const APPEARANCE_UPDATED_EVENT = 'zoroflow:appearance-updated'

export const AppAppearancePreviewField: UIFieldClientComponent = () => {
  const [fields] = useAllFormFields()
  const { disabled, dispatchFields } = useForm()
  const { savedDocumentData } = useDocumentInfo()
  const [previewMode, setPreviewMode] = useState<'light' | 'dark'>('light')

  // Sync the live app theme whenever the global is saved in Admin UI
  useEffect(() => {
    if (!savedDocumentData || typeof savedDocumentData !== 'object') return
    const payload: AppAppearanceConfig = sanitizeAppAppearance(
      savedDocumentData as Partial<AppAppearanceConfig>,
    )
    window.dispatchEvent(new CustomEvent<AppAppearanceConfig>(APPEARANCE_UPDATED_EVENT, { detail: payload }))
  }, [savedDocumentData])

  const getFieldValue = <T,>(path: string, fallback: T): T => {
    const val = fields?.[path]?.value
    return (val === undefined || val === null ? fallback : val) as T
  }

  const current = sanitizeAppAppearance({
    primaryColor: getFieldValue<string>('primaryColor', ''),
    lightBackground: getFieldValue<string>('lightBackground', ''),
    lightSurface: getFieldValue<string>('lightSurface', ''),
    darkBackground: getFieldValue<string>('darkBackground', ''),
    darkSurface: getFieldValue<string>('darkSurface', ''),
    radiusPreset: getFieldValue<RadiusPreset>('radiusPreset', 'subtle'),
    customRadiusPx: getFieldValue<number>('customRadiusPx', 6),
  })

  const radius = resolveRadiusScale(current.radiusPreset, current.customRadiusPx)
  const isDark = previewMode === 'dark'

  const canvasBg = isDark
    ? current.darkBackground || '#141414'
    : current.lightBackground || '#FFFFFF'
  const surfaceBg = isDark
    ? current.darkSurface || '#222222'
    : current.lightSurface || '#F5F5F5'
  const textColor = isDark ? '#F8FAFC' : '#1E293B'
  const accentColor = current.primaryColor || (isDark ? '#F8FAFC' : '#2F2F2F')
  const accentFg = resolveContrastForeground(accentColor)

  const applyPreset = (preset: AppearancePreset) => {
    if (disabled) return
    const entries = Object.entries(preset.values) as Array<[string, string | number]>
    for (const [path, value] of entries) {
      dispatchFields({
        type: 'UPDATE',
        path,
        value,
      })
    }
  }

  return (
    <section aria-label="Appearance Presets & Live Preview" className="app-appearance-preview">
      <div className="app-appearance-preview__top">
        <div>
          <h3 className="app-appearance-preview__title">System Theme Presets & Live Preview</h3>
          <p className="app-appearance-preview__subtitle">
            Pick a preset or customize individual tokens below, then save to apply system-wide.
          </p>
        </div>

        <div className="app-appearance-preview__mode-toggle" role="group" aria-label="Preview mode">
          <button
            className={`app-appearance-preview__mode-btn${!isDark ? ' app-appearance-preview__mode-btn--active' : ''}`}
            onClick={() => setPreviewMode('light')}
            type="button"
          >
            Light Preview
          </button>
          <button
            className={`app-appearance-preview__mode-btn${isDark ? ' app-appearance-preview__mode-btn--active' : ''}`}
            onClick={() => setPreviewMode('dark')}
            type="button"
          >
            Dark Preview
          </button>
        </div>
      </div>

      <div className="app-appearance-preview__presets">
        {APPEARANCE_PRESETS.map((preset) => (
          <button
            className="app-appearance-preview__preset-btn"
            disabled={disabled}
            key={preset.id}
            onClick={() => applyPreset(preset)}
            title={preset.description}
            type="button"
          >
            <span
              className="app-appearance-preview__preset-dot"
              style={{
                backgroundColor: preset.values.primaryColor || '#64748B',
              }}
            />
            {preset.label}
          </button>
        ))}
      </div>

      <div
        className="app-appearance-preview__stage"
        style={{
          backgroundColor: canvasBg,
          color: textColor,
          borderRadius: `${radius.l}px`,
        }}
      >
        <aside
          className="app-appearance-preview__sidebar"
          style={{
            backgroundColor: surfaceBg,
          }}
        >
          <span className="app-appearance-preview__group-label">Workspace</span>
          <div
            className="app-appearance-preview__nav-item app-appearance-preview__nav-item--active"
            style={{
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : canvasBg,
              borderRadius: `${radius.m}px`,
            }}
          >
            <span
              className="app-appearance-preview__nav-indicator"
              style={{ backgroundColor: accentColor }}
            />
            Tasks
          </div>
          <div
            className="app-appearance-preview__nav-item"
            style={{ borderRadius: `${radius.m}px` }}
          >
            Projects
          </div>
          <div
            className="app-appearance-preview__nav-item"
            style={{ borderRadius: `${radius.m}px` }}
          >
            Notes
          </div>
        </aside>

        <div className="app-appearance-preview__main">
          <div
            className="app-appearance-preview__card"
            style={{
              backgroundColor: surfaceBg,
              borderRadius: `${radius.m}px`,
            }}
          >
            <div className="app-appearance-preview__card-title">
              Radius: {radius.s}px / {radius.m}px / {radius.l}px
            </div>
            <div className="app-appearance-preview__card-meta">
              Previewing {isDark ? 'dark' : 'light'} background ({canvasBg}) and surface ({surfaceBg}).
            </div>
            <div className="app-appearance-preview__actions">
              <span
                className="app-appearance-preview__btn-primary"
                style={{
                  backgroundColor: accentColor,
                  color: accentFg,
                  borderRadius: `${radius.s}px`,
                }}
              >
                Primary Action
              </span>
              <span
                className="app-appearance-preview__btn-secondary"
                style={{
                  borderRadius: `${radius.s}px`,
                }}
              >
                Secondary
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
