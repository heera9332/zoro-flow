'use client'

import { FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import React from 'react'
import { COLOR_SWATCHES, HEX_COLOR_REGEX } from '../feature'
import './HexColorField.scss'

export const HexColorField: TextFieldClientComponent = (props) => {
  const { field, path, readOnly } = props
  const { value, setValue, showError } = useField<string>({ path })

  const stringValue = typeof value === 'string' ? value : ''
  const pickerValue = HEX_COLOR_REGEX.test(stringValue.trim())
    ? stringValue.trim()
    : '#2563EB'
  const showSwatches = path === 'primaryColor'

  return (
    <div className="field-type text hex-color-field">
      <FieldLabel label={field.label} path={path} required={field.required} />
      <FieldError path={path} showError={showError} />

      <div className="hex-color-field__control">
        <span className="hex-color-field__picker-wrap" title={stringValue || 'Pick color'}>
          <input
            aria-label={typeof field.label === 'string' ? `${field.label} picker` : 'Color picker'}
            className="hex-color-field__picker"
            disabled={Boolean(readOnly)}
            onChange={(e) => setValue(e.target.value.toUpperCase())}
            type="color"
            value={pickerValue}
          />
        </span>

        <input
          className="hex-color-field__input"
          disabled={Boolean(readOnly)}
          id={`field-${path.replace(/\./g, '__')}`}
          onChange={(e) => setValue(e.target.value)}
          placeholder="#RRGGBB (default)"
          spellCheck={false}
          type="text"
          value={stringValue}
        />

        {stringValue ? (
          <button
            className="hex-color-field__clear"
            disabled={Boolean(readOnly)}
            onClick={() => setValue('')}
            type="button"
          >
            Reset
          </button>
        ) : null}
      </div>

      {showSwatches ? (
        <div aria-label="Preset accent colors" className="hex-color-field__swatches">
          {COLOR_SWATCHES.map((swatch) => {
            const isActive = stringValue.trim().toUpperCase() === swatch
            return (
              <button
                aria-label={`Select ${swatch}`}
                className={`hex-color-field__swatch${isActive ? ' hex-color-field__swatch--active' : ''}`}
                disabled={Boolean(readOnly)}
                key={swatch}
                onClick={() => setValue(swatch)}
                style={{ backgroundColor: swatch }}
                title={swatch}
                type="button"
              />
            )
          })}
        </div>
      ) : null}

      <FieldDescription description={field.admin?.description} path={path} />
    </div>
  )
}
