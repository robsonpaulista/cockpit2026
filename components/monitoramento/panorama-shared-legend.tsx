'use client'

import { cn } from '@/lib/utils'

export type PanoramaLegendItem = {
  slug: string
  name: string
  color: string
}

type Props = {
  items: PanoramaLegendItem[]
  hiddenSlugs: ReadonlySet<string>
  onToggle: (slug: string) => void
  onReset?: () => void
  className?: string
}

export function PanoramaSharedLegend({ items, hiddenSlugs, onToggle, onReset, className }: Props) {
  if (items.length === 0) return null

  const hasHidden = hiddenSlugs.size > 0

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-1 gap-y-2 rounded-xl border border-[var(--tse-border)] bg-white px-3 py-2.5',
        className,
      )}
      role="group"
      aria-label="Legenda dos candidatos nos gráficos"
    >
      {items.map((item) => {
        const hidden = hiddenSlugs.has(item.slug)
        return (
          <button
            key={item.slug}
            type="button"
            onClick={() => onToggle(item.slug)}
            aria-pressed={!hidden}
            title={hidden ? `Exibir ${item.name}` : `Ocultar ${item.name}`}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium transition-colors hover:bg-[var(--tse-bar)]',
              hidden && 'opacity-40',
            )}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: item.color }}
              aria-hidden
            />
            <span className={cn(hidden && 'line-through')}>{item.name}</span>
          </button>
        )
      })}
      {hasHidden && onReset ? (
        <button
          type="button"
          onClick={onReset}
          className="ml-auto text-[11px] font-semibold text-[var(--tse-olive)] hover:underline"
        >
          Mostrar todos
        </button>
      ) : null}
    </div>
  )
}
