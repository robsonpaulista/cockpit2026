'use client'

import { useMemo, useState } from 'react'
import { TseCard, tseTabela } from '@/components/tse/tse-ui'
import { estiloCabecalhoPartido } from '@/lib/partido-cores'
import { cn } from '@/lib/utils'

export type ChapasSobraPartidoRow = {
  partido: string
  votosTotal: number
  vagasDiretas: number
  vagasObtidas: number
}

export type ChapasHistoricoSobra = {
  rodada: number
  partido: string
  quocientePartidario: number
  vaga: number
}

type Props = {
  partidosComVagas: ChapasSobraPartidoRow[]
  historicoSobras: ChapasHistoricoSobra[]
  vagasDiretasTotal: number
  vagasSobrasTotal: number
  totalVagas: number
  className?: string
}

function formatQp(n: number): string {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
}

function formatVotos(n: number): string {
  return n.toLocaleString('pt-BR')
}

/** Matriz de médias por rodada (estado imediatamente antes de cada vaga de sobra). */
export function ChapasSobrasTabela({
  partidosComVagas,
  historicoSobras,
  vagasDiretasTotal,
  vagasSobrasTotal,
  totalVagas,
  className,
}: Props) {
  const [detalhe, setDetalhe] = useState<{
    partido: string
    rodada: number
    vaga: number
    votos: number
    vagasAntes: number
    qp: number
    ganhador: boolean
  } | null>(null)

  const matriz = useMemo(() => {
    return partidosComVagas.map((p) => {
      const medias: Array<{ qp: number; vagasAntes: number; ganhador: boolean; vagaAbs: number }> = []
      for (let i = 0; i < historicoSobras.length; i++) {
        let sobrasAntes = 0
        for (let j = 0; j < i; j++) {
          if (historicoSobras[j]!.partido === p.partido) sobrasAntes++
        }
        const vagasAntes = p.vagasDiretas + sobrasAntes
        const qp = p.votosTotal / (vagasAntes + 1)
        const ganhador = historicoSobras[i]!.partido === p.partido
        medias.push({
          qp,
          vagasAntes,
          ganhador,
          vagaAbs: historicoSobras[i]!.vaga,
        })
      }
      const mediaInicial = p.votosTotal / (p.vagasDiretas + 1)
      return { ...p, mediaInicial, medias }
    })
  }, [partidosComVagas, historicoSobras])

  return (
    <div className={cn('grid gap-3 xl:grid-cols-[minmax(0,1fr)_220px]', className)}>
      <TseCard
        className="min-w-0 overflow-hidden p-3"
        titulo={
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-0.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
            Distribuição das sobras
          </span>
        }
        subtitulo="Evolução das médias partidárias a cada rodada (D'Hondt)"
      >
        <div className={cn(tseTabela.container, 'mt-2 shadow-none')}>
          <div className="overflow-x-auto">
            <table className={cn(tseTabela.table, 'min-w-[640px] text-[12px]')} data-tse-tabela>
              <thead className={tseTabela.thead}>
                <tr>
                  <th className={cn(tseTabela.th, 'sticky left-0 z-[1] bg-[#FAFAF8] px-2.5 py-1.5')}>
                    Partido
                  </th>
                  <th className={cn(tseTabela.th, 'px-2.5 py-1.5 text-right')}>Votos</th>
                  <th className={cn(tseTabela.th, 'px-2.5 py-1.5 text-right')}>Diretas</th>
                  <th className={cn(tseTabela.th, 'px-2.5 py-1.5 text-right')}>Inicial</th>
                  {historicoSobras.map((s) => (
                    <th key={s.rodada} className={cn(tseTabela.th, 'px-2.5 py-1.5 text-right')}>
                      {s.vaga}ª vaga
                    </th>
                  ))}
                  <th className={cn(tseTabela.th, 'px-2.5 py-1.5 text-right')}>Total</th>
                </tr>
              </thead>
              <tbody>
                {matriz.map((row) => {
                  const estilo = estiloCabecalhoPartido(row.partido)
                  return (
                    <tr key={row.partido} className={tseTabela.tr}>
                      <td
                        className={cn(
                          tseTabela.td,
                          'sticky left-0 z-[1] bg-white px-2.5 py-1.5 font-medium',
                        )}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: estilo.accent }}
                            aria-hidden
                          />
                          {row.partido}
                        </span>
                      </td>
                      <td className={cn(tseTabela.td, 'px-2.5 py-1.5 text-right tabular-nums')}>
                        {formatVotos(row.votosTotal)}
                      </td>
                      <td className={cn(tseTabela.td, 'px-2.5 py-1.5 text-right tabular-nums')}>
                        {row.vagasDiretas}
                      </td>
                      <td className={cn(tseTabela.td, 'px-2.5 py-1.5 text-right tabular-nums text-[var(--tse-muted)]')}>
                        {formatQp(row.mediaInicial)}
                      </td>
                      {row.medias.map((m, idx) => (
                        <td key={idx} className={cn(tseTabela.td, 'px-1.5 py-1 text-right')}>
                          <button
                            type="button"
                            onClick={() =>
                              setDetalhe({
                                partido: row.partido,
                                rodada: idx + 1,
                                vaga: m.vagaAbs,
                                votos: row.votosTotal,
                                vagasAntes: m.vagasAntes,
                                qp: m.qp,
                                ganhador: m.ganhador,
                              })
                            }
                            className={cn(
                              'w-full rounded px-1.5 py-0.5 text-right tabular-nums transition-colors',
                              m.ganhador
                                ? 'font-bold'
                                : 'text-[var(--tse-muted)] hover:bg-[var(--tse-bar)]',
                            )}
                            style={
                              m.ganhador
                                ? {
                                    backgroundColor: estilo.softBg,
                                    color: estilo.accent,
                                  }
                                : undefined
                            }
                            title={`${row.partido}: ${formatVotos(row.votosTotal)} ÷ (${m.vagasAntes} + 1)`}
                          >
                            {formatQp(m.qp)}
                          </button>
                        </td>
                      ))}
                      <td className={cn(tseTabela.td, 'px-2.5 py-1.5 text-right font-bold tabular-nums')}>
                        {row.vagasObtidas}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {detalhe ? (
          <div className="mt-2 rounded-lg border border-[var(--tse-border)] bg-[var(--tse-bar)] px-3 py-2 text-[12px]">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-[var(--tse-text)]">
                {detalhe.partido} · {detalhe.vaga}ª vaga (rodada {detalhe.rodada})
              </p>
              <button
                type="button"
                onClick={() => setDetalhe(null)}
                className="text-[11px] font-semibold text-[var(--tse-olive)] hover:underline"
              >
                Fechar
              </button>
            </div>
            <p className="mt-1 text-[var(--tse-muted)]">
              Fórmula: votos ÷ (vagas já obtidas + 1) ={' '}
              <span className="font-semibold tabular-nums text-[var(--tse-text)]">
                {formatVotos(detalhe.votos)} ÷ ({detalhe.vagasAntes} + 1) ={' '}
                {detalhe.qp.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
              </span>
            </p>
            <p className="mt-0.5 text-[var(--tse-muted)]">
              {detalhe.ganhador
                ? 'Partido contemplado nesta rodada (maior média).'
                : 'Não contemplado nesta rodada.'}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-[var(--tse-muted)]">
            Clique em uma célula de rodada para ver a fórmula aplicada.
          </p>
        )}
      </TseCard>

      <TseCard
        className="h-fit p-3"
        titulo={
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-0.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
            Resumo das vagas
          </span>
        }
      >
        <dl className="mt-2 space-y-2 text-[13px]">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--tse-muted)]">Vagas diretas</dt>
            <dd className="font-bold tabular-nums">{vagasDiretasTotal}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--tse-muted)]">Vagas por sobras</dt>
            <dd className="font-bold tabular-nums">{vagasSobrasTotal}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-[#EEEEEE] pt-2">
            <dt className="font-semibold">Total de vagas</dt>
            <dd className="font-black tabular-nums">{totalVagas}</dd>
          </div>
        </dl>
      </TseCard>
    </div>
  )
}
