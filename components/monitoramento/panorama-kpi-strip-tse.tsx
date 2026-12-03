'use client'

import { Instagram, Megaphone, Newspaper, Search, Youtube, type LucideIcon } from 'lucide-react'
import { tseCardClass } from '@/components/tse/tse-ui'
import type { PanoramaPlatformId } from '@/lib/monitoramento-panorama-charts'
import type { PanoramaPlatformKpiCard } from '@/lib/monitoramento-panorama-kpis'
import { cn } from '@/lib/utils'

const PLATFORM_ORDER: PanoramaPlatformId[] = [
  'google-news',
  'instagram',
  'youtube',
  'google-trends',
  'meta-ads',
]

const PLATFORM_ICONS: Record<PanoramaPlatformId, LucideIcon> = {
  'google-news': Newspaper,
  instagram: Instagram,
  youtube: Youtube,
  'google-trends': Search,
  'meta-ads': Megaphone,
}

const PLATFORM_LABELS: Partial<Record<PanoramaPlatformId, string>> = {
  'google-trends': 'Buscas (Google Trends)',
}

export function PanoramaKpiStripTse({ cards }: { cards: PanoramaPlatformKpiCard[] }) {
  if (cards.length === 0) return null

  const ordered = PLATFORM_ORDER.map((id) => cards.find((c) => c.platformId === id)).filter(
    (c): c is PanoramaPlatformKpiCard => Boolean(c),
  )

  return (
    <section aria-label="Indicadores por plataforma">
      <div className="grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {ordered.map((card) => {
          const Icone = PLATFORM_ICONS[card.platformId]
          const primario = card.insights[0]
          const secundario = card.insights[1]
          const platformLabel = PLATFORM_LABELS[card.platformId] ?? card.platformLabel
          const isStable = secundario && !secundario.name

          return (
            <article
              key={card.platformId}
              className={cn(
                tseCardClass,
                'flex min-h-[9rem] min-w-0 flex-col gap-0',
                card.empty && 'opacity-70',
              )}
            >
              <div className="flex items-start gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tse-yellow-soft)] text-[var(--tse-gold-text)]">
                  <Icone className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[13px] font-semibold leading-snug text-[var(--tse-text)]">
                    {platformLabel}
                  </h3>
                </div>
              </div>

              {card.empty || !primario ? (
                <p className="mt-auto pt-3 text-[12px] text-[var(--tse-muted)]">
                  Sem dados suficientes no período.
                </p>
              ) : (
                <div className="mt-3 flex flex-1 flex-col">
                  <p className="text-[24px] font-black leading-none tracking-tight tabular-nums text-[var(--tse-text)] sm:text-[26px]">
                    {primario.text}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[var(--tse-muted)]">
                    {card.metricLabel}
                  </p>
                  {primario.name ? (
                    <p className="mt-1.5 truncate text-[12px] font-medium text-[var(--tse-text)]" title={primario.name}>
                      <span className="text-[var(--tse-muted)]">Líder · </span>
                      {primario.name}
                    </p>
                  ) : null}

                  {secundario ? (
                    <div className="mt-auto border-t border-[#EEEEEE] pt-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--tse-muted)]">
                        {secundario.badgeLabel}
                      </p>
                      {isStable ? (
                        <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">{secundario.text}</p>
                      ) : (
                        <div className="mt-0.5 flex min-w-0 items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-[12px] font-medium text-[var(--tse-text)]">
                            {secundario.name}
                          </span>
                          <span
                            className={cn(
                              'shrink-0 text-[12px] font-semibold tabular-nums',
                              secundario.badge === 'growth'
                                ? 'text-[var(--tse-green)]'
                                : 'text-[var(--tse-muted)]',
                            )}
                          >
                            {secundario.text}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
