import '@/styles/tailwind-admin.css'

import Image from 'next/image'
import React from 'react'

export function BrandLogo(): React.ReactElement {
  return (
    <div className="inline-flex items-center justify-center gap-3 select-none">
      <Image
        alt="Zoro Flow"
        className="h-11 w-11 rounded-[var(--style-radius-m,8px)] object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15"
        height={44}
        priority
        src="/assets/images/zoro.png"
        unoptimized
        width={44}
      />
      <span className="text-[22px] font-semibold tracking-tight text-[var(--theme-elevation-1000)]">
        Zoro Flow
      </span>
    </div>
  )
}
