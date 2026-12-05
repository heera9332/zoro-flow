'use client'

import type { ListViewClientProps } from 'payload'
import {
  DefaultListView,
  Gutter,
  ListHeader,
  SelectionProvider,
  useConfig,
  useListDrawerContext,
  useListQuery,
  useTranslation,
} from '@payloadcms/ui'
import React, { Fragment, useCallback, useMemo, useSyncExternalStore } from 'react'
import { NotesWorkspace } from './NotesWorkspace'
import './NotesWorkspace.scss'

type NotesViewMode = 'workspace' | 'list'

const VIEW_STORAGE_KEY = 'zoroflow.notes.viewMode'
const VIEW_CHANGE_EVENT = 'zoroflow-notes-view-change'

function readViewMode(): NotesViewMode {
  if (typeof window === 'undefined') {
    return 'workspace'
  }

  const queryView = new URLSearchParams(window.location.search).get('view')
  if (queryView === 'workspace' || queryView === 'list') {
    return queryView
  }

  try {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY)
    if (stored === 'workspace' || stored === 'list') {
      return stored
    }
  } catch {
    // Ignore storage read errors
  }

  return 'workspace'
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

function getServerViewMode(): NotesViewMode {
  return 'workspace'
}

function ViewSwitcher({
  mode,
  onChange,
}: {
  mode: NotesViewMode
  onChange: (next: NotesViewMode) => void
}) {
  return (
    <div aria-label="Notes view mode" className="notes-view-switcher" role="group">
      <button
        aria-pressed={mode === 'workspace'}
        className={`notes-view-switcher__btn ${mode === 'workspace' ? 'notes-view-switcher__btn--active' : ''}`}
        onClick={() => onChange('workspace')}
        type="button"
      >
        Folders &amp; Notes
      </button>
      <button
        aria-pressed={mode === 'list'}
        className={`notes-view-switcher__btn ${mode === 'list' ? 'notes-view-switcher__btn--active' : ''}`}
        onClick={() => onChange('list')}
        type="button"
      >
        Table List
      </button>
    </div>
  )
}

export function NotesListView(props: ListViewClientProps) {
  const { isInDrawer } = useListDrawerContext()
  const { getEntityConfig } = useConfig()
  const { i18n } = useTranslation()
  const { data } = useListQuery()

  const viewMode = useSyncExternalStore(subscribeViewMode, readViewMode, getServerViewMode)

  const handleViewChange = useCallback((nextMode: NotesViewMode) => {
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

  const switcherElement = (
    <ViewSwitcher key="notes-view-switcher" mode={viewMode} onChange={handleViewChange} />
  )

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
            <div className="notes-mobile-switcher">{switcherElement}</div>
            {props.BeforeListTable}
          </Fragment>
        }
      />
    )
  }

  const {
    AfterList,
    BeforeList,
    Description,
    hasCreatePermission,
    hasDeletePermission,
    hasTrashPermission,
    newDocumentURL,
    viewType,
  } = props

  return (
    <SelectionProvider docs={data?.docs || []} totalDocs={data?.totalDocs || 0}>
      <div className="collection-list collection-list--notes">
        {BeforeList}
        <Gutter className="collection-list__wrap">
          <div className="notes-list-topbar">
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
            {switcherElement}
          </div>

          <NotesWorkspace newDocumentURL={newDocumentURL} />
        </Gutter>
        {AfterList}
      </div>
    </SelectionProvider>
  )
}
