'use client'

import { useCallback, useMemo, useState } from 'react'
import { PanoramaKpiStripTse } from '@/components/monitoramento/panorama-kpi-strip-tse'
import { PanoramaPlatformChart } from '@/components/monitoramento/panorama-platform-chart'
import {
  PanoramaSharedLegend,
  type PanoramaLegendItem,
} from '@/components/monitoramento/panorama-shared-legend'
import { TseCarregando, TseVazio } from '@/components/tse/tse-ui'
import type { PanoramaModel } from '@/lib/monitoramento-panorama'
import type { PanoramaPlatformChart as PanoramaChartModel } from '@/lib/monitoramento-panorama-charts'
import { cn } from '@/lib/utils'

function chartsByTier(charts: PanoramaChartModel[], tier: 'detail' | 'simple'): PanoramaChartModel[] {
  return charts.filter((chart) => chart.layoutTier === tier)
}

function legendFromCharts(charts: PanoramaChartModel[]): PanoramaLegendItem[] {
  const seen = new Map<string, PanoramaLegendItem>()
  for (const chart of charts) {
    for (const line of chart.lines) {
      if (!seen.has(line.slug)) {
        seen.set(line.slug, { slug: line.slug, name: line.name, color: line.color })
      }
    }
  }
  return Array.from(seen.values())
}

type Props = {
  panorama: PanoramaModel
  loading?: boolean
  refreshing?: boolean
  animationEpoch?: number
}

export function PanoramaBoardTse({
  panorama,
  loading = false,
  refreshing = false,
  animationEpoch = 0,
}: Props) {
  const [hiddenSlugs, setHiddenSlugs] = useState<Set<string>>(() => new Set())

  const toggleSlug = useCallback((slug: string) => {
    setHiddenSlugs((prev) => {
      const next = new Set(prev)
      if (next.has(slug)) next.delete(slug)
      else next.add(slug)
      return next
    })
  }, [])

  const resetHidden = useCallback(() => setHiddenSlugs(new Set()), [])

  const detailCharts = useMemo(() => chartsByTier(panorama.charts, 'detail'), [panorama.charts])
  const simpleCharts = useMemo(() => chartsByTier(panorama.charts, 'simple'), [panorama.charts])
  const legendItems = useMemo(() => legendFromCharts(simpleCharts), [simpleCharts])

  if (loading && panorama.columns.length === 0) {
    return <TseCarregando texto="Carregando panorama…" />
  }

  if (panorama.columns.length === 0) {
    return (
      <TseVazio>
        Cadastre candidatos ativos e colete dados nas abas YouTube, Google News, Instagram, Meta Ads e Buscas.
      </TseVazio>
    )
  }

  return (
    <div className={cn('flex flex-col gap-4 transition-opacity duration-300', refreshing && 'opacity-80')}>
      <PanoramaKpiStripTse cards={panorama.platformKpis} />

      {detailCharts.length > 0 ? (
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {detailCharts.map((chart) => (
            <PanoramaPlatformChart
              key={`${chart.id}-${animationEpoch}`}
              chart={chart}
              animationEpoch={animationEpoch}
            />
          ))}
        </div>
      ) : null}

      {simpleCharts.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="grid items-stretch gap-3 md:grid-cols-2 xl:grid-cols-3">
            {simpleCharts.map((chart) => (
              <PanoramaPlatformChart
                key={`${chart.id}-${animationEpoch}`}
                chart={chart}
                animationEpoch={animationEpoch}
                hiddenSlugs={hiddenSlugs}
                hideLocalLegend
              />
            ))}
          </div>
          <PanoramaSharedLegend
            items={legendItems}
            hiddenSlugs={hiddenSlugs}
            onToggle={toggleSlug}
            onReset={resetHidden}
          />
        </div>
      ) : null}
    </div>
  )
}
