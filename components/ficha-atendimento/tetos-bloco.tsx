'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { TseBarraRotulo, TseCard, TseVazio, tseCampoClass } from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'
import type { ModalidadeLimite } from '@/lib/emenda-modalidade'
import type { ResumoTeto } from '@/lib/fns-tetos-saldo'
import { formatarMoedaFicha } from '@/lib/ficha-lideranca-resumo'

function LinhaTeto({ rotulo, valor, className }: { rotulo: string; valor: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1 text-[13px]">
      <dt className="text-[var(--tse-muted)]">{rotulo}</dt>
      <dd className={cn('text-right font-bold tabular-nums', className)} title={valor}>
        {valor}
      </dd>
    </div>
  )
}

const corSaldo = (saldo: number | null): string | undefined =>
  saldo == null ? undefined : saldo < 0 ? 'text-red-600' : saldo > 0 ? 'text-[var(--tse-olive)]' : undefined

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
  return Math.round(n).toLocaleString('pt-BR')
}

/** Limite, propostas e saldo, com a barra de quanto do teto já foi usado. */
function ResumoModalidade({ titulo, resumo }: { titulo?: string; resumo: ResumoTeto | null }) {
  const limite = resumo?.limite ?? null
  const saldo = resumo?.saldo ?? null
  const usado = limite && limite > 0 ? ((resumo?.propostas ?? 0) / limite) * 100 : null
  return (
    <div>
      {titulo ? (
        <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--tse-gold-text)]">{titulo}</div>
      ) : null}
      <dl className="mt-1 divide-y divide-[#EEEEEE]">
        <LinhaTeto rotulo="Limite" valor={formatarMoedaFicha(limite)} />
        <LinhaTeto rotulo="Propostas" valor={formatarMoedaFicha(resumo?.propostas)} />
        <LinhaTeto rotulo="Saldo" valor={formatarMoedaFicha(saldo)} className={corSaldo(saldo)} />
      </dl>
      {usado != null ? (
        <TseBarraRotulo pct={Math.min(usado, 100)} rotulo={`${usado.toFixed(0)}% usado`} />
      ) : null}
    </div>
  )
}

/** SUAS: limite fixo, propostas editáveis, saldo = limite − propostas. */
function ResumoSuasEditavel({
  resumo,
  municipio,
}: {
  resumo: ResumoTeto
  municipio: string
}) {
  const limite = resumo.limite
  const [propostasTexto, setPropostasTexto] = useState<string>(() =>
    formatarInputMoeda(resumo.propostas),
  )

  useEffect(() => {
    setPropostasTexto(formatarInputMoeda(resumo.propostas))
  }, [municipio, resumo.propostas])

  const propostas = parseMoedaInput(propostasTexto)
  const saldo = limite != null ? limite - propostas : null
  const usado = limite != null && limite > 0 ? (propostas / limite) * 100 : null

  return (
    <div>
      <dl className="mt-1 divide-y divide-[#EEEEEE]">
        <LinhaTeto rotulo="Limite" valor={formatarMoedaFicha(limite)} />
        <div className="flex items-center justify-between gap-2 py-1 text-[13px]">
          <dt className="shrink-0 text-[var(--tse-muted)]">Propostas</dt>
          <dd className="min-w-0 flex-1">
            <div className="flex items-center justify-end gap-1">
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
                  'h-8 max-w-[9.5rem] text-right font-bold tabular-nums',
                )}
              />
            </div>
          </dd>
        </div>
        <LinhaTeto rotulo="Saldo" valor={formatarMoedaFicha(saldo)} className={corSaldo(saldo)} />
      </dl>
      {usado != null ? (
        <TseBarraRotulo pct={Math.min(usado, 100)} rotulo={`${usado.toFixed(0)}% usado`} />
      ) : null}
    </div>
  )
}

function BlocoLinha({
  sigla,
  nome,
  detalhe,
  children,
}: {
  sigla: string
  nome: string
  detalhe?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-w-0 rounded-xl bg-[var(--tse-bar)] p-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <div className="text-[17px] font-black">{sigla}</div>
        <div className="text-[12px] text-[var(--tse-muted)]">{nome}</div>
        {detalhe ? <div className="text-[12px] text-[var(--tse-muted)]">· {detalhe}</div> : null}
      </div>
      <div className="mt-3">{children}</div>
    </div>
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

/** Uma linha por tipo: PAP, MAC e SUAS. */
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
      titulo="Tetos por programa"
      subtitulo={`Emendas (individual/coletiva), PROGRAMA e SUAS${exercicioAtivo ? ` · exercício ${exercicioAtivo}` : ''}`}
    >
      <div className="mt-4">
        {!municipio ? (
          <TseVazio>Selecione um município para carregar os tetos.</TseVazio>
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            <BlocoLinha sigla="PAP" nome="Atenção Primária">
              <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <ResumoModalidade titulo="Individual" resumo={resumos.pap.individual} />
                <ResumoModalidade titulo="Coletiva" resumo={resumos.pap.coletiva} />
                {resumosPrograma ? (
                  <ResumoModalidade titulo="Programa" resumo={resumosPrograma.pap} />
                ) : null}
              </div>
            </BlocoLinha>

            <BlocoLinha sigla="MAC" nome="Média e Alta Complexidade">
              <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <ResumoModalidade titulo="Individual" resumo={resumos.mac.individual} />
                <ResumoModalidade titulo="Coletiva" resumo={resumos.mac.coletiva} />
                {resumosPrograma ? (
                  <ResumoModalidade titulo="Programa" resumo={resumosPrograma.mac} />
                ) : null}
              </div>
            </BlocoLinha>

            <BlocoLinha
              sigla="SUAS"
              nome="Assistência Social"
              detalhe={
                <>
                  Pop. <strong className="text-[var(--tse-text)]">{populacao?.toLocaleString('pt-BR') ?? '—'}</strong>
                  {' · '}
                  {classificacaoSuas.porte} ·{' '}
                  <strong className="tabular-nums text-[var(--tse-text)]">{classificacaoSuas.valorFormatado}</strong>
                </>
              }
            >
              {resumoSuas?.limite == null ? (
                <div className="text-[13px] text-[var(--tse-muted)]">População não encontrada (IBGE).</div>
              ) : (
                <div className="max-w-md">
                  <ResumoSuasEditavel resumo={resumoSuas} municipio={municipio} />
                </div>
              )}
            </BlocoLinha>
          </div>
        )}
      </div>
    </TseCard>
  )
}
