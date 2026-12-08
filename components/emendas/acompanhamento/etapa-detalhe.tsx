'use client'

import type { ReactNode } from 'react'
import { formatarBrl, formatarData } from '@/lib/transferegov-especiais/ficha'
import type { FonteCandidato } from '@/lib/transferegov-especiais/candidatos'
import {
  chaveConsultaCandidatos,
  type CandidatoRow,
  type PainelAcompanhamento,
  type RevisaoRow,
} from '@/lib/transferegov-especiais/persistencia'
import { sinalDeCandidatos } from '@/lib/transferegov-especiais/sinais'
import type { DocumentoPagamento, FichaEmenda, Sinal, SinalId } from '@/lib/transferegov-especiais/types'
import { tseCardClass, tseLinkAcaoClass, tseTabela } from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'
import type { PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import {
  COR_SINAL,
  ROTULO_DOCUMENTO_PAGAMENTO,
  ROTULO_FINANCEIRO,
  ROTULO_ORIGEM,
  ROTULO_SINAL,
  ROTULO_TEMPORAL,
  formatarDataHora,
} from '@/components/emendas/acompanhamento/rotulos'

const FONTE_DO_SINAL: Partial<Record<SinalId, FonteCandidato>> = { contrato: 'pncp', obra_fisica: 'obrasgov' }

const ROTULO_ACAO: Record<RevisaoRow['acao'], string> = {
  confirmar: 'Confirmado',
  rejeitar: 'Rejeitado',
  desfazer: 'Desfeito',
}

function Historico({ revisoes, nomes }: { revisoes: RevisaoRow[]; nomes: Record<string, string> }) {
  if (revisoes.length === 0) return null
  return (
    <ul className="mt-2 space-y-1 border-t border-[#F2F2EE] pt-2 text-[11.5px] text-[var(--tse-muted)]">
      {revisoes.map((r) => (
        <li key={r.id}>
          <span className="font-semibold text-[var(--tse-text)]">{ROTULO_ACAO[r.acao]}</span> por {nomes[r.usuario_id] ?? 'usuário'} em{' '}
          {formatarDataHora(r.criado_em)}: “{r.justificativa}”
          {r.evidencia ? (
            <>
              {' '}
              · Evidência:{' '}
              {/^https?:\/\//.test(r.evidencia) ? (
                <a href={r.evidencia} target="_blank" rel="noopener noreferrer" className={tseLinkAcaoClass}>
                  {r.evidencia}
                </a>
              ) : (
                r.evidencia
              )}
            </>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function CandidatoCard({
  c,
  historico,
  nomes,
  pedirRevisao,
}: {
  c: CandidatoRow
  historico: RevisaoRow[]
  nomes: Record<string, string>
  pedirRevisao: (p: PedidoRevisao) => void
}) {
  const k = c.criterios
  const descricao = `${c.titulo ?? c.id_externo}${c.valor != null ? ` · ${formatarBrl(c.valor)}` : ''}`
  return (
    <li
      className={cn(
        'rounded-lg border bg-white p-2.5 text-[12px]',
        c.decisao === 'confirmado' ? 'border-[var(--tse-olive)]' : 'border-[#EAEAE5]',
        c.decisao === 'rejeitado' && 'opacity-70',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-bold">{c.titulo ?? c.id_externo}</span>
        <span className="text-[11px] font-semibold uppercase text-[var(--tse-muted)]">
          {c.nivel} · {c.pontuacao} pts
        </span>
        {c.situacao ? <span className="text-[var(--tse-muted)]">{c.situacao}</span> : null}
        {c.url ? (
          <a href={c.url} target="_blank" rel="noopener noreferrer" className={tseLinkAcaoClass}>
            Abrir na fonte
          </a>
        ) : null}
      </div>
      <p className="mt-1">{c.descricao || '—'}</p>
      <p className="mt-1 text-[var(--tse-muted)]">
        {c.valor != null ? formatarBrl(c.valor) : 'Valor não informado'}
        {c.data_referencia ? ` · ${formatarData(c.data_referencia)}` : ''}
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-[var(--tse-muted)]">
        {k.natureza.emComum.length > 0 ? <li>Natureza: {k.natureza.emComum.join(', ').replace(/_/g, ' ')}</li> : null}
        {k.acoes.candidato.length > 0 ? (
          <li>Ação: {k.acoes.candidato.map((a) => (a === 'obra' ? 'obra' : 'aquisição')).join(' + ')}</li>
        ) : (
          <li>Ação não identificada</li>
        )}
        {k.localidadesEmComum.length > 0 ? (
          <li className="font-semibold text-[var(--tse-text)]">Local: {k.localidadesEmComum.join(', ')}</li>
        ) : null}
        {k.palavrasEmComum.length > 0 ? <li>Palavras: {k.palavrasEmComum.join(', ')}</li> : null}
        <li>{ROTULO_ORIGEM[k.origem]}</li>
        <li>{ROTULO_TEMPORAL[k.temporal]}</li>
        <li>{ROTULO_FINANCEIRO[k.financeiro]}</li>
        {k.executorConfere ? <li>Mesmo CNPJ do executor</li> : null}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {c.decisao === 'pendente' ? (
          <>
            <button
              type="button"
              onClick={() => pedirRevisao({ alvo: 'candidato', id: c.id, acao: 'confirmar', descricao })}
              className="inline-flex h-8 items-center rounded-lg border border-[#E5E5DF] bg-white px-3 text-[12px] font-semibold hover:bg-[#F7F7F4]"
            >
              Confirmar vínculo
            </button>
            <button
              type="button"
              onClick={() => pedirRevisao({ alvo: 'candidato', id: c.id, acao: 'rejeitar', descricao })}
              className={tseLinkAcaoClass}
            >
              Rejeitar
            </button>
          </>
        ) : (
          <>
            <span className="font-semibold">{c.decisao === 'confirmado' ? 'Vínculo confirmado (revisão humana)' : 'Rejeitado na revisão'}</span>
            <button
              type="button"
              onClick={() => pedirRevisao({ alvo: 'candidato', id: c.id, acao: 'desfazer', descricao })}
              className={tseLinkAcaoClass}
            >
              Desfazer
            </button>
          </>
        )}
      </div>
      <Historico revisoes={historico} nomes={nomes} />
    </li>
  )
}

function TabelaPagamento({ docs }: { docs: DocumentoPagamento[] }) {
  return (
    <div className={cn(tseTabela.container, 'mt-3 border-0 shadow-none')}>
      <table className={tseTabela.table} data-tse-tabela="">
        <thead className={tseTabela.thead}>
          <tr>
            <th className={tseTabela.th}>Documento</th>
            <th className={tseTabela.th}>Identificação</th>
            <th className={tseTabela.th}>Data</th>
            <th className={cn(tseTabela.th, 'text-right')}>Valor</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr key={`${d.tipo}-${d.identificacao}`} className={tseTabela.tr}>
              <td className={tseTabela.td}>{ROTULO_DOCUMENTO_PAGAMENTO[d.tipo]}</td>
              <td className={cn(tseTabela.td, 'font-semibold tabular-nums')}>{d.identificacao}</td>
              <td className={tseTabela.td}>{formatarData(d.data)}</td>
              <td className={cn(tseTabela.td, 'text-right tabular-nums')}>{formatarBrl(d.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MolduraEtapa({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: ReactNode }) {
  return (
    <section className={cn(tseCardClass, 'min-w-0')}>
      <h3 className="text-[15px] font-bold">{titulo}</h3>
      <p className="mt-0.5 text-[12.5px] text-[var(--tse-muted)]">{subtitulo}</p>
      {children}
    </section>
  )
}

/** Conteúdo da etapa selecionada na trilha (pagamento, plano, relatório, contrato, obra). */
export function EtapaDetalhe({
  etapa,
  ficha,
  idPlano,
  painel,
  pedirRevisao,
}: {
  etapa: SinalId
  ficha: FichaEmenda | null
  idPlano: number
  painel: PainelAcompanhamento
  pedirRevisao: (p: PedidoRevisao) => void
}) {
  if (!ficha) {
    return (
      <MolduraEtapa titulo="Detalhamento da etapa" subtitulo="Sem ficha sincronizada">
        <p className="mt-3 text-[13px] text-[var(--tse-muted)]">Atualize a emenda para carregar os dados do Transferegov.</p>
      </MolduraEtapa>
    )
  }

  const sinal: Sinal | undefined = ficha.sinais.find((s) => s.id === etapa)
  const fonte = FONTE_DO_SINAL[etapa]
  const candidatos = fonte
    ? painel.candidatos.filter((c) => Number(c.id_plano_acao) === idPlano && c.fonte === fonte)
    : []
  const sinalEfetivo = fonte
    ? sinalDeCandidatos(fonte, painel.consultasCandidatos[chaveConsultaCandidatos(idPlano, fonte)], candidatos)
    : sinal

  if (!sinalEfetivo) {
    return (
      <MolduraEtapa titulo="Detalhamento da etapa" subtitulo="Etapa não disponível">
        <p className="mt-3 text-[13px] text-[var(--tse-muted)]">Esta etapa ainda não consta na ficha.</p>
      </MolduraEtapa>
    )
  }

  if (etapa === 'pagamento') {
    const docs = ficha.documentosPagamento ?? []
    return (
      <MolduraEtapa titulo="Empenho e pagamento" subtitulo="Dados de pagamento da emenda no Transferegov">
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
          <div>
            <span className="text-[var(--tse-muted)]">Valor pago: </span>
            <span className="font-bold tabular-nums">{formatarBrl(ficha.valorPago)}</span>
          </div>
          <div className="text-[var(--tse-muted)]">{sinalEfetivo.resumo}</div>
        </div>
        {docs.length > 0 ? (
          <TabelaPagamento docs={docs} />
        ) : sinalEfetivo.detalhes.length > 0 ? (
          <ul className="mt-3 space-y-1 text-[12.5px] text-[var(--tse-muted)]">
            {sinalEfetivo.detalhes.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[13px] text-[var(--tse-muted)]" style={{ color: COR_SINAL[sinalEfetivo.estado] }}>
            {ROTULO_SINAL[sinalEfetivo.estado]} · {sinalEfetivo.resumo}
          </p>
        )}
      </MolduraEtapa>
    )
  }

  if (fonte) {
    const visiveis = candidatos.filter((c) => c.decisao !== 'pendente' || (c.ativo && c.nivel !== 'fraca'))
    return (
      <MolduraEtapa titulo={sinalEfetivo.rotulo} subtitulo={`${sinalEfetivo.fonte} · ${ROTULO_SINAL[sinalEfetivo.estado]}`}>
        <p className="mt-2 text-[13px]">{sinalEfetivo.resumo}</p>
        {visiveis.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {visiveis.map((c) => (
              <CandidatoCard
                key={c.id}
                c={c}
                historico={painel.revisoes.filter((r) => r.alvo_id === c.id)}
                nomes={painel.nomesUsuarios}
                pedirRevisao={pedirRevisao}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[12.5px] text-[var(--tse-muted)]">Nenhum candidato visível nesta etapa.</p>
        )}
      </MolduraEtapa>
    )
  }

  return (
    <MolduraEtapa titulo={sinalEfetivo.rotulo} subtitulo={`${sinalEfetivo.fonte} · ${ROTULO_SINAL[sinalEfetivo.estado]}`}>
      <p className="mt-2 text-[13px]">{sinalEfetivo.resumo}</p>
      {sinalEfetivo.detalhes.length > 0 ? (
        <ul className="mt-3 space-y-1 text-[12.5px] text-[var(--tse-muted)]">
          {sinalEfetivo.detalhes.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : null}
    </MolduraEtapa>
  )
}
