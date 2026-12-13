'use client'

import '@/styles/tailwind-admin.css'

import { Link, toast, useAuth, useConfig } from '@payloadcms/ui'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  LogIn,
  LogOut,
  RefreshCw,
  Users,
} from 'lucide-react'
import { formatAdminURL } from 'payload/shared'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface WorkSessionItem {
  id: string | number
  attendanceId: string | number
  signInAt: string
  signOutAt: string | null
  status: 'active' | 'completed'
  durationMinutes: number | null
}

interface AttendanceSummary {
  id: string | number
  workDate: string
  status: 'present' | 'absent' | 'half-day'
  firstSignIn: string | null
  lastSignOut: string | null
  totalWorkingMinutes: number
}

interface TodayPayload {
  workDate: string
  timezone: string
  serverTime: string
  isWorking: boolean
  attendance: AttendanceSummary | null
  activeSession: WorkSessionItem | null
  sessions: WorkSessionItem[]
  completedWorkingMinutes: number
  activeSessionElapsedSeconds: number
  liveTotalWorkingMinutes: number
  permissions: {
    canTrack: boolean
    canViewTeam: boolean
    scope: 'own' | 'team' | 'all'
  }
}

interface HistoryRecord extends AttendanceSummary {
  employee: {
    id: string | number | null
    displayName: string
    email: string | null
    status: string | null
  }
  sessionsCount: number
  hasActiveSession: boolean
  sessions: WorkSessionItem[]
}

interface HistoryResponse {
  docs: HistoryRecord[]
  totalDocs: number
  totalPages: number
  page: number
  limit: number
  hasNextPage: boolean
  hasPrevPage: boolean
  scope: 'own' | 'team'
  canViewTeam: boolean
}

type TabKey = 'today' | 'history' | 'team'

function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}

function formatMinutesLabel(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes))
  const hours = Math.floor(safe / 60)
  const minutes = safe % 60
  if (hours === 0) return `${minutes}m`
  if (minutes === 0) return `${hours}h 0m`
  return `${hours}h ${minutes}m`
}

