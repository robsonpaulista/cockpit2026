import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import { applyPlugin, type UserOptions } from 'jspdf-autotable'
import type { LiderancaDepEstadual2026Row } from '@/lib/territorio-campo/liderancas-dep-estadual-2026'
import { canonicalizeLiderancaAtual } from '@/lib/territorio-lideranca-atual'

export type LiderancaDepEstadualExportFormat = 'xlsx' | 'pdf'

export type LiderancaDepEstadualExportRow = {
  municipio: string
  lideranca: string
  cargo: string
  depEstadual: string
  urna: string
  numeroUrna: string
  votosDep: string
  votosJadyel: string
  partido: string
  situacao: string
  sitLideranca: string
}

export type LiderancaDepEstadualExportOptions = {
  rows: LiderancaDepEstadualExportRow[]
  municipioFiltro?: string | null
  filtrosResumo?: string[]
}

const HEADERS = [
  'Município',
  'Liderança',
  'Cargo',
  'Dep. estadual',
  'Urna',
  'Nº urna',
  'Votos dep. est.',
  'Jadyel 2026',
  'Partido',
  'Situação',
  'Sit. liderança',
] as const

let jspdfAutotableApplied = false

function ensureJspdfAutotable(): void {
  if (!jspdfAutotableApplied) {
    applyPlugin(jsPDF)
    jspdfAutotableApplied = true
  }
}

type JsPdfWithAutoTable = InstanceType<typeof jsPDF> & {
  autoTable: (options: UserOptions) => InstanceType<typeof jsPDF>
}

function fmtNum(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return ''
  return Math.round(n).toLocaleString('pt-BR')
}

function nomeArquivo(ext: LiderancaDepEstadualExportFormat, municipio?: string | null): string {
  const dia = new Date().toISOString().slice(0, 10)
  const slug = municipio
    ? municipio
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40)
    : 'todas'
  return `liderancas-dep-estadual-2026-${slug || 'todas'}-${dia}.${ext}`
}

function metaLinhas(opts: LiderancaDepEstadualExportOptions): string[] {
  return [
    `Registros: ${opts.rows.length}`,
    opts.municipioFiltro ? `Município: ${opts.municipioFiltro}` : 'Município: todos',
    `Exportado em: ${new Date().toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    })}`,
    ...(opts.filtrosResumo ?? []),
  ].filter(Boolean)
}

function cellsOf(row: LiderancaDepEstadualExportRow): string[] {
  return [
    row.municipio,
    row.lideranca,
    row.cargo,
    row.depEstadual,
    row.urna,
    row.numeroUrna,
    row.votosDep,
    row.votosJadyel,
    row.partido,
    row.situacao,
    row.sitLideranca,
  ]
}

/** PDF sempre agrupa por cidade (depois liderança). */
function ordenarPorCidade(
  rows: readonly LiderancaDepEstadualExportRow[],
): LiderancaDepEstadualExportRow[] {
  return [...rows].sort(
    (a, b) =>
      a.municipio.localeCompare(b.municipio, 'pt-BR', { sensitivity: 'base' }) ||
      a.lideranca.localeCompare(b.lideranca, 'pt-BR', { sensitivity: 'base' }),
  )
}

/** Converte as linhas filtradas da tela para o formato de exportação. */
export function buildLiderancasDepEstadualExportRows(
  rows: readonly LiderancaDepEstadual2026Row[],
): LiderancaDepEstadualExportRow[] {
  return rows.map((row) => ({
    municipio: row.municipio || '',
    lideranca: row.nome || '',
    cargo: row.cargo && row.cargo !== '-' ? row.cargo : '',
    depEstadual: row.depEstadual || '',
    urna: row.urnaMatch || '',
    numeroUrna: row.numeroUrna || '',
    votosDep: fmtNum(row.votos2026),
    votosJadyel: fmtNum(row.votosJadyel2026),
    partido: row.partido || '',
    situacao: row.situacao || '',
    sitLideranca: canonicalizeLiderancaAtual(row.liderancaAtual) || '',
  }))
}

export function exportarLiderancasDepEstadualExcel(
  opts: LiderancaDepEstadualExportOptions,
): void {
  const aoa: string[][] = [Array.from(HEADERS), ...opts.rows.map(cellsOf)]
  if (aoa.length === 1) {
    aoa.push(['Nenhuma liderança na seleção filtrada atual', ...HEADERS.slice(1).map(() => '')])
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = [
    { wch: 18 },
    { wch: 24 },
    { wch: 18 },
    { wch: 22 },
    { wch: 18 },
    { wch: 10 },
    { wch: 14 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Dep. estadual')

  const meta = metaLinhas(opts).map((line) => {
    const [campo, ...rest] = line.split(': ')
    return { Campo: campo ?? line, Valor: rest.join(': ') || '' }
  })
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(meta), 'Filtros')

  XLSX.writeFile(wb, nomeArquivo('xlsx', opts.municipioFiltro))
}

export function exportarLiderancasDepEstadualPdf(
  opts: LiderancaDepEstadualExportOptions,
): void {
  ensureJspdfAutotable()
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pdf = doc as JsPdfWithAutoTable
  const rows = ordenarPorCidade(opts.rows)

  pdf.setFontSize(12)
  pdf.setFont('helvetica', 'bold')
  pdf.text('Lideranças · Dep. estadual 2026', 14, 14)
  pdf.setFontSize(8)
  pdf.setFont('helvetica', 'normal')
  pdf.text([...metaLinhas(opts), 'Organização: por município'].join(' · '), 14, 20)

  pdf.autoTable({
    startY: 24,
    head: [Array.from(HEADERS)],
    body: rows.map(cellsOf),
    styles: {
      fontSize: 7,
      cellPadding: 1.2,
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [40, 40, 40],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 7,
    },
    alternateRowStyles: {
      fillColor: [248, 248, 246],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 28 },
      2: { cellWidth: 22 },
      3: { cellWidth: 26 },
      4: { cellWidth: 22 },
      5: { cellWidth: 14 },
      6: { cellWidth: 18, halign: 'right' },
      7: { cellWidth: 16, halign: 'right' },
      8: { cellWidth: 14 },
      9: { cellWidth: 18 },
      10: { cellWidth: 18 },
    },
    margin: { left: 10, right: 10 },
  })

  pdf.save(nomeArquivo('pdf', opts.municipioFiltro))
}

export function exportarLiderancasDepEstadual(
  formato: LiderancaDepEstadualExportFormat,
  opts: LiderancaDepEstadualExportOptions,
): void {
  if (formato === 'xlsx') exportarLiderancasDepEstadualExcel(opts)
  else exportarLiderancasDepEstadualPdf(opts)
}
