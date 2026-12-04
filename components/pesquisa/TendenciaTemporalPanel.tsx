'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
} from 'chart.js'
import type { Chart as ChartJsInstance, ChartEvent, TooltipItem } from 'chart.js'
import { Maximize2, Pin, PinOff, Plus, X } from 'lucide-react'
import {
  computeYAxisMax,
  extractInstitutosFromRow,
  firstSerieValue,
  formatChartAxisLabel,
  formatChartDateLabel,
  formatDeltaLegendText,
  fmtPctPtBR,
  getCandidateLineColor,
  getDatasetStyle,
  getTopActiveCandidates,
  isNsoCandidate,
  lastSerieValue,
  legendDisplayName,
  parseSerieValue,
  serieKeyForCandidate,
} from '@/lib/pesquisa-tendencia-chart-config'
import {
  computeEndLabelRightPadding,
  createPesquisaEndLineLabelsPlugin,
} from '@/lib/pesquisa-tendencia-chart-end-labels-plugin'
import { cn } from '@/lib/utils'
import { TseCarregando, tseBotaoNeutroClass, tseCardClass } from '@/components/tse/tse-ui'
import { TSE_TOKENS } from '@/components/tse/tse-tokens'

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip)

type PesquisaSerieRow = Record<string, string | number | undefined>

interface LegendEntry {
  nome: string
  color: string
  latestValue: number | null
  firstValue: number | null
  singleReading: boolean
  datasetIndex: number
  isNso: boolean
}

type PopupRow = {
  nome: string
  color: string
  value: number
  isNso: boolean
}

type PinnedCard = {
  dataIndex: number
  title: string
  rows: PopupRow[]
}

interface TendenciaTemporalPanelProps {
  pesquisaData: PesquisaSerieRow[]
  candidatos: string[]
  candidatoPadrao: string
  resumoLegendaPorCandidato: Record<string, string>
  onTelaCheia?: () => void
  showHeader?: boolean
  chartHeight?: number
  /** Preenche a altura do container (ex.: modal tela cheia). */
  fillAvailable?: boolean
  loading?: boolean
  emptyMessage?: string
  className?: string
}

const PINNED_PREVIEW_COUNT = 5

/** Chart.js não lê variáveis CSS: cores do canvas vêm direto dos tokens TSE. */
const TSE = TSE_TOKENS as Record<string, string>

function countSeriePoints(data: readonly PesquisaSerieRow[], nome: string): number {
  const key = serieKeyForCandidate(nome)
  return data.reduce((acc, row) => (parseSerieValue(row[key]) !== null ? acc + 1 : acc), 0)
}

function buildPinnedTitle(row: PesquisaSerieRow, fallbackLabel: string): string {
  const dateLabel = formatChartDateLabel(String(row.data ?? ''))
  const institutos = extractInstitutosFromRow(row)
  if (institutos.length === 0) return dateLabel || fallbackLabel
  if (institutos.length === 1) return `${dateLabel} - ${institutos[0]}`
  return `${dateLabel} - ${institutos.join(', ')}`
}

function buildPopupTitle(row: PesquisaSerieRow, fallbackLabel: string): string {
  const dateLabel = formatChartDateLabel(String(row.data ?? ''))
  const institutos = extractInstitutosFromRow(row)
  if (institutos.length === 0) return dateLabel || fallbackLabel
  if (institutos.length === 1) return `${dateLabel} · ${institutos[0]}`
  return `${dateLabel} · ${institutos.join(', ')}`
}

function buildPopupRows(
  dataIndex: number,
  datasetBundle: Array<{ nome: string; color: string; data: Array<number | null> }>,
): PopupRow[] {
  const rows: PopupRow[] = []
  for (const dataset of datasetBundle) {
    const value = dataset.data[dataIndex]
    if (typeof value !== 'number') continue
    rows.push({
      nome: dataset.nome,
      color: dataset.color,
      value,
      isNso: isNsoCandidate(dataset.nome),
    })
  }
  rows.sort((a, b) => {
    if (a.isNso !== b.isNso) return a.isNso ? 1 : -1
    return b.value - a.value
  })
  return rows
}

