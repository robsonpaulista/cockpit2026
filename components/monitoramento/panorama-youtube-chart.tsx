'use client'

import { useMemo, useState } from 'react'
import type { TooltipProps } from 'recharts'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PanoramaYoutubeMovimentoHeatmap } from '@/components/monitoramento/panorama-youtube-movimento-heatmap'
import { PANORAMA_TSE_CHART } from '@/components/monitoramento/panorama-tse-chrome'
import { TseSegmentado } from '@/components/tse/tse-ui'
import type { PanoramaPlatformChart } from '@/lib/monitoramento-panorama-charts'
import {
  buildYoutubeAbsoluteSeries,
  buildYoutubeMovimentoHeatmap,
  type YoutubePanoramaViewMode,
  youtubePanoramaSubtitle,
} from '@/lib/youtube-panorama-series'
import { cn } from '@/lib/utils'

const MOVIMENTO_HINT =
  'Cada linha usa escala própria. Use para identificar picos e atividade recente, não para comparar volume entre candidatos. Clique em um dia para ver os vídeos.'

function formatDateLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
}

function formatTooltipDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

function formatViews(value: number): string {
  return `${new Intl.NumberFormat('pt-BR').format(value)} views`
}

type YoutubeVolumeTooltipProps = TooltipProps<number, string> & {
  absoluteRows: ReturnType<typeof buildYoutubeAbsoluteSeries>
  lines: PanoramaPlatformChart['lines']
}

function YoutubeVolumeTooltip({ active, payload, label, absoluteRows, lines }: YoutubeVolumeTooltipProps) {
  if (!active || !payload?.length || label == null) return null

  const date = String(label)
  const absoluteRow = absoluteRows.find((row) => row.date === date)
  const entries = payload
    .map((item) => {
      const slug = String(item.dataKey ?? '')
      const line = lines.find((l) => l.slug === slug)
      const absolute = Number(absoluteRow?.[slug] ?? item.value ?? 0)
      if (!line || absolute <= 0) return null
      return { line, absolute }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => b.absolute - a.absolute)

  if (entries.length === 0) return null

  return (
    <div className="max-w-[240px] rounded-lg border border-[var(--tse-border)] bg-white px-3 py-2.5 text-[13px] shadow-sm">
      {entries.map((entry) => (
        <div
          key={entry.line.slug}
          className="border-b border-[#EEEEEE] py-1.5 first:pt-0 last:border-b-0 last:pb-0"
        >
          <p className="font-semibold" style={{ color: entry.line.color }}>
            {entry.line.name}
          </p>
          <p className="mt-0.5 text-[var(--tse-muted)]">{formatTooltipDate(date)}</p>
          <p className="mt-1 font-medium text-[var(--tse-text)]">{formatViews(entry.absolute)}</p>
        </div>
      ))}
    </div>
  )
}

interface PanoramaYoutubeChartProps {
  chart: PanoramaPlatformChart
  className?: string
  hiddenSlugs?: ReadonlySet<string>
  hideLocalLegend?: boolean
}

export function PanoramaYoutubeChart({
  chart,
  className,
  hiddenSlugs,
  hideLocalLegend = false,
}: PanoramaYoutubeChartProps) {
  const [viewMode, setViewMode] = useState<YoutubePanoramaViewMode>('volume')
  const absoluteSeries = useMemo(() => buildYoutubeAbsoluteSeries(chart), [chart])
  const movimentoHeatmap = useMemo(() => buildYoutubeMovimentoHeatmap(chart), [chart])
  const subtitle = youtubePanoramaSubtitle(viewMode)
  const isMovimento = viewMode === 'movimento'

  const visibleLines = useMemo(
    () => chart.lines.filter((line) => !hiddenSlugs?.has(line.slug)),
    [chart.lines, hiddenSlugs],
  )

  const movimentoRows = useMemo(() => {
    if (!hiddenSlugs || hiddenSlugs.size === 0) return movimentoHeatmap.rows
    return movimentoHeatmap.rows.filter((row) => !hiddenSlugs.has(row.slug))
  }, [movimentoHeatmap.rows, hiddenSlugs])

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div className="mb-1.5 flex shrink-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-[var(--tse-muted)]">{subtitle}</p>
        <TseSegmentado<YoutubePanoramaViewMode>
          valor={viewMode}
          onChange={setViewMode}
          opcoes={[
            { id: 'volume', label: 'Volume' },
            { id: 'movimento', label: 'Movimento' },
          ]}
        />
      </div>

      {isMovimento ? (
        <p className="mb-1.5 shrink-0 text-[11px] leading-snug text-[var(--tse-muted)]">{MOVIMENTO_HINT}</p>
      ) : null}

      {isMovimento ? (
        <PanoramaYoutubeMovimentoHeatmap
          dates={movimentoHeatmap.dates}
          rows={movimentoRows}
          className="min-h-0 flex-1"
        />
      ) : (
        <>
          <div className="min-h-[160px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={absoluteSeries} margin={{ top: 2, right: 6, left: 2, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={PANORAMA_TSE_CHART.grade} vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDateLabel}
                  tick={{ fontSize: 11, fill: PANORAMA_TSE_CHART.tick }}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: PANORAMA_TSE_CHART.tick }}
                  width={44}
                  domain={[0, 'auto']}
                  tickFormatter={(value) => formatCompactNumber(Number(value))}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(2, 43, 58, 0.04)' }}
                  content={
                    <YoutubeVolumeTooltip absoluteRows={absoluteSeries} lines={visibleLines} />
                  }
                />
                {visibleLines.map((line) => (
                  <Bar
                    key={line.slug}
                    dataKey={line.slug}
                    name={line.name}
                    stackId="yt"
                    fill={line.color}
                    maxBarSize={18}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {!hideLocalLegend ? (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
              {visibleLines.map((line) => (
                <li key={line.slug} className="flex items-center gap-1.5" title={line.name}>
                  <span className="h-3 w-3 shrink-0" style={{ backgroundColor: line.color }} aria-hidden />
                  {line.name}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  )
}
