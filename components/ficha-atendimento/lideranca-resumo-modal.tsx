'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FileDown, Loader2, X } from 'lucide-react'
import {
  TseCarregando,
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
} from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'
import {
  CANDIDATO_FEDERAL_NUMERO_2026,
  nomeCandidatoResumoExibicao,
  parseVotosEleicao,
  type ResultadoEleicao,
} from '@/lib/resumo-eleicoes-dados'
import {
  filtrarEmendasPorMunicipio,
  type EmendaRegistro,
} from '@/lib/emendas-filtro'
import { fetchEmendas } from '@/lib/services/emendas-client'
import { fetchResultadosEleicaoCidade } from '@/lib/services/ficha-atendimento-client'
import type { PropostaFns } from '@/lib/fns-tetos-saldo'
import type { LimitesMunicipioResponse } from '@/lib/limites-tetos-types'
import type { ClassificacaoSuas } from '@/lib/suas-porte'
import {
  resolverCargoFotoCandidato,
  type CargoFotoCandidato,
} from '@/lib/candidatos-foto-divulgacand'
import {
  montarDadosFichaLideranca,
  percentualVotosCandidato,
  rotuloCargoFicha,
  situacaoEleicaoCandidato,
} from '@/lib/ficha-lideranca-resumo'
import { FichaPdfDocument } from '@/components/ficha-atendimento/ficha-pdf-document'

function slugArquivo(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
    .slice(0, 48)
}

type JsPdfDoc = InstanceType<typeof import('jspdf').jsPDF>

function recortarCanvas(
  origem: HTMLCanvasElement,
  y0: number,
  y1: number,
): HTMLCanvasElement | null {
  const top = Math.max(0, Math.floor(y0))
  const bottom = Math.min(origem.height, Math.ceil(y1))
  const altura = bottom - top
  if (altura <= 0) return null

  const fatia = document.createElement('canvas')
  fatia.width = origem.width
  fatia.height = altura
  const ctx = fatia.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, fatia.width, fatia.height)
  ctx.drawImage(origem, 0, top, origem.width, altura, 0, 0, origem.width, altura)
  return fatia
}

function adicionarFatiasCanvas(
  pdf: JsPdfDoc,
  canvas: HTMLCanvasElement,
  margem: number,
  utilWidth: number,
  utilHeight: number,
  iniciarNovaPagina: boolean,
): void {
  const imgHeightMm = (canvas.height * utilWidth) / canvas.width
  const pageHeightPx = Math.max(1, Math.floor((utilHeight / imgHeightMm) * canvas.height))

  let origemY = 0
  let pagina = 0
  while (origemY < canvas.height) {
    const fatiaAltura = Math.min(pageHeightPx, canvas.height - origemY)
    if (fatiaAltura <= 0) break
    const fatia = recortarCanvas(canvas, origemY, origemY + fatiaAltura)
    if (!fatia) break

    const fatiaMm = (fatia.height * utilWidth) / fatia.width
    if (iniciarNovaPagina || pagina > 0) pdf.addPage()
    pdf.addImage(fatia.toDataURL('image/png'), 'PNG', margem, margem, utilWidth, fatiaMm)

    origemY += fatiaAltura
    pagina += 1
  }
}

function carimbarRodape(
  pdf: JsPdfDoc,
  pagina: number,
  total: number,
  municipio: string,
  geradoEm: Date,
): void {
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const y = pageHeight - 7
  const dataHora = geradoEm.toLocaleString('pt-BR')
  const esquerda = `Cockpit · Ficha de Atendimento · ${municipio}`
  const direita = `${dataHora}  ·  ${String(pagina).padStart(2, '0')} / ${String(total).padStart(2, '0')}`

  pdf.setDrawColor(220, 227, 234)
  pdf.setLineWidth(0.2)
  pdf.line(12, y - 3.2, pageWidth - 12, y - 3.2)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7)
  pdf.setTextColor(100, 116, 139)
  pdf.text(esquerda, 12, y)
  pdf.text(direita, pageWidth - 12, y, { align: 'right' })
}

/**
 * Página 1: conteúdo até `data-ficha-pdf-pagina="2"`.
 * Página 2+: recursos e propostas FNS. Rodapé institucional em todas as páginas.
 */