function formatTime(isoString: string | null): string {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusBadgeVariant(
  status: AttendanceSummary['status'],
): 'feature' | 'bug' | 'secondary' {
  if (status === 'present') return 'feature'
  if (status === 'absent') return 'bug'
  return 'secondary'
}

export const WorkTracker: React.FC = () => {
  const { user } = useAuth()
  const { config } = useConfig()

  const apiRoute = config?.routes?.api || '/api'
  const adminRoute = config?.routes?.admin || '/admin'

  const [activeTab, setActiveTab] = useState<TabKey>('today')
  const [todayData, setTodayData] = useState<TodayPayload | null>(null)
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [nowTickMs, setNowTickMs] = useState(() => Date.now())

  const [loadingToday, setLoadingToday] = useState(true)
  const [todayError, setTodayError] = useState<string | null>(null)
  const [forbidden, setForbidden] = useState(false)
  const [mutating, setMutating] = useState(false)

  // Personal history state
  const [historyData, setHistoryData] = useState<HistoryResponse | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  // Team attendance state
  const [teamData, setTeamData] = useState<HistoryResponse | null>(null)
  const [teamLoading, setTeamLoading] = useState(false)
  const [teamError, setTeamError] = useState<string | null>(null)
  const [teamPage, setTeamPage] = useState(1)
  const [teamDate, setTeamDate] = useState('')

  const fetchToday = useCallback(async () => {
    if (!user?.id) return
    setLoadingToday(true)
    setTodayError(null)
    try {
      const res = await fetch(`${apiRoute}/work-tracker/today`, {
        credentials: 'include',
      })
      if (res.status === 401 || res.status === 403) {
        setForbidden(true)
        setTodayData(null)
        return
      }
      const json = (await res.json()) as {
        success?: boolean
        message?: string
        data?: TodayPayload
      }
      if (!res.ok || !json.data) {
        throw new Error(json.message || 'Failed to load work tracker status.')
      }
      setForbidden(false)
      setTodayData(json.data)
      if (!teamDate && json.data.workDate) {
        setTeamDate(json.data.workDate)
      }
      const serverMs = new Date(json.data.serverTime).getTime()
      if (!Number.isNaN(serverMs)) {
        setServerOffsetMs(serverMs - Date.now())
      }
      setNowTickMs(Date.now())
    } catch (err) {
      setTodayError(err instanceof Error ? err.message : 'Unable to load Work Tracker.')
    } finally {
      setLoadingToday(false)
    }
  }, [apiRoute, teamDate, user?.id])

  const fetchHistory = useCallback(
    async (page: number, from: string, to: string) => {
      if (!user?.id) return
      setHistoryLoading(true)
      setHistoryError(null)
      try {
        const params = new URLSearchParams({
          scope: 'own',
          page: String(page),
          limit: '10',
        })
        if (from) params.set('from', from)
        if (to) params.set('to', to)

        const res = await fetch(`${apiRoute}/work-tracker/history?${params.toString()}`, {
          credentials: 'include',
        })
        const json = (await res.json()) as {
          success?: boolean
          message?: string
          data?: HistoryResponse
        }
        if (!res.ok || !json.data) {
          throw new Error(json.message || 'Failed to load attendance history.')
        }
        setHistoryData(json.data)
      } catch (err) {
        setHistoryError(err instanceof Error ? err.message : 'Failed to load attendance history.')
      } finally {
        setHistoryLoading(false)
      }
    },
    [apiRoute, user?.id],
  )

  const fetchTeamAttendance = useCallback(
    async (page: number, workDate: string) => {
      if (!user?.id) return
      setTeamLoading(true)
      setTeamError(null)
      try {
        const params = new URLSearchParams({
          scope: 'team',
          page: String(page),
          limit: '10',
        })
        if (workDate) params.set('workDate', workDate)

        const res = await fetch(`${apiRoute}/work-tracker/history?${params.toString()}`, {
          credentials: 'include',
        })
        const json = (await res.json()) as {
          success?: boolean
          message?: string
          data?: HistoryResponse
        }
        if (!res.ok || !json.data) {
          throw new Error(json.message || 'Failed to load team attendance.')
        }
        setTeamData(json.data)
      } catch (err) {
        setTeamError(err instanceof Error ? err.message : 'Failed to load team attendance.')
      } finally {
        setTeamLoading(false)
      }
    },
    [apiRoute, user?.id],
  )

  useEffect(() => {
    let active = true
    const run = async () => {
      if (!active) return
      await fetchToday()
    }
    void run()
    return () => {
      active = false
    }
  }, [fetchToday])

  useEffect(() => {
    if (!todayData?.isWorking) return
    const timer = window.setInterval(() => {
      setNowTickMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [todayData?.isWorking])

  useEffect(() => {
    if (activeTab !== 'history' || forbidden) return
    let active = true
    const run = async () => {
      if (!active) return
      await fetchHistory(historyPage, fromDate, toDate)
    }
    void run()
    return () => {
      active = false
    }
  }, [activeTab, fetchHistory, forbidden, fromDate, historyPage, toDate])

  useEffect(() => {
    if (activeTab !== 'team' || !todayData?.permissions?.canViewTeam || forbidden) return
    let active = true
    const run = async () => {
      if (!active) return
      await fetchTeamAttendance(teamPage, teamDate)
    }
    void run()
    return () => {
      active = false
    }
  }, [activeTab, fetchTeamAttendance, forbidden, teamDate, teamPage, todayData?.permissions?.canViewTeam])

  const activeElapsedSeconds = useMemo(() => {
    if (!todayData?.isWorking || !todayData.activeSession?.signInAt) return 0
    const signInMs = new Date(todayData.activeSession.signInAt).getTime()
    if (Number.isNaN(signInMs)) return todayData.activeSessionElapsedSeconds
    const estimatedServerNow = nowTickMs + serverOffsetMs
    return Math.max(0, Math.floor((estimatedServerNow - signInMs) / 1000))
  }, [nowTickMs, serverOffsetMs, todayData])

  const liveTotalMinutes = useMemo(() => {
    if (!todayData) return 0
    const activeMinutes = todayData.isWorking ? Math.floor(activeElapsedSeconds / 60) : 0
    return (todayData.completedWorkingMinutes ?? 0) + activeMinutes
  }, [activeElapsedSeconds, todayData])

  const handleSignIn = async () => {
    if (mutating) return
    setMutating(true)
    setTodayError(null)
    try {
      const res = await fetch(`${apiRoute}/work-tracker/sign-in`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      const json = (await res.json()) as { success?: boolean; message?: string }
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Sign-in failed.')
      }
      toast.success(json.message || 'Signed in successfully.')
      await fetchToday()
      if (activeTab === 'history') {
        await fetchHistory(historyPage, fromDate, toDate)
      } else if (activeTab === 'team') {
        await fetchTeamAttendance(teamPage, teamDate)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.'
      setTodayError(msg)
      toast.error(msg)
    } finally {
      setMutating(false)
    }
  }

  const handleSignOff = async () => {
    if (mutating) return
    setMutating(true)
    setTodayError(null)
    try {
      const res = await fetch(`${apiRoute}/work-tracker/sign-off`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      const json = (await res.json()) as { success?: boolean; message?: string }
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Sign-off failed.')
      }
      toast.success(json.message || 'Signed off successfully.')
      await fetchToday()
      if (activeTab === 'history') {
        await fetchHistory(historyPage, fromDate, toDate)
      } else if (activeTab === 'team') {
        await fetchTeamAttendance(teamPage, teamDate)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-off failed.'
      setTodayError(msg)
      toast.error(msg)
    } finally {
      setMutating(false)
    }
  }

  if (!user?.id || forbidden) {
    return null
  }

  const attendanceCollectionUrl = formatAdminURL({
    adminRoute,
    path: '/collections/attendance',
  })

  const canTrack = Boolean(todayData?.permissions?.canTrack)
  const canViewTeam = Boolean(todayData?.permissions?.canViewTeam)
  const isWorking = Boolean(todayData?.isWorking)

  return (
    <section aria-label="Work Tracker" className="mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="m-0 text-lg font-semibold tracking-tight text-foreground">
            Work Tracker
          </h2>
          <p className="m-0 text-xs text-muted-foreground">
            Daily attendance, work sessions, and working-hour tracking ({todayData?.timezone || 'Asia/Kolkata'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Work tracker sections">
          <Button
            variant={activeTab === 'today' ? 'default' : 'outline'}
            size="xs"
            onClick={() => setActiveTab('today')}
            type="button"
            role="tab"
            aria-selected={activeTab === 'today'}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Today</span>
          </Button>
          <Button
            variant={activeTab === 'history' ? 'default' : 'outline'}
            size="xs"
            onClick={() => setActiveTab('history')}
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
          >
            <History className="h-3.5 w-3.5" />
            <span>History</span>
          </Button>
          {canViewTeam && (
            <Button
              variant={activeTab === 'team' ? 'default' : 'outline'}
              size="xs"
              onClick={() => setActiveTab('team')}
              type="button"
              role="tab"
              aria-selected={activeTab === 'team'}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Team Attendance</span>
            </Button>
          )}
          <Button
            aria-label="Refresh work tracker"
            variant="ghost"
            size="icon-xs"
            disabled={loadingToday}
            onClick={() => {
              void fetchToday()
              if (activeTab === 'history') void fetchHistory(historyPage, fromDate, toDate)
              if (activeTab === 'team' && canViewTeam) void fetchTeamAttendance(teamPage, teamDate)
            }}
            type="button"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loadingToday && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {todayError && (
        <div
          role="alert"
          className="mb-3 rounded-md border border-solid border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {todayError}
        </div>
      )}

      {activeTab === 'today' && (
        <Card>
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle>Today&apos;s Attendance</CardTitle>
                {loadingToday ? (
                  <Badge variant="secondary">Loading</Badge>
                ) : isWorking ? (
                  <Badge variant="feature">Working</Badge>
                ) : todayData?.attendance ? (
                  <Badge variant="secondary">Signed Off</Badge>
                ) : (
                  <Badge variant="outline">Not Signed In</Badge>
                )}
              </div>
              <CardDescription className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>Work Date: {todayData?.workDate || '—'}</span>
              </CardDescription>
            </div>

            {canTrack && (
              <div className="flex items-center gap-2">
                {!isWorking ? (
                  <Button
                    disabled={loadingToday || mutating}
                    onClick={() => void handleSignIn()}
                    size="sm"
                    type="button"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{mutating ? 'Signing In...' : 'Sign In'}</span>
                  </Button>
                ) : (
                  <Button
                    disabled={loadingToday || mutating}
                    onClick={() => void handleSignOff()}
                    size="sm"
                    variant="destructive"
                    type="button"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{mutating ? 'Signing Off...' : 'Sign Off'}</span>
                  </Button>
                )}
              </div>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-solid border-border bg-muted/50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Active Timer
                </div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
                  {isWorking ? formatDurationSeconds(activeElapsedSeconds) : '00:00:00'}
                </div>
              </div>

              <div className="rounded-md border border-solid border-border bg-muted/50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Total Working Time
                </div>
                <div className="mt-1 text-xl font-semibold text-foreground">
                  {formatMinutesLabel(liveTotalMinutes)}
                </div>
              </div>

              <div className="rounded-md border border-solid border-border bg-muted/50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  First Sign-In
                </div>
                <div className="mt-1 text-base font-medium text-foreground">
                  {formatTime(todayData?.attendance?.firstSignIn ?? null)}
                </div>
              </div>

              <div className="rounded-md border border-solid border-border bg-muted/50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Last Sign-Out
                </div>
                <div className="mt-1 text-base font-medium text-foreground">
                  {formatTime(todayData?.attendance?.lastSignOut ?? null)}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Today&apos;s Work Sessions ({todayData?.sessions?.length ?? 0})
                </span>
              </div>

              {loadingToday && !todayData ? (
                <p className="m-0 text-xs text-muted-foreground">Loading sessions...</p>
              ) : !todayData?.sessions?.length ? (
                <p className="m-0 rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                  No work sessions recorded today. Click Sign In when you start work.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-solid border-border">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-muted/60 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Session</th>
                        <th className="px-3 py-2 font-medium">Sign In</th>
                        <th className="px-3 py-2 font-medium">Sign Out</th>
                        <th className="px-3 py-2 font-medium">Duration</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {todayData.sessions.map((session, idx) => (
                        <tr key={String(session.id)}>
                          <td className="px-3 py-2 font-medium text-foreground">#{idx + 1}</td>
                          <td className="px-3 py-2 text-foreground">
                            {formatTime(session.signInAt)}
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {formatTime(session.signOutAt)}
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {session.status === 'active'
                              ? formatDurationSeconds(activeElapsedSeconds)
                              : formatMinutesLabel(session.durationMinutes ?? 0)}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={session.status === 'active' ? 'feature' : 'secondary'}>
                              {session.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'history' && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Attendance History</CardTitle>
              <CardDescription>Your daily attendance records and logged hours</CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-muted-foreground" htmlFor="wt-from">
                  From
                </label>
                <Input
                  id="wt-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setHistoryPage(1)
                    setFromDate(e.target.value)
                  }}
                  className="h-8 w-auto text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-muted-foreground" htmlFor="wt-to">
                  To
                </label>
                <Input
                  id="wt-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setHistoryPage(1)
                    setToDate(e.target.value)
                  }}
                  className="h-8 w-auto text-xs"
                />
              </div>
              {(fromDate || toDate) && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setHistoryPage(1)
                    setFromDate('')
                    setToDate('')
                  }}
                  type="button"
                >
                  Clear
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {historyError && (
              <div
                role="alert"
                className="rounded-md border border-solid border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {historyError}
              </div>
            )}

            {historyLoading ? (
              <p className="m-0 text-xs text-muted-foreground">Loading attendance history...</p>
            ) : !historyData?.docs?.length ? (
              <p className="m-0 rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                No attendance records found for the selected range.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-md border border-solid border-border">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-muted/60 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Work Date</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">First Sign-In</th>
                        <th className="px-3 py-2 font-medium">Last Sign-Out</th>
                        <th className="px-3 py-2 font-medium">Sessions</th>
                        <th className="px-3 py-2 font-medium">Total Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {historyData.docs.map((item) => (
                        <tr key={String(item.id)}>
                          <td className="px-3 py-2 font-medium text-foreground">{item.workDate}</td>
                          <td className="px-3 py-2">
                            <Badge variant={statusBadgeVariant(item.status)}>
                              {item.hasActiveSession ? `${item.status} · active` : item.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {formatTime(item.firstSignIn)}
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {formatTime(item.lastSignOut)}
                          </td>
                          <td className="px-3 py-2 text-foreground">{item.sessionsCount}</td>
                          <td className="px-3 py-2 font-medium text-foreground">
                            {formatMinutesLabel(item.totalWorkingMinutes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Page {historyData.page} of {Math.max(1, historyData.totalPages)} (
                    {historyData.totalDocs} records)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={!historyData.hasPrevPage}
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      type="button"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={!historyData.hasNextPage}
                      onClick={() => setHistoryPage((p) => p + 1)}
                      type="button"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'team' && canViewTeam && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Team Attendance</CardTitle>
              <CardDescription>
                Role-scoped attendance across your {todayData?.permissions?.scope === 'all' ? 'organization' : 'teams'}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label className="text-xs text-muted-foreground" htmlFor="wt-team-date">
                  Date
                </label>
                <Input
                  id="wt-team-date"
                  type="date"
                  value={teamDate}
                  onChange={(e) => {
                    setTeamPage(1)
                    setTeamDate(e.target.value)
                  }}
                  className="h-8 w-auto text-xs"
                />
              </div>
              {teamDate && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setTeamPage(1)
                    setTeamDate('')
                  }}
                  type="button"
                >
                  All dates
                </Button>
              )}
              <Button asChild size="xs" variant="outline">
                <Link href={attendanceCollectionUrl} prefetch={false}>
                  Open Collection
                </Link>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            {teamError && (
              <div
                role="alert"
                className="rounded-md border border-solid border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {teamError}
              </div>
            )}

            {teamLoading ? (
              <p className="m-0 text-xs text-muted-foreground">Loading team attendance...</p>
            ) : !teamData?.docs?.length ? (
              <p className="m-0 rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                No team attendance records found{teamDate ? ` for ${teamDate}` : ''}.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-md border border-solid border-border">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-muted/60 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Employee</th>
                        <th className="px-3 py-2 font-medium">Work Date</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">First Sign-In</th>
                        <th className="px-3 py-2 font-medium">Last Sign-Out</th>
                        <th className="px-3 py-2 font-medium">Sessions</th>
                        <th className="px-3 py-2 font-medium">Total Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {teamData.docs.map((item) => (
                        <tr key={String(item.id)}>
                          <td className="px-3 py-2 font-medium text-foreground">
                            <div>{item.employee.displayName}</div>
                            {item.employee.email && item.employee.email !== item.employee.displayName && (
                              <div className="text-[11px] font-normal text-muted-foreground">
                                {item.employee.email}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-foreground">{item.workDate}</td>
                          <td className="px-3 py-2">
                            <Badge variant={statusBadgeVariant(item.status)}>
                              {item.hasActiveSession ? `${item.status} · active` : item.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {formatTime(item.firstSignIn)}
                          </td>
                          <td className="px-3 py-2 text-foreground">
                            {formatTime(item.lastSignOut)}
                          </td>
                          <td className="px-3 py-2 text-foreground">{item.sessionsCount}</td>
                          <td className="px-3 py-2 font-medium text-foreground">
                            {formatMinutesLabel(item.totalWorkingMinutes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Page {teamData.page} of {Math.max(1, teamData.totalPages)} (
                    {teamData.totalDocs} records)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={!teamData.hasPrevPage}
                      onClick={() => setTeamPage((p) => Math.max(1, p - 1))}
                      type="button"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={!teamData.hasNextPage}
                      onClick={() => setTeamPage((p) => p + 1)}
                      type="button"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </section>
  )
}