function shortDeltaText(
  firstValue: number | null,
  lastValue: number | null,
  singleReading: boolean,
): { text: string; tone: 'up' | 'down' | 'stable' | 'single' } {
  if (firstValue === null || lastValue === null || singleReading) {
    return { text: 'Única leitura', tone: 'single' }
  }
  const delta = lastValue - firstValue
  if (Math.abs(delta) < 0.05) {
    return { text: '0,0 p.p.', tone: 'stable' }
  }
  const abs = fmtPctPtBR(Math.abs(delta))
  if (delta > 0) return { text: `+${abs} p.p.`, tone: 'up' }
  return { text: `-${abs} p.p.`, tone: 'down' }
}

export function TendenciaTemporalPanel({
  pesquisaData,
  candidatos,
  candidatoPadrao,
  resumoLegendaPorCandidato: _resumoLegendaPorCandidato,
  onTelaCheia,
  showHeader = true,
  chartHeight,
  fillAvailable = false,
  loading = false,
  emptyMessage = 'Nenhum registro com os filtros atuais.',
  className,
}: TendenciaTemporalPanelProps) {
  void _resumoLegendaPorCandidato
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chartAreaRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ChartJsInstance | null>(null)
  const candidatoPadraoRef = useRef(candidatoPadrao)
  candidatoPadraoRef.current = candidatoPadrao

  const [hiddenCandidates, setHiddenCandidates] = useState<Set<string>>(new Set())
  /** Com fixar ativo, clique na data adiciona card na faixa inferior. */
  const [fixPopups, setFixPopups] = useState(true)
  const [pinnedIndexes, setPinnedIndexes] = useState<number[]>([])
  const [expandedPinned, setExpandedPinned] = useState<Set<number>>(new Set())
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null)

  const fixPopupsRef = useRef(fixPopups)
  fixPopupsRef.current = fixPopups

  const endLineLabelsPlugin = useMemo(
    () =>
      createPesquisaEndLineLabelsPlugin({
        isHidden: () => false,
        isBold: (label) => label === candidatoPadraoRef.current,
      }),
    []
  )

  const endLabelPadding = useMemo(
    () => computeEndLabelRightPadding(candidatos),
    [candidatos]
  )

  const topActiveCandidates = useMemo(
    () => getTopActiveCandidates(candidatos, pesquisaData),
    [candidatos, pesquisaData]
  )

  const chartLabels = useMemo(
    () =>
      pesquisaData.map((row) =>
        formatChartAxisLabel(String(row.data ?? ''), row)
      ),
    [pesquisaData]
  )

  const datasetBundle = useMemo(() => {
    const usedColors = new Set<string>()
    return candidatos.map((nome, index) => {
      const color = getCandidateLineColor(nome, candidatoPadrao, usedColors)
      const latestValue = lastSerieValue(pesquisaData, nome)
      const style = getDatasetStyle(nome, candidatoPadrao, latestValue, topActiveCandidates)
      const key = serieKeyForCandidate(nome)

      return {
        nome,
        index,
        color,
        style,
        data: pesquisaData.map((row) => parseSerieValue(row[key])),
      }
    })
  }, [candidatos, candidatoPadrao, pesquisaData, topActiveCandidates])

  const legendEntries = useMemo(() => {
    const regular: LegendEntry[] = []
    let nsoEntry: LegendEntry | null = null

    datasetBundle.forEach((dataset) => {
      const firstValue = firstSerieValue(pesquisaData, dataset.nome)
      const latestValue = lastSerieValue(pesquisaData, dataset.nome)
      const entry: LegendEntry = {
        nome: dataset.nome,
        color: dataset.color,
        latestValue,
        firstValue,
        singleReading: countSeriePoints(pesquisaData, dataset.nome) <= 1,
        datasetIndex: dataset.index,
        isNso: isNsoCandidate(dataset.nome),
      }

      if (entry.isNso) {
        nsoEntry = entry
      } else {
        regular.push(entry)
      }
    })

    regular.sort((a, b) => (b.latestValue ?? -1) - (a.latestValue ?? -1))

    return nsoEntry ? [...regular, nsoEntry] : regular
  }, [datasetBundle, pesquisaData])

  const resolvedChartHeight = useMemo(() => {
    if (fillAvailable && measuredHeight != null && measuredHeight > 0) {
      return Math.max(240, Math.floor(measuredHeight))
    }
    if (chartHeight != null) return chartHeight
    const byLegend = legendEntries.length * 44 + 80
    return Math.min(560, Math.max(360, byLegend))
  }, [fillAvailable, measuredHeight, chartHeight, legendEntries.length])

  const yAxisMax = useMemo(() => {
    const values: number[] = []
    datasetBundle.forEach((dataset) => {
      dataset.data.forEach((value) => {
        if (value !== null) values.push(value)
      })
    })
    return computeYAxisMax(values)
  }, [datasetBundle])

  const chartDepsKey = useMemo(
    () =>
      JSON.stringify({
        chartLabels,
        yAxisMax,
        candidatoPadrao,
        datasets: datasetBundle.map((dataset) => ({
          nome: dataset.nome,
          data: dataset.data,
          color: dataset.color,
          style: dataset.style,
        })),
        endLabelPadding,
      }),
    [chartLabels, yAxisMax, candidatoPadrao, datasetBundle, endLabelPadding]
  )

  useEffect(() => {
    setHiddenCandidates(new Set())
    setPinnedIndexes([])
    setExpandedPinned(new Set())
  }, [chartDepsKey])

  useEffect(() => {
    if (!fillAvailable) {
      setMeasuredHeight(null)
      return
    }
    const el = chartAreaRef.current
    if (!el) return

    const apply = (height: number) => {
      const next = Math.max(240, Math.floor(height))
      setMeasuredHeight((prev) => (prev === next ? prev : next))
    }

    apply(el.getBoundingClientRect().height)

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      apply(entry.contentRect.height)
      chartRef.current?.resize()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [fillAvailable, chartDepsKey, loading, pinnedIndexes.length])

  const togglePinIndex = useCallback((dataIndex: number) => {
    setPinnedIndexes((prev) =>
      prev.includes(dataIndex)
        ? prev.filter((idx) => idx !== dataIndex)
        : [...prev, dataIndex],
    )
    setExpandedPinned((prev) => {
      if (!prev.has(dataIndex)) return prev
      const next = new Set(prev)
      next.delete(dataIndex)
      return next
    })
  }, [])

  const togglePinIndexRef = useRef(togglePinIndex)
  togglePinIndexRef.current = togglePinIndex

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || pesquisaData.length === 0) {
      chartRef.current?.destroy()
      chartRef.current = null
      return
    }

    chartRef.current?.destroy()

    chartRef.current = new Chart(canvas, {
      type: 'line',
      plugins: [endLineLabelsPlugin],
      data: {
        labels: chartLabels,
        datasets: datasetBundle.map((dataset) => ({
          label: dataset.nome,
          data: dataset.data,
          borderColor: dataset.color,
          backgroundColor: dataset.color,
          borderWidth: dataset.style.borderWidth,
          borderDash: dataset.style.borderDash,
          pointRadius: dataset.style.pointRadius,
          pointHoverRadius: dataset.style.pointRadius + 2,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: dataset.color,
          pointBorderWidth: dataset.style.borderWidth,
          tension: 0.4,
          fill: false,
          order: dataset.style.order,
          spanGaps: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        onClick: (event: ChartEvent, elements, chart) => {
          if (!fixPopupsRef.current) return
          if (elements.length > 0) {
            togglePinIndexRef.current(elements[0].index)
            return
          }
          const hits = chart.getElementsAtEventForMode(
            event as unknown as Event,
            'index',
            { intersect: false },
            true,
          )
          if (hits.length === 0) return
          togglePinIndexRef.current(hits[0].index)
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: !fixPopupsRef.current,
            backgroundColor: '#ffffff',
            titleColor: TSE['--tse-text'],
            bodyColor: TSE['--tse-muted'],
            borderColor: TSE['--tse-border'],
            borderWidth: 1,
            padding: 10,
            titleFont: { size: 12, weight: 700 },
            bodyFont: { size: 11 },
            itemSort: (a: TooltipItem<'line'>, b: TooltipItem<'line'>) => {
              const av = typeof a.parsed.y === 'number' ? a.parsed.y : -Infinity
              const bv = typeof b.parsed.y === 'number' ? b.parsed.y : -Infinity
              return bv - av
            },
            callbacks: {
              title: (items) => {
                if (!items.length) return ''
                const idx = items[0].dataIndex
                const row = pesquisaData[idx]
                if (!row) return chartLabels[idx] ?? ''
                return buildPopupTitle(row, chartLabels[idx] ?? '')
              },
              label: (context) => {
                const value = typeof context.parsed.y === 'number' ? context.parsed.y : 0
                return ` ${context.dataset.label}: ${value.toFixed(1)}%`
              },
            },
          },
        },
        layout: {
          padding: { right: endLabelPadding, bottom: 8 },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: TSE['--tse-border'], width: 0.5 },
            ticks: {
              autoSkip: chartLabels.length > 8,
              maxRotation: 0,
              minRotation: 0,
              font: { size: 11 },
              color: TSE['--tse-muted'],
              padding: 12,
            },
          },
          y: {
            min: 0,
            max: yAxisMax,
            grid: {
              color: 'rgba(0,0,0,0.05)',
              lineWidth: 0.5,
            },
            border: {
              dash: [3, 3],
              color: 'transparent',
            },
            ticks: {
              stepSize: 10,
              font: { size: 11 },
              color: TSE['--tse-muted'],
              padding: 8,
              callback: (value) => `${value}%`,
            },
          },
        },
      },
    })

    return () => {
      chartRef.current?.destroy()
      chartRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartDepsKey])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart?.options.plugins?.tooltip) return
    chart.options.plugins.tooltip.enabled = !fixPopups
    chart.update('none')
  }, [fixPopups])

  const pinnedCards = useMemo((): PinnedCard[] => {
    if (!fixPopups || pinnedIndexes.length === 0) return []
    return pinnedIndexes.flatMap((dataIndex) => {
      const row = pesquisaData[dataIndex]
      if (!row) return []
      return [
        {
          dataIndex,
          title: buildPinnedTitle(row, chartLabels[dataIndex] ?? ''),
          rows: buildPopupRows(dataIndex, datasetBundle),
        },
      ]
    })
  }, [fixPopups, pinnedIndexes, pesquisaData, chartLabels, datasetBundle])

  const toggleCandidateVisibility = (nome: string, datasetIndex: number) => {
    const chart = chartRef.current
    if (!chart) return

    const visible = chart.isDatasetVisible(datasetIndex)
    chart.setDatasetVisibility(datasetIndex, !visible)
    chart.update()

    setHiddenCandidates((prev) => {
      const next = new Set(prev)
      if (visible) next.add(nome)
      else next.delete(nome)
      return next
    })
  }

  const pinAllDates = () => {
    setPinnedIndexes(pesquisaData.map((_, index) => index))
    setFixPopups(true)
    setExpandedPinned(new Set())
  }

  const removePinned = (dataIndex: number) => {
    setPinnedIndexes((prev) => prev.filter((idx) => idx !== dataIndex))
    setExpandedPinned((prev) => {
      if (!prev.has(dataIndex)) return prev
      const next = new Set(prev)
      next.delete(dataIndex)
      return next
    })
  }

  const toggleExpandedPinned = (dataIndex: number) => {
    setExpandedPinned((prev) => {
      const next = new Set(prev)
      if (next.has(dataIndex)) next.delete(dataIndex)
      else next.add(dataIndex)
      return next
    })
  }

  const renderVariacao = () => (
    <div
      className={cn(
        'flex flex-col gap-1 overflow-y-auto',
        fillAvailable ? 'min-h-0' : 'lg:min-h-[360px]',
      )}
      style={
        fillAvailable
          ? { height: measuredHeight ?? '100%' }
          : { maxHeight: resolvedChartHeight }
      }
    >
      <p className="mb-0.5 border-b border-[#EEEEEE] pb-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">
        Variação no período
      </p>

      {legendEntries.map((entry, index) => {
        const hidden = hiddenCandidates.has(entry.nome)
        const delta = shortDeltaText(entry.firstValue, entry.latestValue, entry.singleReading)
        const deltaClass =
          delta.tone === 'up'
            ? 'font-bold text-[var(--tse-olive)]'
            : delta.tone === 'down'
              ? 'font-bold text-red-700'
              : 'text-[var(--tse-muted)]'
        const detail = formatDeltaLegendText(entry.firstValue, entry.latestValue, entry.singleReading)

        return (
          <div key={entry.nome}>
            {entry.isNso && index > 0 ? (
              <div className="mb-1.5 border-t border-[#EEEEEE]" aria-hidden />
            ) : null}
            <button
              type="button"
              title={detail.text}
              onClick={() => toggleCandidateVisibility(entry.nome, entry.datasetIndex)}
              className={cn(
                'w-full rounded-lg border px-2.5 py-2 text-left transition-colors hover:bg-[var(--tse-bar)]',
                entry.nome === candidatoPadrao
                  ? 'border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)]'
                  : 'border-[#EEEEEE] bg-white',
                hidden ? 'opacity-35' : entry.isNso ? 'opacity-80' : 'opacity-100',
              )}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: entry.color }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[var(--tse-text)]">
                  {legendDisplayName(entry.nome)}
                </span>
                {entry.latestValue !== null ? (
                  <span
                    className="shrink-0 text-[12px] font-bold tabular-nums"
                    style={{ color: entry.color }}
                  >
                    {fmtPctPtBR(entry.latestValue)}%
                  </span>
                ) : null}
              </div>
              {!entry.isNso ? (
                <p className={cn('mt-0.5 pl-3.5 text-[11px] tabular-nums', deltaClass)}>
                  {delta.text}
                </p>
              ) : null}
            </button>
          </div>
        )
      })}
    </div>
  )

  const renderFixadas = () => {
    if (pinnedCards.length === 0) return null

    return (
      <div className="mt-4 shrink-0 border-t border-[#EEEEEE] pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--tse-text)]">
            Pesquisas fixadas ({pinnedCards.length})
          </p>
          <button
            type="button"
            onClick={() => {
              setPinnedIndexes([])
              setExpandedPinned(new Set())
            }}
            className="text-[11px] font-semibold text-[var(--tse-muted)] hover:text-[var(--tse-text)] hover:underline"
          >
            Fechar todas
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {pinnedCards.map((card) => {
            const expanded = expandedPinned.has(card.dataIndex)
            const visibleRows = expanded ? card.rows : card.rows.slice(0, PINNED_PREVIEW_COUNT)
            const hiddenCount = Math.max(0, card.rows.length - PINNED_PREVIEW_COUNT)

            return (
              <div
                key={card.dataIndex}
                className="flex flex-col rounded-xl border border-[#EAEAE5] bg-white p-3 shadow-sm"
                role="region"
                aria-label={`Pesquisa fixada ${card.title}`}
              >
                <div className="mb-2 flex items-start gap-1.5">
                  <p className="min-w-0 flex-1 text-[12px] font-bold leading-snug text-[var(--tse-text)]">
                    {card.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => removePinned(card.dataIndex)}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[var(--tse-muted)] transition-colors hover:bg-[var(--tse-bar)] hover:text-[var(--tse-text)]"
                    aria-label={`Remover ${card.title}`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>

                <ul className="flex flex-col gap-1.5">
                  {visibleRows.map((row) => (
                    <li
                      key={row.nome}
                      className="flex items-center gap-1.5 text-[11px] text-[var(--tse-muted)]"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border"
                        style={{ borderColor: row.color, backgroundColor: `${row.color}22` }}
                        aria-hidden
                      />
                      <span className={cn('min-w-0 flex-1 truncate', row.isNso && 'opacity-70')}>
                        {legendDisplayName(row.nome)}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-[var(--tse-text)]">
                        {fmtPctPtBR(row.value)}%
                      </span>
                    </li>
                  ))}
                </ul>

                {hiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => toggleExpandedPinned(card.dataIndex)}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--tse-olive)] hover:underline"
                  >
                    {expanded ? (
                      'Ver menos'
                    ) : (
                      <>
                        <Plus className="h-3 w-3" aria-hidden />
                        Ver todos os candidatos
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  const renderBody = () => {
    if (loading) {
      return (
        <TseCarregando
          texto="Carregando pesquisas…"
          className={cn('min-h-0', fillAvailable && 'flex-1')}
        />
      )
    }

    if (pesquisaData.length === 0) {
      return (
        <div
          className={cn(
            'flex items-center justify-center px-4 text-center',
            fillAvailable && 'min-h-0 flex-1',
          )}
          style={fillAvailable ? undefined : { height: resolvedChartHeight }}
        >
          <p className="text-[14px] text-[var(--tse-muted)]">{emptyMessage}</p>
        </div>
      )
    }

    return (
      <div className={cn('flex min-h-0 flex-col', fillAvailable && 'h-full flex-1')}>
        <div
          className={cn(
            'grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_220px]',
            fillAvailable && 'min-h-0 flex-1',
          )}
        >
          <div
            ref={chartAreaRef}
            className={cn(
              'relative w-full overflow-hidden',
              fillAvailable ? 'min-h-0' : 'min-h-[360px]',
              fixPopups && 'cursor-pointer',
            )}
            style={
              fillAvailable
                ? { height: measuredHeight ?? '100%' }
                : { height: resolvedChartHeight }
            }
          >
            <canvas
              ref={canvasRef}
              role="img"
              aria-label="Gráfico de linhas com evolução da intenção de voto por candidato ao longo das datas de pesquisa"
            >
              Gráfico de evolução da intenção de voto por candidato.
            </canvas>
          </div>

          {renderVariacao()}
        </div>

        {renderFixadas()}
      </div>
    )
  }

  return (
    <div
      className={cn(
        tseCardClass,
        fillAvailable && 'flex h-full min-h-0 flex-1 flex-col overflow-hidden',
        className,
      )}
    >
      {showHeader ? (
        <div className="mb-3.5 shrink-0">
          <h2 className="text-[15px] font-bold text-[var(--tse-text)]">
            Evolução da intenção de voto
          </h2>
          <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">
            {fixPopups
              ? 'Clique em uma data para fixar a pesquisa na faixa abaixo · use o X do card para fechar'
              : 'Passe o mouse sobre uma data para ver o detalhe · ative “Fixar pesquisas” para manter abertas'}
          </p>
        </div>
      ) : null}

      {pesquisaData.length > 0 && !loading ? (
        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFixPopups((prev) => {
                if (prev) {
                  setPinnedIndexes([])
                  setExpandedPinned(new Set())
                }
                return !prev
              })
            }}
            aria-pressed={fixPopups}
            className={cn(
              tseBotaoNeutroClass,
              fixPopups && 'border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)]',
            )}
          >
            {fixPopups ? (
              <Pin className="h-3.5 w-3.5 text-[var(--tse-gold-text)]" aria-hidden />
            ) : (
              <PinOff className="h-3.5 w-3.5 text-[var(--tse-muted)]" aria-hidden />
            )}
            Fixar pesquisas
          </button>
          {fixPopups ? (
            <>
              <button type="button" onClick={pinAllDates} className={tseBotaoNeutroClass}>
                Mostrar todas
              </button>
              {pinnedIndexes.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setPinnedIndexes([])
                    setExpandedPinned(new Set())
                  }}
                  className={tseBotaoNeutroClass}
                >
                  Fechar todas
                </button>
              ) : null}
            </>
          ) : null}
          {onTelaCheia ? (
            <button
              type="button"
              onClick={onTelaCheia}
              className={cn(tseBotaoNeutroClass, 'ml-auto')}
            >
              <Maximize2 className="h-3.5 w-3.5 text-[var(--tse-gold-text)]" aria-hidden />
              Tela cheia
            </button>
          ) : null}
        </div>
      ) : onTelaCheia && showHeader ? (
        <div className="mb-3 flex shrink-0 justify-end">
          <button type="button" onClick={onTelaCheia} className={tseBotaoNeutroClass}>
            <Maximize2 className="h-3.5 w-3.5 text-[var(--tse-gold-text)]" aria-hidden />
            Tela cheia
          </button>
        </div>
      ) : null}

      {renderBody()}
    </div>
  )
}
