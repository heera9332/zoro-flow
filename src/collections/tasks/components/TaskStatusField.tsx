'use client'

import type { TextFieldClientProps } from 'payload'
import { FieldLabel, SelectInput, useConfig, useField } from '@payloadcms/ui'
import React, { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_TASK_COLUMNS,
  type KanbanColumnConfig,
  type TaskStatusDoc,
} from '../constants'

export function TaskStatusField(props: TextFieldClientProps): React.ReactElement {
  const { field, path, readOnly } = props
  const { value, setValue, showError } = useField<string>({ path: path || field.name })
  const {
    config: {
      routes: { api: apiRoute = '/api' },
    },
  } = useConfig()

  const [columns, setColumns] = useState<KanbanColumnConfig[]>(DEFAULT_TASK_COLUMNS)

  useEffect(() => {
    let cancelled = false

    const loadStatuses = async () => {
      try {
        const res = await fetch(`${apiRoute}/task-statuses?sort=order&limit=100`, {
          credentials: 'include',
        })
        if (!res.ok) return
        const data = (await res.json()) as { docs?: TaskStatusDoc[] }
        if (!cancelled && Array.isArray(data?.docs) && data.docs.length > 0) {
          setColumns(
            data.docs.map((doc, idx) => ({
              id: doc.id,
              label: doc.name,
              value: doc.slug,
              order: typeof doc.order === 'number' ? doc.order : idx,
              visible: doc.isVisible !== false,
              color: doc.color || '#64748B',
              isDefault: Boolean(doc.isSystem),
            }))
          )
        }
      } catch {
        // Fallback to default columns when offline/unseeded
      }
    }

    void loadStatuses()
    return () => {
      cancelled = true
    }
  }, [apiRoute])

  const options = useMemo(() => {
    const map = new Map<string, string>()
    for (const col of columns) {
      if (col.value && col.label) {
        map.set(col.value, col.label)
      }
    }
    for (const def of DEFAULT_TASK_COLUMNS) {
      if (!map.has(def.value)) {
        map.set(def.value, def.label)
      }
    }
    if (value && !map.has(value)) {
      map.set(value, value)
    }

    return Array.from(map.entries()).map(([val, label]) => ({
      label,
      value: val,
    }))
  }, [columns, value])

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
