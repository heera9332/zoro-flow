import '@/styles/tailwind-admin.css'

import Image from 'next/image'
import React from 'react'

export function BrandIcon(): React.ReactElement {
  return (
    <Image
      alt="Zoro Flow"
      className="block h-full w-full rounded-[3px] object-cover"
      height={24}
      src="/assets/images/zoro.png"
      unoptimized
      width={24}
    />
  )
}
