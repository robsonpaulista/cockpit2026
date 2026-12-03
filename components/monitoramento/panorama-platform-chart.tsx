'use client'

import { useMemo, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Instagram, Megaphone, Newspaper, Search, X, Youtube } from 'lucide-react'
import type { TooltipProps } from 'recharts'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PanoramaInstagramTable } from '@/components/monitoramento/panorama-instagram-table'
import {
  PanoramaHeatmapScaleToggle,
  PanoramaMentionHeatmap,
} from '@/components/monitoramento/panorama-mention-heatmap'
import { PanoramaYoutubeChart } from '@/components/monitoramento/panorama-youtube-chart'
import { TrendsSearchContextList } from '@/components/trends-radar/trends-search-context-block'
import { PANORAMA_TSE_CHART } from '@/components/monitoramento/panorama-tse-chrome'
import { TseCard } from '@/components/tse/tse-ui'
import type { HeatmapScaleMode } from '@/lib/monitoramento-heatmap-colors'
import type { PanoramaMetaAdsPeriodTotal, PanoramaPlatformChart, PanoramaPlatformId } from '@/lib/monitoramento-panorama-charts'
import { cn } from '@/lib/utils'

const PLATFORM_ICONS: Record<PanoramaPlatformId, LucideIcon> = {
  youtube: Youtube,
  'google-news': Newspaper,
  instagram: Instagram,
  'google-trends': Search,
  'meta-ads': Megaphone,
}

/** Altura compacta do card simples (YouTube / Trends / Meta). */
const PANORAMA_CHART_CARD_HEIGHT_SIMPLE = 'min-h-[280px] h-[300px]'

const LINE_ANIMATION_DURATION = 680
const LINE_ANIMATION_STAGGER_MS = 90

function panoramaLineAnimationProps(lineIndex: number) {
  return {
    isAnimationActive: true as const,
    animationDuration: LINE_ANIMATION_DURATION,
    animationBegin: lineIndex * LINE_ANIMATION_STAGGER_MS,
    animationEasing: 'ease-out' as const,
  }
}

function formatDateLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
}

function formatCompactCount(value: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value)
}

function formatValue(value: number, metricLabel: string, platformId?: PanoramaPlatformId): [string, string] {
  if (platformId === 'meta-ads') {
    return [formatCompactCount(value), metricLabel]
  }
  return [new Intl.NumberFormat('pt-BR').format(value), metricLabel]
}

type MetaAdsPointSelection = {
  slug: string
  date: string
  value: number
}

