'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import { TseCard, TseVazio, tseCampoClass, tseTabela } from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'
import type { ModalidadeLimite } from '@/lib/emenda-modalidade'
import type { ResumoTeto } from '@/lib/fns-tetos-saldo'
import { formatarMoedaFicha } from '@/lib/ficha-lideranca-resumo'

type FaixaUtilizacao = 'confortavel' | 'atencao' | 'limite' | 'estouro' | 'vazio'

function faixaUtilizacao(pct: number | null): FaixaUtilizacao {
  if (pct == null || !Number.isFinite(pct)) return 'vazio'
  if (pct > 100) return 'estouro'
  if (pct >= 90) return 'limite'
  if (pct >= 70) return 'atencao'
  return 'confortavel'
}

function pctUsado(resumo: { limite: number | null; propostas: number } | null): number | null {
  if (!resumo?.limite || resumo.limite <= 0) return null
  return (resumo.propostas / resumo.limite) * 100
}

const COR_BARRA: Record<Exclude<FaixaUtilizacao, 'vazio'>, string> = {
  confortavel: 'bg-[var(--tse-green)]',
  atencao: 'bg-[var(--tse-yellow)]',
  limite: 'bg-[#DC2626]',
  estouro: 'bg-[#991B1B]',
}

const COR_SALDO: Record<Exclude<FaixaUtilizacao, 'vazio'>, string> = {
  confortavel: 'text-[var(--tse-green)]',
  atencao: 'text-[var(--tse-gold-text)]',
  limite: 'text-[#DC2626]',
  estouro: 'text-[#991B1B]',
}

function corSaldoTexto(saldo: number | null, pct: number | null): string {
  if (saldo == null) return 'text-[var(--tse-muted)]'
  if (saldo < 0) return COR_SALDO.estouro
  const faixa = faixaUtilizacao(pct)
  if (faixa === 'vazio') return 'text-[var(--tse-text)]'
  if (faixa === 'confortavel') return COR_SALDO.confortavel
  return COR_SALDO[faixa]
}

