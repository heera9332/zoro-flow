'use client'

import type { TextFieldClientProps } from 'payload'
import { FieldLabel, SelectInput, useConfig, useField } from '@payloadcms/ui'
import React, { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_TASK_COLUMNS,
  KANBAN_PREFERENCES_KEY,
  type KanbanColumnConfig,
} from '../constants'

export function TaskStatusField(props: TextFieldClientProps): React.ReactElement {
  const { field, path, readOnly } = props
  const { value, setValue, showError } = useField<string>({ path: path || field.name })
  const {
    config: {
      routes: { api: apiRoute = '/api' },
    },
  } = useConfig()

  const [savedColumns, setSavedColumns] = useState<KanbanColumnConfig[]>(DEFAULT_TASK_COLUMNS)

  useEffect(() => {
    let cancelled = false

    const loadColumns = async () => {
      try {
        const res = await fetch(`${apiRoute}/payload-preferences/${KANBAN_PREFERENCES_KEY}`, {
          credentials: 'include',
        })
        if (!res.ok) return
        const data = (await res.json()) as {
          value?: { columns?: KanbanColumnConfig[] }
        }
        const cols = data?.value?.columns
        if (!cancelled && Array.isArray(cols) && cols.length > 0) {
          setSavedColumns(cols)
        }
      } catch {
        // Ignore preference fetch failure and use default columns
      }
    }

    void loadColumns()
    return () => {
      cancelled = true
    }
  }, [apiRoute])

  const options = useMemo(() => {
    const map = new Map<string, string>()
    for (const col of DEFAULT_TASK_COLUMNS) {
      map.set(col.value, col.label)
    }
    for (const col of savedColumns) {
      if (col?.value && col?.label) {
        map.set(col.value, col.label)
      }
    }
    if (value && !map.has(value)) {
      map.set(value, value)
    }

    return Array.from(map.entries()).map(([val, label]) => ({
      label,
      value: val,
    }))
  }, [savedColumns, value])

  return (
    <div className="field-type text">
      <FieldLabel
        htmlFor={`field-${path || field.name}`}
        label={field.label || 'Status'}
        required={field.required}
      />
      <SelectInput
        isClearable={false}
        name={path || field.name}
        onChange={(selected) => {
          const next = Array.isArray(selected) ? selected[0] : selected
          if (next && typeof next === 'object' && 'value' in next) {
            setValue(String(next.value))
          }
        }}
        options={options}
        path={path || field.name}
        readOnly={readOnly}
        required={field.required}
        showError={showError}
        value={value || 'todo'}
      />
    </div>
  )
}
