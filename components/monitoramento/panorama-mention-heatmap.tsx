'use client'

import { useMemo, useState } from 'react'
import {
  PanoramaNewsDayModal,
  type PanoramaNewsDaySelection,
} from '@/components/monitoramento/panorama-news-day-modal'
import {
  heatmapCellColor,
  heatmapCellTextColor,
  heatmapGlobalMax,
  heatmapLegendBaseColor,
  heatmapRowMax,
  type HeatmapScaleMode,
} from '@/lib/monitoramento-heatmap-colors'
import type { PanoramaHeatmapRow } from '@/lib/monitoramento-panorama-charts'
import { TseSegmentado } from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'

function formatDayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
}

function formatHeatmapCellValue(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return ''
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}mi`
  }
  if (value >= 10_000) {
    return `${Math.round(value / 1_000).toLocaleString('pt-BR')}mil`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}mil`
  }
  return Math.round(value).toLocaleString('pt-BR')
}

/** Contraste do texto sobre a intensidade da célula — baseado na luminância real. */
function heatmapValueTone(
  baseHex: string,
  value: number,
  scaleMax: number,
  mode: HeatmapScaleMode,
  comparativeBase?: string,
): 'on-dark' | 'on-light' {
  const color = heatmapCellTextColor(baseHex, value, scaleMax, mode, comparativeBase)
  return color === '#ffffff' ? 'on-dark' : 'on-light'
}

interface PanoramaMentionHeatmapProps {
  dates: string[]
  rows: PanoramaHeatmapRow[]
  metricLabel: string
  className?: string
  /** Abre modal de matérias ao clicar (só Google News). */
  enableNewsModal?: boolean
  scaleMode?: HeatmapScaleMode
  onScaleModeChange?: (mode: HeatmapScaleMode) => void
  /** Oculta os botões de escala (use com toggle no cabeçalho do card). */
  hideScaleControls?: boolean
  /** Layout mais estreito (ex.: War Room com 7 dias). */
  compact?: boolean
  /**
   * Força o máximo do modo comparativo (ex.: página parcial do heatmap —
   * mantém a escala igual à da lista completa).
   */
  comparativeMax?: number
  /** Exibe o valor numérico dentro de cada célula. */
  showValues?: boolean
  /**
   * Estica linhas/células para ocupar a altura do container
   * (ex.: Comparativo candidatos no Copiloto Redes).
   */
  fillAvailableHeight?: boolean
  /** Cor base do modo “Todos” (default coral IPT; WR usa azul institucional). */
  comparativeBaseColor?: string
}

export function PanoramaHeatmapScaleToggle({
  scaleMode,
  onScaleModeChange,
  className,
}: {
  scaleMode: HeatmapScaleMode
  onScaleModeChange: (mode: HeatmapScaleMode) => void
  className?: string
}) {
  return (
    <div className={cn('shrink-0', className)} aria-label="Modo de escala">
      <TseSegmentado<HeatmapScaleMode>
        valor={scaleMode}
        onChange={onScaleModeChange}
        opcoes={[
          { id: 'comparative', label: 'Todos' },
          { id: 'individual', label: 'Por candidato' },
        ]}
      />
    </div>
  )
}