function MetaAdsPointDetail({
  selection,
  periodTotals,
  lines,
  onClose,
  className,
}: {
  selection: MetaAdsPointSelection
  periodTotals?: PanoramaMetaAdsPeriodTotal[]
  lines: PanoramaPlatformChart['lines']
  onClose?: () => void
  className?: string
}) {
  const line = lines.find((l) => l.slug === selection.slug)
  const lineTotal = periodTotals?.find((t) => t.slug === selection.slug)
  const displayName = line?.name ?? selection.slug
  const displayColor = line?.color ?? 'var(--tse-olive)'

  return (
    <div className={cn('rounded-lg border border-[var(--tse-border)] bg-[var(--tse-bar)] px-3 py-2.5 text-[13px]', className)}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-[var(--tse-text)]">{formatDateLabel(selection.date)}</p>
          <p className="mt-1 font-medium" style={{ color: displayColor }}>
            {displayName}
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded p-0.5 text-[var(--tse-muted)] hover:bg-white hover:text-[var(--tse-text)]"
            aria-label="Fechar detalhe"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      <p className="mt-1.5 text-[var(--tse-muted)]">
        Anúncios iniciados no dia:{' '}
        <span className="font-medium text-[var(--tse-text)]">
          {Number.isFinite(selection.value) && selection.value > 0
            ? formatCompactCount(selection.value)
            : '—'}
        </span>
      </p>
      {lineTotal ? (
        <div className="mt-2 border-t border-[var(--tse-border)] pt-2 text-[12px] text-[var(--tse-muted)]">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Total no período</p>
          <p className="mt-1">
            Ativos: <span className="font-medium text-[var(--tse-text)]">{formatCompactCount(lineTotal.activeCount)}</span>
          </p>
          {lineTotal.spendLabel !== '—' ? (
            <p className="mt-0.5">
              Investido: <span className="font-medium text-[var(--tse-text)]">{lineTotal.spendLabel}</span>
            </p>
          ) : null}
          {lineTotal.impressionsLabel ? (
            <p className="mt-0.5">
              Imp.: <span className="font-medium text-[var(--tse-text)]">{lineTotal.impressionsLabel}</span>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function MetaAdsBarTooltip({
  active,
  payload,
  label,
  lines,
}: TooltipProps<number, string> & { lines: PanoramaPlatformChart['lines'] }) {
  if (!active || !payload?.length || label == null) return null
  const date = String(label)
  const entries = payload
    .map((item) => {
      const slug = String(item.dataKey ?? '')
      const line = lines.find((l) => l.slug === slug)
      const value = Number(item.value ?? 0)
      if (!line || value <= 0) return null
      return { line, value }
    })
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .sort((a, b) => b.value - a.value)

  if (entries.length === 0) return null

  return (
    <div className="max-w-[240px] rounded-lg border border-[var(--tse-border)] bg-white px-3 py-2.5 text-[13px] shadow-sm">
      <p className="mb-1.5 font-semibold text-[var(--tse-text)]">{formatDateLabel(date)}</p>
      {entries.map((entry) => (
        <div key={entry.line.slug} className="flex items-center justify-between gap-3 py-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: entry.line.color }} />
            <span className="truncate">{entry.line.name}</span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">{formatCompactCount(entry.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function PanoramaTrendsLegacyLineChart({
  chart,
  hiddenSlugs,
  hideLocalLegend = false,
}: {
  chart: PanoramaPlatformChart
  hiddenSlugs?: ReadonlySet<string>
  hideLocalLegend?: boolean
}) {
  const visibleLines = useMemo(
    () => chart.lines.filter((line) => !hiddenSlugs?.has(line.slug)),
    [chart.lines, hiddenSlugs],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-[160px] w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chart.chartData} margin={{ top: 2, right: 6, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={PANORAMA_TSE_CHART.grade} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDateLabel}
              tick={{ fontSize: 11, fill: PANORAMA_TSE_CHART.tick }}
              minTickGap={24}
            />
            <YAxis
              tick={{ fontSize: 11, fill: PANORAMA_TSE_CHART.tick }}
              width={36}
              allowDecimals={false}
              domain={[0, 100]}
            />
            <Tooltip
              labelFormatter={(v) => formatDateLabel(String(v))}
              formatter={(value: number, _name, item) => {
                const line = chart.lines.find((l) => l.slug === item.dataKey)
                return formatValue(value, line?.name ?? chart.metricLabel, chart.id)
              }}
              contentStyle={PANORAMA_TSE_CHART.tooltip}
            />
            {visibleLines.map((line, lineIndex) => (
              <Line
                key={line.slug}
                type="linear"
                dataKey={line.slug}
                name={line.name}
                stroke={line.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
                connectNulls
                {...panoramaLineAnimationProps(lineIndex)}
              />
            ))}
          </LineChart>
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
      {chart.searchContexts && chart.searchContexts.length > 0 ? (
        <div className="mt-2 max-h-[100px] shrink-0 overflow-y-auto">
          <TrendsSearchContextList contexts={chart.searchContexts} />
        </div>
      ) : null}
    </div>
  )
}

export function MetaAdsPanoramaBarChart({
  chart,
  hiddenSlugs,
  hideLocalLegend = false,
}: {
  chart: PanoramaPlatformChart
  hiddenSlugs?: ReadonlySet<string>
  hideLocalLegend?: boolean
}) {
  const [selection, setSelection] = useState<MetaAdsPointSelection | null>(null)

  const visibleLines = useMemo(
    () => chart.lines.filter((line) => !hiddenSlugs?.has(line.slug)),
    [chart.lines, hiddenSlugs],
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-1.5 max-h-[56px] min-h-[28px] shrink-0 overflow-y-auto">
        {selection ? (
          <MetaAdsPointDetail
            selection={selection}
            lines={chart.lines}
            periodTotals={chart.periodTotals}
            onClose={() => setSelection(null)}
          />
        ) : (
          <p className="text-[11px] leading-snug text-[var(--tse-muted)]">
            Clique em uma barra para ver anúncios do dia e total no período.
          </p>
        )}
      </div>

      <div className="min-h-[150px] w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chart.chartData}
            margin={{ top: 2, right: 6, left: 0, bottom: 0 }}
            onClick={() => setSelection(null)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={PANORAMA_TSE_CHART.grade} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDateLabel}
              tick={{ fontSize: 11, fill: PANORAMA_TSE_CHART.tick }}
              minTickGap={24}
            />
            <YAxis
              tick={{ fontSize: 11, fill: PANORAMA_TSE_CHART.tick }}
              width={36}
              allowDecimals={false}
              tickFormatter={(v) => formatCompactCount(v)}
            />
            <Tooltip
              cursor={{ fill: 'rgba(2, 43, 58, 0.04)' }}
              content={<MetaAdsBarTooltip lines={visibleLines} />}
            />
            {visibleLines.map((line) => (
              <Bar
                key={line.slug}
                dataKey={line.slug}
                name={line.name}
                stackId="ads"
                fill={line.color}
                maxBarSize={14}
                isAnimationActive={false}
                cursor="pointer"
                onClick={(data) => {
                  const payload = data as { date?: string; [key: string]: unknown }
                  const date = String(payload?.date ?? '')
                  const value = Number(payload?.[line.slug] ?? 0)
                  if (!date || value <= 0) return
                  setSelection({ slug: line.slug, date, value })
                }}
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
    </div>
  )
}

interface PanoramaPlatformChartProps {
  chart: PanoramaPlatformChart
  className?: string
  staggerIndex?: number
  animationEpoch?: number
  /** Cor base do heatmap comparativo (opcional). */
  heatmapComparativeBase?: string
  /** Séries ocultas pela legenda compartilhada (só gráficos simples). */
  hiddenSlugs?: ReadonlySet<string>
  /** Oculta legenda local quando há legenda compartilhada. */
  hideLocalLegend?: boolean
}

export function PanoramaPlatformChart({
  chart,
  className,
  animationEpoch = 0,
  heatmapComparativeBase,
  hiddenSlugs,
  hideLocalLegend = false,
}: PanoramaPlatformChartProps) {
  const Icon = PLATFORM_ICONS[chart.id]
  const isMetaAds = chart.id === 'meta-ads'
  const isYoutube = chart.id === 'youtube'
  const isHeatmap = chart.chartType === 'heatmap'
  const isTable = chart.chartType === 'table'
  const isDetailLayout = chart.layoutTier === 'detail'
  const [heatmapScaleMode, setHeatmapScaleMode] = useState<HeatmapScaleMode>('comparative')

  return (
    <TseCard
      className={cn(
        'flex flex-col overflow-hidden',
        isDetailLayout ? 'min-h-0 self-start' : PANORAMA_CHART_CARD_HEIGHT_SIMPLE,
        (isTable || !isDetailLayout) && 'p-3',
        className,
      )}
      titulo={
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-0.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
          <Icon className="h-4 w-4 text-[var(--tse-gold-text)]" aria-hidden />
          {chart.title}
        </span>
      }
      subtitulo={isYoutube ? undefined : chart.subtitle}
      acao={
        isHeatmap && !chart.empty ? (
          <PanoramaHeatmapScaleToggle
            scaleMode={heatmapScaleMode}
            onScaleModeChange={setHeatmapScaleMode}
          />
        ) : undefined
      }
    >
      <div className={cn('flex min-h-0 flex-1 flex-col', isTable ? 'mt-1.5' : 'mt-2')}>
        {chart.empty ? (
          <div className="flex min-h-[140px] flex-1 items-center justify-center rounded-xl border-2 border-dashed border-[var(--tse-border)] text-[13px] text-[var(--tse-muted)]">
            {chart.id === 'instagram'
              ? 'Sem posts no período — cadastre @ e rode a coleta na aba Instagram.'
              : 'Sem série histórica — rode a coleta nesta plataforma.'}
          </div>
        ) : isTable && chart.instagramTable ? (
          <PanoramaInstagramTable
            rows={chart.instagramTable}
            animationEpoch={animationEpoch}
            className="min-h-0 flex-1"
          />
        ) : isHeatmap && chart.heatmapDates && chart.heatmapRows ? (
          <PanoramaMentionHeatmap
            dates={chart.heatmapDates}
            rows={chart.heatmapRows}
            metricLabel={chart.metricLabel}
            enableNewsModal={chart.id === 'google-news'}
            scaleMode={heatmapScaleMode}
            onScaleModeChange={setHeatmapScaleMode}
            hideScaleControls
            fillAvailableHeight={false}
            comparativeBaseColor={heatmapComparativeBase}
            className="min-h-0"
          />
        ) : isMetaAds ? (
          <MetaAdsPanoramaBarChart
            chart={chart}
            hiddenSlugs={hiddenSlugs}
            hideLocalLegend={hideLocalLegend}
          />
        ) : isYoutube ? (
          <PanoramaYoutubeChart
            chart={chart}
            className="min-h-0 flex-1"
            hiddenSlugs={hiddenSlugs}
            hideLocalLegend={hideLocalLegend}
          />
        ) : (
          <PanoramaTrendsLegacyLineChart
            chart={chart}
            hiddenSlugs={hiddenSlugs}
            hideLocalLegend={hideLocalLegend}
          />
        )}
      </div>
    </TseCard>
  )
}
