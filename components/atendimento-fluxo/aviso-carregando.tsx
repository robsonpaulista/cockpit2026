'use client'

import { Loader2 } from 'lucide-react'

export function AvisoCarregando({ texto }: { texto: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex items-center gap-3 rounded-[16px] bg-[var(--sig-surface)] px-4 py-3 text-[14px] text-[var(--sig-text-secondary)]"
    >
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--sig-text)]" aria-hidden />
      <span>{texto}</span>
    </div>
  )
}