export function PanoramaMentionHeatmap({
  dates,
  rows,
  metricLabel,
  className,
  enableNewsModal = true,
  scaleMode: scaleModeProp,
  onScaleModeChange,
  hideScaleControls = false,
  compact = false,
  comparativeMax,
  showValues = false,
  fillAvailableHeight = false,
  comparativeBaseColor,
}: PanoramaMentionHeatmapProps) {
  const [internalScaleMode, setInternalScaleMode] = useState<HeatmapScaleMode>('comparative')
  const scaleMode = scaleModeProp ?? internalScaleMode
  const setScaleMode = onScaleModeChange ?? setInternalScaleMode
  const [selection, setSelection] = useState<PanoramaNewsDaySelection | null>(null)

  const globalMax = useMemo(() => {
    const fromRows = heatmapGlobalMax(rows.map((row) => row.values))
    if (typeof comparativeMax === 'number' && Number.isFinite(comparativeMax) && comparativeMax > 0) {
      return Math.max(comparativeMax, fromRows)
    }
    return fromRows
  }, [rows, comparativeMax])
  const legendBase = heatmapLegendBaseColor(scaleMode, comparativeBaseColor)

  const monthTicks: Array<{ index: number; label: string }> = []
  let lastMonth = ''
  dates.forEach((date, index) => {
    const month = date.slice(0, 7)
    if (month !== lastMonth) {
      monthTicks.push({
        index,
        label: new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }),
      })
      lastMonth = month
    }
  })

  const dayTicks = compact
    ? dates.map((date, index) => ({
        index,
        label: new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit' }),
      }))
    : dates
        .map((date, index) => ({
          index,
          label: new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit' }),
        }))
        .filter((tick) => tick.index % Math.max(1, Math.ceil(dates.length / 8)) === 0)

  const metricWord = metricLabel.toLowerCase()
  const nameColClass = compact
    ? fillAvailableHeight
      ? 'w-[104px] min-[900px]:w-[132px]'
      : 'w-[104px]'
    : 'w-[112px]'
  const axisPadClass = compact
    ? fillAvailableHeight
      ? 'pl-[112px] min-[900px]:pl-[140px]'
      : 'pl-[112px]'
    : 'pl-[120px]'
  const nameTypeClass = compact
    ? 'leading-snug font-bold text-[var(--tse-text)]'
    : 'text-[12px] font-semibold text-[var(--tse-text)]'
  const mutedTypeClass = compact
    ? 'leading-snug text-[var(--tse-muted)]'
    : 'text-[10px] text-[var(--tse-muted)]'
  const rowGapClass = compact ? 'mb-1' : 'mb-1'
  const cellGapClass = compact ? 'gap-1' : 'gap-[3px]'
  const cellHeightClass = compact
    ? fillAvailableHeight
      ? 'h-full min-h-[18px]'
      : 'h-[16px]'
    : 'h-[14px]'

  return (
    <div
      className={cn(
        'flex w-full flex-col',
        fillAvailableHeight ? 'h-full min-h-0' : 'h-auto',
        compact ? 'gap-1.5' : 'gap-2',
        className,
      )}
    >
      {!hideScaleControls ? (
        <PanoramaHeatmapScaleToggle scaleMode={scaleMode} onScaleModeChange={setScaleMode} />
      ) : null}

      {enableNewsModal && !compact ? (
        <p className="shrink-0 text-[12px] leading-snug text-[var(--tse-muted)]">
          Clique em um dia para ver as matérias
        </p>
      ) : null}

      <div
        className={cn(
          'flex w-full flex-col justify-start',
          fillAvailableHeight
            ? 'min-h-0 flex-1 overflow-x-hidden'
            : compact
              ? 'overflow-x-auto overflow-y-auto pr-0.5'
              : 'overflow-x-auto',
        )}
      >
        <div
          className={cn(
            'w-full max-w-none',
            compact ? 'min-w-0' : 'min-w-[520px]',
            fillAvailableHeight && 'flex h-full min-h-0 w-full flex-col gap-1.5',
          )}
        >
          {!compact && dayTicks.length > 0 ? (
            <div className={cn('mb-1 flex h-4 shrink-0 gap-2', axisPadClass)}>
              <div className="relative flex min-w-0 flex-1">
                {dayTicks.map((tick) => (
                  <span
                    key={`top-${tick.index}`}
                    className={cn('absolute -translate-x-1/2', mutedTypeClass)}
                    style={{ left: `${((tick.index + 0.5) / Math.max(dates.length, 1)) * 100}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {rows.map((row, rowIndex) => {
            const scaleMax = scaleMode === 'comparative' ? globalMax : heatmapRowMax(row.values)
            return (
              <div
                key={row.slug}
                className={cn(
                  'flex w-full max-w-none items-center gap-2 last:mb-0',
                  fillAvailableHeight ? 'min-h-[18px] flex-1' : rowGapClass,
                )}
              >
                <span
                  className={cn('shrink-0 truncate', nameColClass, nameTypeClass)}
                  title={row.name}
                >
                  {row.name}
                </span>
                <div className={cn('flex h-full min-w-0 flex-1', cellGapClass)}>
                  {row.values.map((value, i) => (
                    <button
                      key={`${row.slug}-${dates[i]}`}
                      type="button"
                      className={cn(
                        'animate-panorama-heatmap-cell min-w-0 flex-1 rounded-[2px] transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tse-olive)]',
                        showValues
                          ? cn(
                              'inline-flex items-center justify-center px-0.5',
                              fillAvailableHeight ? 'h-full min-h-[18px]' : 'h-[18px]',
                            )
                          : cellHeightClass,
                        value > 0 && enableNewsModal ? 'cursor-pointer' : 'cursor-default',
                      )}
                      style={{
                        backgroundColor: heatmapCellColor(
                          row.color,
                          value,
                          scaleMax,
                          scaleMode,
                          comparativeBaseColor
                        ),
                        animationDelay: `${rowIndex * 22 + i * 5}ms`,
                      }}
                      title={[
                        row.name,
                        formatDayLabel(dates[i]),
                        value > 0
                          ? `${value} ${metricWord}`
                          : `Sem ${metricWord}`,
                        value > 0 && enableNewsModal ? 'Clique para ver matérias' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      aria-label={`${row.name}, ${formatDayLabel(dates[i])}: ${value} ${metricWord}`}
                      disabled={value <= 0 || !enableNewsModal}
                      onClick={(e) => {
                        if (value <= 0 || !enableNewsModal) return
                        const rect = e.currentTarget.getBoundingClientRect()
                        setSelection({
                          slug: row.slug,
                          name: row.name,
                          date: dates[i],
                          count: value,
                          anchor: {
                            x: rect.left + rect.width / 2,
                            y: rect.top + rect.height / 2,
                          },
                        })
                      }}
                    >
                      {showValues ? (
                        <span
                          className={cn(
                            'pointer-events-none select-none font-semibold leading-none tabular-nums tracking-tight',
                            fillAvailableHeight ? 'text-[10px] min-[900px]:text-[11px]' : 'text-[9px]',
                            heatmapValueTone(
                              row.color,
                              value,
                              scaleMax,
                              scaleMode,
                              comparativeBaseColor,
                            ) === 'on-dark'
                              ? 'text-white'
                              : 'text-[var(--tse-text)]',
                          )}
                        >
                          {value > 0 ? formatHeatmapCellValue(value) : '0'}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}

          {compact && dayTicks.length > 0 ? (
            <div className={cn('mt-1 flex h-4 shrink-0 gap-2', axisPadClass)}>
              <div className="relative flex min-w-0 flex-1">
                {dayTicks.map((tick) => (
                  <span
                    key={tick.index}
                    className={cn('absolute -translate-x-1/2', mutedTypeClass)}
                    style={{ left: `${((tick.index + 0.5) / Math.max(dates.length, 1)) * 100}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>
          ) : !compact && monthTicks.length > 0 ? (
            <div className={cn('mt-1 flex shrink-0 gap-2', axisPadClass)}>
              <div className="relative flex min-w-0 flex-1">
                {monthTicks.map((tick) => (
                  <span
                    key={tick.index}
                    className={cn('absolute', mutedTypeClass)}
                    style={{ left: `${(tick.index / Math.max(dates.length - 1, 1)) * 100}%` }}
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className={cn('mt-0 flex shrink-0 flex-wrap items-center gap-2', mutedTypeClass)}>
        <span>Menor volume</span>
        <div className="flex gap-[2px]">
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => (
            <div
              key={t}
              className="h-3 w-4 rounded-[2px]"
              style={{
                backgroundColor:
                  t === 0
                    ? '#EEEEEE'
                    : heatmapCellColor(legendBase, t, 1, scaleMode, comparativeBaseColor),
              }}
            />
          ))}
        </div>
        <span>Maior volume</span>
        {scaleMode === 'individual' ? (
          <span className="text-[var(--tse-muted)]">· escala por candidato</span>
        ) : null}
      </div>

      {enableNewsModal ? (
        <PanoramaNewsDayModal selection={selection} onClose={() => setSelection(null)} />
      ) : null}
    </div>
  )
}
