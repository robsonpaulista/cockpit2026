import { cn } from '@/lib/utils'

/** Marca alinhada à home/login: Unbounded · COCKPIT preto + X amarelo. */
export function TopbarBrandBlock({
  className,
  compact = false,
  size = 'sm',
}: {
  className?: string
  /** Só o monograma CX (sidebar recolhida). */
  compact?: boolean
  /** `lg` para hero (ex.: boas-vindas). */
  size?: 'sm' | 'lg'
}) {
  const grande = size === 'lg'
  const markFont = {
    fontFamily: 'var(--font-unbounded), Unbounded, system-ui, sans-serif',
  } as const

  if (compact) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full bg-[#0E1012]',
          grande ? 'h-10 w-10' : 'h-7 w-7',
          className,
        )}
        aria-label="Cockpit X"
        data-brand-wordmark="cockpit-x"
        data-topbar-brand="cx"
      >
        <span
          className={cn('font-extrabold leading-none tracking-tight', grande ? 'text-[12px]' : 'text-[10px]')}
          style={markFont}
        >
          <span data-cx-mark="cockpit" className="text-[var(--cockpit-top-bg,#EBB402)]">
            C
          </span>
          <span data-cx-mark="x" className="text-[#EBB402]">
            X
          </span>
        </span>
      </span>
    )
  }

  if (grande) {
    return (
      <div
        className={cn('flex min-w-0 flex-col items-center text-center', className)}
        data-brand-wordmark="cockpit-x"
        data-brand-hero="true"
        data-topbar-brand="full"
      >
        <p
          className="m-0 flex items-baseline justify-center gap-[0.18em] font-extrabold leading-none tracking-[-0.02em]"
          style={{
            ...markFont,
            fontSize: 'clamp(5.5rem, 14vw, 9.5rem)',
            fontWeight: 800,
            lineHeight: 0.9,
          }}
          aria-label="Cockpit X"
        >
          <span data-cx-mark="cockpit" className="text-black" style={{ fontSize: 'inherit' }}>
            COCKPIT
          </span>
          <span data-cx-mark="x" className="text-[#EBB402]" style={{ fontSize: 'inherit' }}>
            X
          </span>
        </p>
      </div>
    )
  }

  return (
    <div
      className={cn('flex min-w-0 flex-col justify-center leading-none text-left', className)}
      data-brand-wordmark="cockpit-x"
      data-topbar-brand="full"
    >
      <span
        className="truncate text-[15px] font-extrabold tracking-[-0.02em] sm:text-[16px]"
        aria-label="Cockpit X"
        style={markFont}
      >
        <span data-cx-mark="cockpit" className="text-black">
          COCKPIT
        </span>
        <span data-cx-mark="x" className="ml-[0.18em] text-[#EBB402]">
          X
        </span>
      </span>
      <span
        className="mt-1 truncate text-[9px] font-bold uppercase tracking-[0.18em] text-[#0E1012]"
        style={{ fontFamily: 'var(--font-manrope), Manrope, system-ui, sans-serif' }}
        data-topbar-brand="subtitle"
      >
        Central de comando
      </span>
    </div>
  )
}