async function exportarFichaPdf(
  elemento: HTMLElement,
  nomeArquivo: string,
  municipio: string,
  geradoEm: Date,
): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ])

  const quebra = elemento.querySelector('[data-ficha-pdf-pagina="2"]') as HTMLElement | null
  const rootRect = elemento.getBoundingClientRect()
  const quebraOffsetCss = quebra
    ? Math.max(0, quebra.getBoundingClientRect().top - rootRect.top + elemento.scrollTop)
    : null

  const canvas = await html2canvas(elemento, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    logging: false,
    backgroundColor: '#ffffff',
    scrollX: 0,
    scrollY: 0,
    windowWidth: elemento.scrollWidth,
    windowHeight: elemento.scrollHeight,
  })

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margem = 12
  const utilWidth = pageWidth - margem * 2
  const utilHeight = pageHeight - margem * 2 - 8

  const escala =
    canvas.height / Math.max(elemento.scrollHeight, elemento.offsetHeight, 1)
  const quebraPx =
    quebraOffsetCss != null
      ? Math.min(canvas.height, Math.max(0, Math.round(quebraOffsetCss * escala)))
      : null

  if (quebraPx == null || quebraPx <= 0 || quebraPx >= canvas.height) {
    adicionarFatiasCanvas(pdf, canvas, margem, utilWidth, utilHeight, false)
  } else {
    const pagina1 = recortarCanvas(canvas, 0, quebraPx)
    const pagina2mais = recortarCanvas(canvas, quebraPx, canvas.height)

    if (pagina1) {
      const hMm = (pagina1.height * utilWidth) / pagina1.width
      if (hMm <= utilHeight) {
        pdf.addImage(pagina1.toDataURL('image/png'), 'PNG', margem, margem, utilWidth, hMm)
      } else {
        const escalaFit = utilHeight / hMm
        const w = utilWidth * escalaFit
        const h = utilHeight
        const x = margem + (utilWidth - w) / 2
        pdf.addImage(pagina1.toDataURL('image/png'), 'PNG', x, margem, w, h)
      }
    }

    if (pagina2mais) {
      adicionarFatiasCanvas(pdf, pagina2mais, margem, utilWidth, utilHeight, true)
    }
  }

  const total = pdf.getNumberOfPages()
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i)
    carimbarRodape(pdf, i, total, municipio, geradoEm)
  }

  pdf.save(nomeArquivo.endsWith('.pdf') ? nomeArquivo : `${nomeArquivo}.pdf`)
}

export interface FichaLiderancaResumoProps {
  onClose: () => void
  municipio: string
  candidato: ResultadoEleicao
  cargo: CargoFotoCandidato
  limitesDb: LimitesMunicipioResponse | null
  propostasFns: PropostaFns[]
  emendasSuas: Array<{ valor_proposta: number; valor_pagar: number }>
  populacao: number | null
  classificacaoSuas: ClassificacaoSuas
  exercicioAtivo: number | null
  autoPrint?: boolean
  onPrinted?: () => void
}

