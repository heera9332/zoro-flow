'use client'

import dynamic from 'next/dynamic'
import React, { Fragment, useCallback, useMemo, useSyncExternalStore } from 'react'
import type { ListViewClientProps } from 'payload'
import {
  DefaultListView,
  Gutter,
  ListControls,
  ListHeader,
  SelectionProvider,
  useConfig,
  useListDrawerContext,
  useListQuery,
  useTranslation,
} from '@payloadcms/ui'
import { TaskKanbanBoard } from './TaskKanbanBoard'
import './TaskKanbanBoard.scss'

const TaskTimelineView = dynamic(() => import('./TaskTimelineView'), {
  ssr: false,
  loading: () => <div className="task-timeline-view__state">Loading timeline view...</div>,
})

type TasksViewMode = 'kanban' | 'timeline' | 'list'

const VIEW_STORAGE_KEY = 'zoroflow.tasks.viewMode'
const VIEW_CHANGE_EVENT = 'zoroflow-tasks-view-change'

function readViewMode(): TasksViewMode {
  if (typeof window === 'undefined') {
    return 'kanban'
  }

  const queryView = new URLSearchParams(window.location.search).get('view')
  if (queryView === 'kanban' || queryView === 'timeline' || queryView === 'list') {
    return queryView
  }

  try {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY)
    if (stored === 'kanban' || stored === 'timeline' || stored === 'list') {
      return stored
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }

  return 'kanban'
}

function subscribeViewMode(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }

  const handler = () => callback()
  window.addEventListener('popstate', handler)
  window.addEventListener('storage', handler)
  window.addEventListener(VIEW_CHANGE_EVENT, handler)

  return () => {
    window.removeEventListener('popstate', handler)
    window.removeEventListener('storage', handler)
    window.removeEventListener(VIEW_CHANGE_EVENT, handler)
  }
}

function getServerViewMode(): TasksViewMode {
  return 'kanban'
}

function KanbanIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2.5" width="3.2" height="11" rx="0.8" />
      <rect x="6.4" y="2.5" width="3.2" height="7.5" rx="0.8" />
      <rect x="10.8" y="2.5" width="3.2" height="9.2" rx="0.8" />
    </svg>
  )
}

function TimelineIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="2" y1="4" x2="14" y2="4" />
      <rect x="3" y="2.7" width="5" height="2.6" rx="0.6" fill="currentColor" />
      <line x1="2" y1="8.2" x2="14" y2="8.2" />
      <rect x="6" y="6.9" width="6" height="2.6" rx="0.6" fill="currentColor" />
      <line x1="2" y1="12.4" x2="14" y2="12.4" />
      <rect x="4" y="11.1" width="4.5" height="2.6" rx="0.6" fill="currentColor" />
    </svg>
  )
}

function ListIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="5.5" y1="4" x2="14" y2="4" />
      <line x1="5.5" y1="8" x2="14" y2="8" />
      <line x1="5.5" y1="12" x2="14" y2="12" />
      <circle cx="2.5" cy="4" r="0.8" fill="currentColor" />
      <circle cx="2.5" cy="8" r="0.8" fill="currentColor" />
      <circle cx="2.5" cy="12" r="0.8" fill="currentColor" />
    </svg>
  )
}

interface ViewSwitcherProps {
  mode: TasksViewMode
  onChange: (mode: TasksViewMode) => void
}

function ViewSwitcher({ mode, onChange }: ViewSwitcherProps) {
  return (
    <div className="tasks-view-switcher" role="group" aria-label="Tasks view mode">
      <button
        type="button"
        className={`tasks-view-switcher__btn ${mode === 'kanban' ? 'tasks-view-switcher__btn--active' : ''}`}
        onClick={() => onChange('kanban')}
        aria-pressed={mode === 'kanban'}
      >
        <KanbanIcon />
        <span>Kanban</span>
      </button>
      <button
        type="button"
        className={`tasks-view-switcher__btn ${mode === 'timeline' ? 'tasks-view-switcher__btn--active' : ''}`}
        onClick={() => onChange('timeline')}
        aria-pressed={mode === 'timeline'}
      >
        <TimelineIcon />
        <span>Timeline</span>
      </button>
      <button
        type="button"
        className={`tasks-view-switcher__btn ${mode === 'list' ? 'tasks-view-switcher__btn--active' : ''}`}
        onClick={() => onChange('list')}
        aria-pressed={mode === 'list'}
      >
        <ListIcon />
        <span>List</span>
      </button>
    </div>
  )
}