function parseMoedaInput(value: string): number {
  const limpo = value
    .trim()
    .replace(/[^\d,.-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.')
  const n = Number.parseFloat(limpo)
  return Number.isFinite(n) ? n : 0
}

function formatarInputMoeda(n: number): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function BarraUtilizacao({ pct }: { pct: number | null }) {
  const faixa = faixaUtilizacao(pct)
  const largura = pct == null ? 0 : Math.min(100, Math.max(0, pct))
  const rotulo = pct == null ? '—' : `${Math.round(pct)}%`

  return (
    <div className="flex min-w-[7.5rem] items-center gap-2">
      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[#EEEEEE]">
        {faixa !== 'vazio' && largura > 0 ? (
          <div className={cn('h-full rounded-full', COR_BARRA[faixa])} style={{ width: `${largura}%` }} />
        ) : null}
      </div>
      <span
        className={cn(
          'w-9 shrink-0 text-right text-[12px] font-bold tabular-nums',
          faixa === 'vazio' ? 'text-[var(--tse-muted)]' : COR_SALDO[faixa],
        )}
      >
        {rotulo}
      </span>
    </div>
  )
}

function CelulaMoeda({
  valor,
  className,
}: {
  valor: number | null | undefined
  className?: string
}) {
  return (
    <td className={cn(tseTabela.td, 'px-3 py-2 text-right tabular-nums', className)}>
      {formatarMoedaFicha(valor)}
    </td>
  )
}

function LinhaGrupo({ children }: { children: ReactNode }) {
  return (
    <tr className="border-t border-[#F2F2EE] bg-[#FAFAF8]">
      <td colSpan={5} className="px-3 py-1.5 text-[12px] font-semibold text-[var(--tse-text)]">
        {children}
      </td>
    </tr>
  )
}

function LinhaModalidade({
  rotulo,
  resumo,
}: {
  rotulo: string
  resumo: ResumoTeto | null
}) {
  const pct = pctUsado(resumo)
  const saldo = resumo?.saldo ?? null

  return (
    <tr className={tseTabela.tr}>
      <td className={cn(tseTabela.td, 'px-3 py-2 pl-5 font-medium')}>{rotulo}</td>
      <CelulaMoeda valor={resumo?.limite} />
      <CelulaMoeda valor={resumo?.propostas ?? 0} />
      <CelulaMoeda valor={saldo} className={cn('font-semibold', corSaldoTexto(saldo, pct))} />
      <td className={cn(tseTabela.td, 'px-3 py-2')}>
        <BarraUtilizacao pct={pct} />
      </td>
    </tr>
  )
}

function LinhaSuasEditavel({
  resumo,
  municipio,
  detalheGrupo,
}: {
  resumo: ResumoTeto
  municipio: string
  detalheGrupo: ReactNode
}) {
  const limite = resumo.limite
  const [propostasTexto, setPropostasTexto] = useState<string>(() => formatarInputMoeda(resumo.propostas))

  useEffect(() => {
    setPropostasTexto(formatarInputMoeda(resumo.propostas))
  }, [municipio, resumo.propostas])

  const propostas = parseMoedaInput(propostasTexto)
  const saldo = limite != null ? limite - propostas : null
  const pct = limite != null && limite > 0 ? (propostas / limite) * 100 : null

  return (
    <>
      <LinhaGrupo>{detalheGrupo}</LinhaGrupo>
      <tr className={tseTabela.tr}>
        <td className={cn(tseTabela.td, 'px-3 py-2 pl-5 font-medium')}>SUAS</td>
        <CelulaMoeda valor={limite} />
        <td className={cn(tseTabela.td, 'px-3 py-2')}>
          <div className="flex items-center justify-end gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--tse-muted)]">R$</span>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Valor de propostas SUAS"
              value={propostasTexto}
              onChange={(e) => setPropostasTexto(e.target.value)}
              onBlur={() => setPropostasTexto(formatarInputMoeda(propostas))}
              className={cn(
                tseCampoClass,
                'h-7 max-w-[8.5rem] px-2 text-right text-[12.5px] font-bold tabular-nums',
              )}
            />
            <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--tse-muted)]" aria-hidden />
          </div>
        </td>
        <CelulaMoeda valor={saldo} className={cn('font-semibold', corSaldoTexto(saldo, pct))} />
        <td className={cn(tseTabela.td, 'px-3 py-2')}>
          <BarraUtilizacao pct={pct} />
        </td>
      </tr>
    </>
  )
}

function LegendaUtilizacao() {
  const itens: Array<{ faixa: Exclude<FaixaUtilizacao, 'vazio'>; label: string }> = [
    { faixa: 'confortavel', label: '0–69% · disponibilidade confortável' },
    { faixa: 'atencao', label: '70–89% · atenção à disponibilidade' },
    { faixa: 'limite', label: '90–100% · próximo do teto' },
    { faixa: 'estouro', label: '>100% · teto ultrapassado' },
  ]

  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[var(--tse-muted)]">
      {itens.map((item) => (
        <li key={item.faixa} className="inline-flex items-center gap-1.5">
          <span className={cn('h-2 w-2.5 rounded-sm', COR_BARRA[item.faixa])} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export type ResumosMacPapModalidade = {
  mac: Record<ModalidadeLimite, ResumoTeto | null>
  pap: Record<ModalidadeLimite, ResumoTeto | null>
}

export type ResumosPrograma = {
  pap: ResumoTeto | null
  mac: ResumoTeto | null
}

/** Tabela executiva de disponibilidade orçamentária (PAP / MAC / SUAS). */
export function FichaAtendimentoTetosBloco({
  municipio,
  resumos,
  resumosPrograma,
  resumoSuas,
  populacao,
  classificacaoSuas,
  exercicioAtivo,
}: {
  municipio: string | null
  resumos: ResumosMacPapModalidade
  resumosPrograma?: ResumosPrograma | null
  resumoSuas: ResumoTeto | null
  populacao: number | null
  classificacaoSuas: { porte: string; valorFormatado: string }
  exercicioAtivo?: number | null
}) {
  return (
    <TseCard
      titulo={
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-0.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
          Disponibilidade orçamentária
        </span>
      }
      subtitulo={`Tetos por programa e modalidade${exercicioAtivo ? ` · Exercício ${exercicioAtivo}` : ''}`}
    >
      <div className="mt-3">
        {!municipio ? (
          <TseVazio>Selecione um município para carregar os tetos.</TseVazio>
        ) : (
          <>
            <div className={cn(tseTabela.container, 'shadow-none')}>
              <table className={cn(tseTabela.table, 'text-[13px]')} data-tse-tabela>
                <thead className={tseTabela.thead}>
                  <tr>
                    <th className={cn(tseTabela.th, 'px-3 py-2')}>Programa / modalidade</th>
                    <th className={cn(tseTabela.th, 'px-3 py-2 text-right')}>Limite (R$)</th>
                    <th className={cn(tseTabela.th, 'px-3 py-2 text-right')}>Propostas (R$)</th>
                    <th className={cn(tseTabela.th, 'px-3 py-2 text-right')}>Saldo (R$)</th>
                    <th className={cn(tseTabela.th, 'px-3 py-2')}>Utilização</th>
                  </tr>
                </thead>
                <tbody>
                  <LinhaGrupo>PAP — Atenção Primária</LinhaGrupo>
                  <LinhaModalidade rotulo="Individual" resumo={resumos.pap.individual} />
                  <LinhaModalidade rotulo="Coletiva" resumo={resumos.pap.coletiva} />
                  {resumosPrograma ? (
                    <LinhaModalidade rotulo="Programa" resumo={resumosPrograma.pap} />
                  ) : null}

                  <LinhaGrupo>MAC — Média e Alta Complexidade</LinhaGrupo>
                  <LinhaModalidade rotulo="Individual" resumo={resumos.mac.individual} />
                  <LinhaModalidade rotulo="Coletiva" resumo={resumos.mac.coletiva} />
                  {resumosPrograma ? (
                    <LinhaModalidade rotulo="Programa" resumo={resumosPrograma.mac} />
                  ) : null}

                  {resumoSuas?.limite == null ? (
                    <>
                      <LinhaGrupo>
                        SUAS — Assistência Social
                        {populacao != null
                          ? ` · Pop. ${populacao.toLocaleString('pt-BR')}`
                          : null}
                      </LinhaGrupo>
                      <tr className={tseTabela.tr}>
                        <td
                          colSpan={5}
                          className={cn(tseTabela.td, 'px-3 py-2 pl-5 text-[var(--tse-muted)]')}
                        >
                          População não encontrada (IBGE).
                        </td>
                      </tr>
                    </>
                  ) : (
                    <LinhaSuasEditavel
                      resumo={resumoSuas}
                      municipio={municipio}
                      detalheGrupo={
                        <>
                          SUAS — Assistência Social
                          {classificacaoSuas.porte ? ` · ${classificacaoSuas.porte}` : ''}
                        </>
                      }
                    />
                  )}
                </tbody>
              </table>
            </div>
            <LegendaUtilizacao />
          </>
        )}
      </div>
    </TseCard>
  )
}
