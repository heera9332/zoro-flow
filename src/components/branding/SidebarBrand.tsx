'use client'

import '@/styles/tailwind-admin.css'

import { Link, useConfig } from '@payloadcms/ui'
import Image from 'next/image'
import React from 'react'

export function SidebarBrand(): React.ReactElement {
  const { config } = useConfig()
  const adminRoute = config?.routes?.admin || '/admin'

  return (
    <div className="mb-3 border-b border-[var(--theme-elevation-150)] pb-3">
      <Link
        className="flex items-center gap-2.5 rounded-[var(--style-radius-m,6px)] px-2 py-1.5 text-[var(--theme-text)] no-underline transition-colors hover:bg-[var(--theme-elevation-100)] hover:no-underline focus-visible:outline-none"
        href={adminRoute}
        prefetch={false}
      >
        <Image
          alt="Zoro Flow"
          className="h-7 w-7 shrink-0 rounded-[var(--style-radius-s,6px)] object-cover ring-1 ring-black/10 dark:ring-white/15"
          height={28}
          src="/assets/images/zoro.png"
          unoptimized
          width={28}
        />
        <span className="truncate text-[15px] font-semibold tracking-tight text-[var(--theme-elevation-1000)]">
          Zoro Flow
        </span>
      </Link>
    </div>
  )
}
