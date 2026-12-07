'use client'

import type { ReactNode } from 'react'
import { formatarBrl, formatarData, textoProrrogacao } from '@/lib/transferegov-especiais/ficha'
import { NORMA_LEGADO_ADPF_854, SITUACAO_LEGADO_ADPF_854 } from '@/lib/transferegov-especiais/prazos'
import type { CicloRelatorio, NormaRef, PrazosAdministrativos, RelatorioFinal } from '@/lib/transferegov-especiais/types'
import { TseCard, TseDado, TseDados, TseStatus, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import { COR_ALERTA, COR_SINAL } from '@/components/emendas/acompanhamento/rotulos'

const SITUACAO_CICLO: Record<CicloRelatorio['situacao'], { rotulo: string; cor: string }> = {
  localizado: { rotulo: 'Localizado', cor: COR_SINAL.confirmado },
  localizado_apos_marco: { rotulo: 'Inserido depois', cor: COR_ALERTA.info },
  em_elaboracao: { rotulo: 'Em elaboração', cor: COR_ALERTA.atencao },
  nao_localizado: { rotulo: 'Não localizado na fonte', cor: COR_ALERTA.atencao },
  modelo_antigo_sem_data: { rotulo: 'Modelo antigo (sem data)', cor: COR_ALERTA.info },
}

const SITUACAO_FINAL: Record<RelatorioFinal['situacao'], { rotulo: string; cor: string }> = {
  localizado: SITUACAO_CICLO.localizado,
  em_elaboracao: SITUACAO_CICLO.em_elaboracao,
  nao_localizado: SITUACAO_CICLO.nao_localizado,
  modelo_antigo_sem_data: SITUACAO_CICLO.modelo_antigo_sem_data,
  ainda_nao_devido: { rotulo: 'Ainda não devido', cor: COR_SINAL.nao_testado },
}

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
      <h4 className="text-[12px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">{titulo}</h4>
      {children}
    </section>
  )
}

/** Prazo declarado pelo ente x prazo legal (IN TCU 93/2024) x marcos de relatório de gestão. */
export function PrazosCard({ prazos }: { prazos: PrazosAdministrativos }) {
  const { declarado, legal, programacao, relatorios } = prazos
  return (
    <TseCard
      titulo="Prazos"
      subtitulo="O prazo declarado vem do plano de trabalho; o prazo legal é calculado pela norma. Ausência de dado na fonte não comprova descumprimento."
    >
      <div className="mt-3 space-y-3 text-[12.5px]">
        <Secao titulo="Declarado no plano de trabalho">
          {declarado.estado === 'informado' ? (
            <>
              <TseDados className="mt-2 space-y-1.5 text-[12.5px]">
                <TseDado rotulo="Execução" valor={`${formatarData(declarado.inicio)} a ${formatarData(declarado.fim)}`} />
                <TseDado rotulo="Meses declarados" valor={declarado.meses ?? '—'} />
              </TseDados>
              {declarado.situacao?.toUpperCase() === SITUACAO_LEGADO_ADPF_854 ? (
                <>
                  <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">
                    Situação “Legado ADPF 854 / NT-TCU”: o plano foi dispensado de análise prévia. Não indica obra concluída.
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
              <TseDados className="mt-2 space-y-1.5 text-[12.5px]">
                <TseDado rotulo="Recebimento (1ª OB)" valor={formatarData(legal.recebimentoEm)} />
                <TseDado
                  rotulo={legal.baseValor === 'recebido' ? 'Valor recebido' : 'Valor do plano'}
                  valor={formatarBrl(legal.valorBase)}
                  sufixo={`(${legal.faixa})`}
                />
                <TseDado rotulo="Prazo" valor={`${legal.meses} meses`} sufixo={`a partir de ${formatarData(legal.inicioContagem)}`} />
                <TseDado rotulo="Fim do prazo legal" valor={formatarData(legal.fim)} />
              </TseDados>
              {legal.transicao ? (
                <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">Recebido antes da IN TCU 93/2024: contagem pela regra de transição.</p>
              ) : null}
              {legal.recebimentoEmAnosDiferentes ? (
                <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">Pagamentos em anos diferentes: contagem pela primeira OB, a confirmar.</p>
              ) : null}
              <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">
                {legal.prorrogacao
                  ? `Justificativa de prorrogação no plano de trabalho: ${textoProrrogacao(legal.prorrogacao)}. O novo prazo não é informado pela fonte.`
                  : 'Nenhuma justificativa de prorrogação registrada no plano de trabalho.'}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[var(--tse-muted)]">{legal.motivo}</p>
          )}
          <Normas normas={legal.normas} />
        </Secao>

        {programacao.estado === 'nao_localizada' ? (
          <Secao titulo="Plano de trabalho (programação)">
            <p className="mt-1">
              Não localizado na fonte. Prazo de 60 dias do recebimento: {formatarData(programacao.devidaAte)}
              {programacao.vencida ? ' (vencido)' : ''}.
            </p>
          </Secao>
        ) : null}

        <Secao titulo="Relatórios de gestão">
          {relatorios.estado === 'avaliado' ? (
            <>
              {prazos.concluido ? <p className="mt-1 font-semibold">Conclusão informada pelo ente (relatório final disponibilizado).</p> : null}
              {relatorios.ciclos.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {relatorios.ciclos.map((c) => (
                    <li key={c.marco} className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tabular-nums">{formatarData(c.marco)}</span>
                      <TseStatus cor={SITUACAO_CICLO[c.situacao].cor}>
                        {c.situacao === 'nao_localizado' && !relatorios.antigos.consultado
                          ? 'Não localizado no modelo atual'
                          : SITUACAO_CICLO[c.situacao].rotulo}
                      </TseStatus>
                      {c.relatorioEm ? <span className="text-[var(--tse-muted)]">relatório de {formatarData(c.relatorioEm)}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[var(--tse-muted)]">Nenhum marco anual de 30/06 vencido até hoje.</p>
              )}
              {relatorios.final ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-semibold">Final</span>
                  <TseStatus cor={SITUACAO_FINAL[relatorios.final.situacao].cor}>{SITUACAO_FINAL[relatorios.final.situacao].rotulo}</TseStatus>
                  <span className="text-[var(--tse-muted)]">
                    {relatorios.final.devidoAte ? `até ${formatarData(relatorios.final.devidoAte)}` : 'data-limite não calculável'}
                    {relatorios.final.aplicabilidadeAConfirmar ? ' · aplicabilidade a confirmar' : ''}
                  </span>
                </div>
              ) : null}
              <p className="mt-2 text-[11.5px] text-[var(--tse-muted)]">
                {relatorios.antigos.consultado
                  ? relatorios.antigos.quantidade > 0
                    ? `Modelo antigo: ${relatorios.antigos.quantidade} relatório(s) (${relatorios.antigos.situacoes.join(', ')}), sem data na fonte.`
                    : 'Modelo antigo consultado: nenhum relatório.'
                  : 'Modelo antigo ainda não consultado nesta cópia. Atualize a emenda.'}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[var(--tse-muted)]">{relatorios.motivo}</p>
          )}
          <Normas normas={relatorios.normas} />
        </Secao>
      </div>
    </TseCard>
  )
}