export function FichaLiderancaResumo({
  onClose,
  municipio,
  candidato,
  cargo,
  limitesDb,
  propostasFns,
  emendasSuas,
  populacao,
  classificacaoSuas,
  exercicioAtivo,
  autoPrint = false,
  onPrinted,
}: FichaLiderancaResumoProps) {
  const [loading, setLoading] = useState<boolean>(true)
  const [resultadosEleicao, setResultadosEleicao] = useState<ResultadoEleicao[]>([])
  const [emendasTodas, setEmendasTodas] = useState<EmendaRegistro[]>([])
  const [fotoFalhou, setFotoFalhou] = useState<boolean>(false)
  const [gerandoPdf, setGerandoPdf] = useState<boolean>(false)
  const [erroPdf, setErroPdf] = useState<string | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const carregarExtra = useCallback(async () => {
    if (!municipio.trim()) return
    setLoading(true)
    const [eleicao, emendas] = await Promise.all([
      fetchResultadosEleicaoCidade(municipio).catch(() => null),
      fetchEmendas().catch(() => []),
    ])
    setResultadosEleicao(eleicao?.resultados ?? [])
    setEmendasTodas(emendas)
    setLoading(false)
  }, [municipio])

  useEffect(() => {
    if (municipio) void carregarExtra()
  }, [municipio, carregarExtra])

  useEffect(() => {
    setFotoFalhou(false)
  }, [candidato.anoEleicao, candidato.sequencialCandidato])

  const totalSuasPropostas = emendasSuas.reduce((acc, e) => acc + (e.valor_proposta || 0), 0)
  const totalSuasPagar = emendasSuas.reduce((acc, e) => acc + (e.valor_pagar || 0), 0)

  const dados = useMemo(
    () =>
      montarDadosFichaLideranca({
        municipio,
        resultadosEleicao,
        limitesDb,
        propostasFns,
        emendasMunicipio: filtrarEmendasPorMunicipio(emendasTodas, municipio),
        classificacaoSuas,
        populacao,
        exercicioAtivo,
        totalSuasPropostas,
        totalSuasPagar,
      }),
    [
      resultadosEleicao,
      limitesDb,
      propostasFns,
      emendasTodas,
      municipio,
      classificacaoSuas,
      populacao,
      exercicioAtivo,
      totalSuasPropostas,
      totalSuasPagar,
    ],
  )

  useEffect(() => {
    if (!autoPrint || loading) return
    const t = window.setTimeout(() => {
      window.print()
      onPrinted?.()
    }, 400)
    return () => window.clearTimeout(t)
  }, [autoPrint, loading, onPrinted])

  const cargoEfetivo = resolverCargoFotoCandidato(candidato, cargo)
  const tituloCargo = rotuloCargoFicha(cargoEfetivo, candidato)
  const listaCargo = cargoEfetivo === 'prefeito' ? dados.prefeitos : dados.vereadores
  const votos = parseVotosEleicao(candidato.quantidadeVotosNominais)
  const pct = percentualVotosCandidato(candidato, listaCargo)
  const situacao = situacaoEleicaoCandidato(candidato)
  const nomeExibicao = nomeCandidatoResumoExibicao(
    candidato.nomeUrnaCandidato,
    candidato.numeroUrna,
  )
  const depFed = dados.depFederal[0]
  const depEst1 = dados.depEstadual[0]
  const depEst2 = dados.depEstadual[1]
  const depFedEhDestaque = depFed?.numeroUrna?.trim() === CANDIDATO_FEDERAL_NUMERO_2026
  const exFns = dados.exercicioAtivo ?? exercicioAtivo ?? 2025
  const emendasPorExercicio = dados.totaisEmendasPorExercicio
  const propostasExAtivo = dados.linhasFns

  const blocosTopCidade = useMemo(() => {
    type BlocoTop = {
      chave: string
      rotulo: string
      itens: ResultadoEleicao[]
      basePct: ResultadoEleicao[]
    }
    const blocos: BlocoTop[] = []
    if (dados.topDepFederal.length > 0) {
      blocos.push({
        chave: 'federal',
        rotulo: 'Dep. Federal',
        itens: dados.topDepFederal,
        basePct: dados.depFederal,
      })
    }
    if (dados.topDepEstadual.length > 0) {
      blocos.push({
        chave: 'estadual',
        rotulo: 'Dep. Estadual',
        itens: dados.topDepEstadual,
        basePct: dados.depEstadual,
      })
    }
    if (dados.senadores.length > 0) {
      blocos.push({
        chave: 'senador',
        rotulo: 'Senador',
        itens: dados.senadores.slice(0, 2),
        basePct: dados.senadores,
      })
    }
    if (dados.governadores.length > 0) {
      blocos.push({
        chave: 'governador',
        rotulo: 'Governador',
        itens: dados.governadores.slice(0, 1),
        basePct: dados.governadores,
      })
    }
    if (dados.presidentes.length > 0) {
      blocos.push({
        chave: 'presidente',
        rotulo: 'Presidente',
        itens: dados.presidentes.slice(0, 1),
        basePct: dados.presidentes,
      })
    }
    return blocos
  }, [dados])

  const gerarPdf = useCallback(async () => {
    const el = printRef.current
    if (!el || gerandoPdf) return
    setGerandoPdf(true)
    setErroPdf(null)
    try {
      await new Promise((r) => window.setTimeout(r, 80))
      const nome = slugArquivo(
        `ficha-${municipio}-${nomeExibicao || candidato.nomeUrnaCandidato}`,
      )
      await exportarFichaPdf(el, nome || 'ficha-lideranca', municipio, new Date())
    } catch (e: unknown) {
      setErroPdf(e instanceof Error ? e.message : 'Erro ao gerar PDF')
    } finally {
      setGerandoPdf(false)
    }
  }, [candidato.nomeUrnaCandidato, gerandoPdf, municipio, nomeExibicao])

  return (
    <div className="fixed inset-0 z-[1200] flex items-start justify-center overflow-y-auto bg-black/50 p-2 sm:p-4 print:static print:bg-white print:p-0">
      <div className="relative my-2 flex w-full max-w-4xl flex-col rounded-2xl bg-white text-[var(--tse-text)] shadow-xl print:my-0 print:max-w-none print:rounded-none print:shadow-none">
        <div className="flex items-start justify-between gap-3 border-b border-[#EEEEEE] px-6 py-4 print:hidden">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-bold">Ficha de liderança · {tituloCargo}</h2>
            <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">{municipio}</p>
            {erroPdf ? <p className="mt-1 text-[11px] text-red-600">{erroPdf}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void gerarPdf()}
              disabled={loading || gerandoPdf}
              className={tseBotaoCinzaClass}
              title="Baixar PDF com o layout atual da ficha"
            >
              {gerandoPdf ? (
                <Loader2 className={cn(tseBotaoIconeClass, 'animate-spin')} aria-hidden />
              ) : (
                <FileDown className={tseBotaoIconeClass} aria-hidden />
              )}
              {gerandoPdf ? 'Gerando…' : 'Gerar PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)] hover:text-[var(--tse-text)]"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {loading ? (
          <TseCarregando texto="Montando ficha…" className="min-h-[16rem]" />
        ) : (
          <div ref={printRef} className="bg-white p-3 sm:p-5">
            <FichaPdfDocument
              municipio={municipio}
              candidato={candidato}
              tituloCargo={tituloCargo}
              nomeExibicao={nomeExibicao}
              situacao={situacao}
              votos={votos}
              pct={pct}
              fotoFalhou={fotoFalhou}
              onFotoFalhou={() => setFotoFalhou(true)}
              dados={dados}
              depFed={depFed}
              depEst1={depEst1}
              depEst2={depEst2}
              depFedEhDestaque={depFedEhDestaque}
              blocosTopCidade={blocosTopCidade}
              geradoEm={new Date()}
            />
          </div>
        )}
      </div>
    </div>
  )
}
