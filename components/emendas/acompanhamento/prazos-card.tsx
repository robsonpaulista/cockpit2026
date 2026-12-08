'use client'

import type { ReactNode } from 'react'
import { formatarData, textoProrrogacao } from '@/lib/transferegov-especiais/ficha'
import { NORMA_LEGADO_ADPF_854, SITUACAO_LEGADO_ADPF_854 } from '@/lib/transferegov-especiais/prazos'
import type { NormaRef, PrazosAdministrativos } from '@/lib/transferegov-especiais/types'
import { TseStatus, tseCardClass, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import { COR_ALERTA, COR_SINAL } from '@/components/emendas/acompanhamento/rotulos'
import { cn } from '@/lib/utils'

function Normas({ normas }: { normas: NormaRef[] }) {
  return (
    <p className="mt-1 text-[11px] text-[var(--tse-muted)]">
      {normas.map((n, i) => (
        <span key={`${n.norma}-${n.dispositivo}`}>
          {i > 0 ? ' · ' : ''}
          <a href={n.url} target="_blank" rel="noopener noreferrer" className={tseLinkAcaoClass}>
            {n.norma}, {n.dispositivo}
          </a>
        </span>
      ))}
    </p>
  )
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-[#F2F2EE] pt-3 first:border-t-0 first:pt-0">
      <h4 className="text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">{titulo}</h4>
      {children}
    </section>
  )
}

function formatarDataLonga(iso: string | null | undefined): string {
  if (!iso) return '—'
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return formatarData(iso)
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return `${Number(m[3])} ${meses[Number(m[2]) - 1]} ${m[1]}`
}

function TimelineLegal({ inicioContagem, fim }: { inicioContagem: string; fim: string }) {
  return (
    <div className="mt-3">
      <div className="relative h-2 overflow-hidden rounded-full bg-[var(--tse-zero)]">
        <div className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-[var(--tse-olive)]" />
        <div className="absolute inset-y-0 left-1/3 w-1/3 bg-[color-mix(in_srgb,var(--tse-yellow)_55%,white)]" />
      </div>
      <div className="mt-1.5 flex justify-between text-[10.5px] font-semibold tabular-nums text-[var(--tse-muted)]">
        <span>{formatarData(inicioContagem)}</span>
        <span>{formatarData(fim)}</span>
      </div>
    </div>
  )
}

/** Prazo declarado pelo ente x prazo legal (IN TCU 93/2024) x marcos de relatório de gestão. */
export function PrazosCard({ prazos }: { prazos: PrazosAdministrativos }) {
  const { declarado, legal, programacao, relatorios } = prazos
  return (
    <section className={cn(tseCardClass)}>
      <h3 className="text-[15px] font-bold">Controle de prazos</h3>
      <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">
        Prazo declarado no plano × prazo legal da IN TCU 93/2024. Ausência na fonte não prova descumprimento.
      </p>

      <div className="mt-4 space-y-3 text-[12.5px]">
        <Secao titulo="Prazo declarado (plano de trabalho)">
          {declarado.estado === 'informado' ? (
            <>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-[var(--tse-muted)]">Início</div>
                  <div className="font-semibold tabular-nums">{formatarData(declarado.inicio)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-[var(--tse-muted)]">Fim</div>
                  <div className="font-semibold tabular-nums">{formatarData(declarado.fim)}</div>
                </div>
              </div>
              {declarado.situacao?.toUpperCase() === SITUACAO_LEGADO_ADPF_854 ? (
                <>
                  <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">
                    Situação “Legado ADPF 854 / NT-TCU”: análise prévia dispensada. Não indica obra concluída.
                  </p>
                  <Normas normas={[NORMA_LEGADO_ADPF_854]} />
                </>
              ) : null}
            </>
          ) : (
            <p className="mt-1 text-[var(--tse-muted)]">{declarado.motivo}</p>
          )}
        </Secao>

        <Secao titulo="Prazo legal de execução">
          {legal.estado === 'calculado' ? (
            <>
              <div className="mt-1 text-[22px] font-extrabold leading-none tracking-tight tabular-nums">
                {formatarDataLonga(legal.fim)}
              </div>
              <p className="mt-1 text-[12px] text-[var(--tse-muted)]">
                {legal.meses} meses · faixa {legal.faixa}
              </p>
              <TimelineLegal inicioContagem={legal.inicioContagem} fim={legal.fim} />
              <div className="mt-2 text-[12px]">
                <span className="text-[var(--tse-muted)]">Recebimento (1ª OB): </span>
                <span className="font-semibold tabular-nums">{formatarData(legal.recebimentoEm)}</span>
              </div>
              {legal.prorrogacao ? (
                <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">
                  Justificativa de prorrogação: {textoProrrogacao(legal.prorrogacao)}.
                </p>
              ) : null}
            </>
          ) : (
            <p className="mt-1 text-[var(--tse-muted)]">{legal.motivo}</p>
          )}
          <Normas normas={legal.normas} />
        </Secao>

        {programacao.estado === 'nao_localizada' ? (
          <Secao titulo="Programação do plano">
            <p className="mt-1">
              Não localizado. Prazo de 60 dias: {formatarData(programacao.devidaAte)}
              {programacao.vencida ? ' (vencido)' : ''}.
            </p>
          </Secao>
        ) : null}

        <Secao titulo="Relatório de gestão">
          {relatorios.estado === 'avaliado' && relatorios.final ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span>
                Relatório final:{' '}
                <span className="font-semibold tabular-nums">
                  {relatorios.final.devidoAte ? formatarData(relatorios.final.devidoAte) : 'data-limite não calculável'}
                </span>
              </span>
              <TseStatus
                cor={
                  relatorios.final.situacao === 'ainda_nao_devido'
                    ? COR_SINAL.nao_testado
                    : relatorios.final.situacao === 'localizado'
                      ? COR_SINAL.confirmado
                      : COR_ALERTA.atencao
                }
              >
                {relatorios.final.situacao === 'ainda_nao_devido'
                  ? 'Ainda não devido'
                  : relatorios.final.situacao === 'localizado'
                    ? 'Localizado'
                    : relatorios.final.situacao === 'em_elaboracao'
                      ? 'Em elaboração'
                      : 'Não localizado'}
              </TseStatus>
            </div>
          ) : relatorios.estado === 'avaliado' ? (
            <p className="mt-1 text-[var(--tse-muted)]">Sem marco de relatório final calculado.</p>
          ) : (
            <p className="mt-1 text-[var(--tse-muted)]">{relatorios.motivo}</p>
          )}
          <Normas normas={relatorios.normas} />
        </Secao>
      </div>
    </section>
  )
}
