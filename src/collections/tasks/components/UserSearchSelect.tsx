'use client'

import { Check, ChevronsUpDown, Loader2, UserX } from 'lucide-react'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export interface AssignableUserOption {
  id: string | number
  displayName?: string | null
  email: string
}

interface UserSearchSelectProps {
  apiRoute: string
  ariaLabel?: string
  disabled?: boolean
  initialUsers: AssignableUserOption[]
  onChange: (userId: string) => void
  placeholder?: string
  value: string
}

function formatUserLabel(user: AssignableUserOption): string {
  return user.displayName ? `${user.displayName} (${user.email})` : user.email
}

function getUserInitial(user: AssignableUserOption): string {
  const source = user.displayName?.trim() || user.email
  return source.charAt(0).toUpperCase() || '?'
}

export function UserSearchSelect({
  apiRoute,
  ariaLabel = 'Assign task to',
  disabled = false,
  initialUsers,
  onChange,
  placeholder = 'Assign to...',
  value,
}: UserSearchSelectProps): React.ReactElement {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [remoteUsers, setRemoteUsers] = useState<AssignableUserOption[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const handleSearchChange = (nextValue: string) => {
    setSearch(nextValue)
    if (!nextValue.trim()) {
      abortRef.current?.abort()
      setRemoteUsers([])
      setIsSearching(false)
    }
  }

  useEffect(() => {
    if (!open) return

    const trimmed = search.trim()
    if (!trimmed) {
      return
    }

    const timer = setTimeout(() => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setIsSearching(true)

      fetch(`${apiRoute}/users/mention-search?query=${encodeURIComponent(trimmed)}`, {
        credentials: 'include',
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { docs?: AssignableUserOption[]; users?: AssignableUserOption[] } | null) => {
          const list = Array.isArray(data?.docs)
            ? data.docs
            : Array.isArray(data?.users)
              ? data.users
              : []
          setRemoteUsers(list)
        })
        .catch((err: unknown) => {
          if ((err as Error)?.name !== 'AbortError') {
            setRemoteUsers([])
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsSearching(false)
          }
        })
    }, 200)

    return () => {
      clearTimeout(timer)
      abortRef.current?.abort()
    }
  }, [apiRoute, open, search])

  const allKnownUsers = useMemo(() => {
    const map = new Map<string, AssignableUserOption>()
    for (const u of initialUsers) {
      map.set(String(u.id), u)
    }
    for (const u of remoteUsers) {
      map.set(String(u.id), u)
    }
    return Array.from(map.values())
  }, [initialUsers, remoteUsers])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return allKnownUsers
    return allKnownUsers.filter((u) => {
      const nameMatch = u.displayName?.toLowerCase().includes(q)
      const emailMatch = u.email.toLowerCase().includes(q)
      return Boolean(nameMatch || emailMatch)
    })
  }, [allKnownUsers, search])

  const selectedUser = useMemo(
    () => allKnownUsers.find((u) => String(u.id) === value) ?? null,
    [allKnownUsers, value]
  )

  const triggerLabel = selectedUser ? formatUserLabel(selectedUser) : value ? `User #${value}` : 'Unassigned'

  return (
    <Popover
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          handleSearchChange('')
        }
      }}
      open={open}
    >
      <PopoverTrigger asChild>
        <Button
          aria-expanded={open}
          aria-label={ariaLabel}
          className="h-8 w-full justify-between px-2.5 font-normal"
          disabled={disabled}
          role="combobox"
          type="button"
          variant="outline"
        >
          <span
            className={cn(
              'truncate text-left text-[12.5px]',
              !value && 'text-muted-foreground'
            )}
          >
            {value ? triggerLabel : placeholder === 'Assign to...' ? 'Unassigned' : placeholder}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[240px]">
        <Command shouldFilter={false}>
          <CommandInput
            onValueChange={handleSearchChange}
            placeholder="Search user by name or email..."
            value={search}
          />
          <CommandList>
            <CommandGroup>
              {!search.trim() && (
                <CommandItem
                  onSelect={() => {
                    onChange('')
                    setOpen(false)
                  }}
                  value="__unassigned__"
                >
                  <UserX className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="flex-1 truncate text-muted-foreground">Unassigned</span>
                  <Check
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      value === '' ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </CommandItem>
              )}

              {filteredUsers.map((u) => {
                const idStr = String(u.id)
                const isSelected = value === idStr
                return (
                  <CommandItem
                    key={idStr}
                    onSelect={() => {
                      onChange(idStr)
                      setOpen(false)
                    }}
                    value={idStr}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-secondary-foreground"
                    >
                      {getUserInitial(u)}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[12.5px] font-medium leading-tight">
                        {u.displayName || u.email.split('@')[0]}
                      </span>
                      <span className="truncate text-[11px] leading-tight text-muted-foreground">
                        {u.email}
                      </span>
                    </div>
                    <Check
                      className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        isSelected ? 'opacity-100' : 'opacity-0'
                      )}
                    />
                  </CommandItem>
                )
              })}
            </CommandGroup>

            {isSearching && (
              <div className="flex items-center justify-center gap-1.5 py-2 text-[11.5px] text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Searching users...</span>
              </div>
            )}

            {!isSearching && filteredUsers.length === 0 && (
              <CommandEmpty>No matching users found.</CommandEmpty>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