export function TasksListView(props: ListViewClientProps) {
  const { isInDrawer } = useListDrawerContext()
  const { getEntityConfig } = useConfig()
  const { i18n } = useTranslation()
  const { data } = useListQuery()

  const viewMode = useSyncExternalStore(subscribeViewMode, readViewMode, getServerViewMode)

  const handleViewChange = useCallback((nextMode: TasksViewMode) => {
    if (typeof window === 'undefined') return

    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, nextMode)
    } catch {
      // Ignore storage write errors
    }

    const url = new URL(window.location.href)
    url.searchParams.set('view', nextMode)
    window.history.replaceState(null, '', url.toString())
    window.dispatchEvent(new Event(VIEW_CHANGE_EVENT))
  }, [])

  const collectionConfig = useMemo(
    () => getEntityConfig({ collectionSlug: props.collectionSlug }),
    [getEntityConfig, props.collectionSlug],
  )

  if (isInDrawer) {
    return <DefaultListView {...props} />
  }

  const switcherElement = <ViewSwitcher key="tasks-view-switcher" mode={viewMode} onChange={handleViewChange} />

  if (viewMode === 'list') {
    const existingBeforeActions = Array.isArray(props.beforeActions)
      ? props.beforeActions
      : props.beforeActions
        ? [props.beforeActions]
        : []

    return (
      <DefaultListView
        {...props}
        beforeActions={[switcherElement, ...existingBeforeActions]}
        BeforeListTable={
          <Fragment>
            <div className="tasks-mobile-switcher">{switcherElement}</div>
            {props.BeforeListTable}
          </Fragment>
        }
      />
    )
  }

  const {
    BeforeList,
    Description,
    AfterList,
    collectionSlug,
    disableQueryPresets,
    hasCreatePermission,
    hasDeletePermission,
    hasTrashPermission,
    listMenuItems,
    newDocumentURL,
    queryPreset,
    queryPresetPermissions,
    renderedFilters,
    resolvedFilterOptions,
    viewType,
  } = props

  return (
    <SelectionProvider docs={data?.docs || []} totalDocs={data?.totalDocs || 0}>
      <div className="collection-list collection-list--tasks">
        {BeforeList}
        <Gutter className="collection-list__wrap">
          <ListHeader
            collectionConfig={collectionConfig}
            Description={Description}
            disableBulkDelete
            disableBulkEdit
            hasCreatePermission={hasCreatePermission}
            hasDeletePermission={hasDeletePermission}
            hasTrashPermission={hasTrashPermission}
            i18n={i18n}
            isBulkUploadEnabled={false}
            isTrashEnabled={Boolean(collectionConfig?.trash)}
            newDocumentURL={newDocumentURL}
            openBulkUpload={() => undefined}
            smallBreak={false}
            viewType={viewType}
          />
          <ListControls
            beforeActions={[switcherElement]}
            collectionConfig={collectionConfig}
            collectionSlug={collectionSlug}
            disableQueryPresets={disableQueryPresets}
            enableColumns={false}
            enableFilters
            enableSort
            listMenuItems={listMenuItems}
            queryPreset={queryPreset}
            queryPresetPermissions={queryPresetPermissions}
            renderedFilters={renderedFilters}
            resolvedFilterOptions={resolvedFilterOptions}
          />
          <div className="tasks-mobile-switcher">{switcherElement}</div>
          {viewMode === 'timeline' ? (
            <TaskTimelineView hasCreatePermission={Boolean(hasCreatePermission)} />
          ) : (
            <TaskKanbanBoard hasCreatePermission={Boolean(hasCreatePermission)} />
          )}
        </Gutter>
        {AfterList}
      </div>
    </SelectionProvider>
  )
}
