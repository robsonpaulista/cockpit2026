'use client'

import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Emenda } from '@/lib/services/emendas-client'
import type { FonteCandidato } from '@/lib/transferegov-especiais/candidatos'
import { formatarBrl, formatarData } from '@/lib/transferegov-especiais/ficha'
import {
  chaveConsultaCandidatos,
  type CandidatoRow,
  type DestinacaoRow,
  type PainelAcompanhamento,
  type RevisaoRow,
} from '@/lib/transferegov-especiais/persistencia'
import { sinalDeCandidatos } from '@/lib/transferegov-especiais/sinais'
import type { Ligacao, Sinal } from '@/lib/transferegov-especiais/types'
import { TseCard, TseDado, TseDados, TseStatus, tseBotaoCinzaClass, tseBotaoIconeClass, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import type { PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import { PrazosCard } from '@/components/emendas/acompanhamento/prazos-card'
import {
  COR_ALERTA,
  COR_LINHA,
  COR_SINAL,
  ROTULO_ALERTA,
  ROTULO_FINANCEIRO,
  ROTULO_LINHA,
  ROTULO_ORIGEM,
  ROTULO_SINAL,
  ROTULO_TEMPORAL,
  formatarDataHora,
  type EstadoLinha,
} from '@/components/emendas/acompanhamento/rotulos'

const FONTE_DO_SINAL: Partial<Record<Sinal['id'], FonteCandidato>> = { contrato: 'pncp', obra_fisica: 'obrasgov' }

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
          {r.evidencia ? <> · Evidência: {/^https?:\/\//.test(r.evidencia) ? <a href={r.evidencia} target="_blank" rel="noopener noreferrer" className={tseLinkAcaoClass}>{r.evidencia}</a> : r.evidencia}</> : null}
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
        {k.acoes.candidato.length > 0 ? <li>Ação: {k.acoes.candidato.map((a) => (a === 'obra' ? 'obra' : 'aquisição')).join(' + ')}</li> : <li>Ação não identificada</li>}
        {k.localidadesEmComum.length > 0 ? <li className="font-semibold text-[var(--tse-text)]">Local: {k.localidadesEmComum.join(', ')}</li> : null}
        {k.palavrasEmComum.length > 0 ? <li>Palavras: {k.palavrasEmComum.join(', ')}</li> : null}
        <li>{ROTULO_ORIGEM[k.origem]}</li>
        <li>{ROTULO_TEMPORAL[k.temporal]}</li>
        <li>{ROTULO_FINANCEIRO[k.financeiro]}</li>
        {k.executorConfere ? <li>Mesmo CNPJ do executor</li> : null}
      </ul>
      {!c.ativo && c.decisao !== 'pendente' ? (
        <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">Não apareceu na última consulta completa; a decisão humana foi mantida.</p>
      ) : null}
      {c.dados?.consulta === 'parcial' ? (
        <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">Detectado numa consulta parcial.</p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {c.decisao === 'pendente' ? (
          <>
            <button type="button" onClick={() => pedirRevisao({ alvo: 'candidato', id: c.id, acao: 'confirmar', descricao })} className={tseBotaoCinzaClass}>
              Confirmar vínculo
            </button>
            <button type="button" onClick={() => pedirRevisao({ alvo: 'candidato', id: c.id, acao: 'rejeitar', descricao })} className={tseLinkAcaoClass}>
              Rejeitar
            </button>
          </>
        ) : (
          <>
            <span className="font-semibold">{c.decisao === 'confirmado' ? 'Vínculo confirmado (revisão humana)' : 'Rejeitado na revisão'}</span>
            <button type="button" onClick={() => pedirRevisao({ alvo: 'candidato', id: c.id, acao: 'desfazer', descricao })} className={tseLinkAcaoClass}>
              Desfazer
            </button>
          </>
        )}
      </div>
      <Historico revisoes={historico} nomes={nomes} />
    </li>
  )
}

function SinalLinha({ sinal, children }: { sinal: Sinal; children?: ReactNode }) {
  return (
    <li className="flex gap-3 border-t border-[#F2F2EE] py-2.5 first:border-t-0">
      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: COR_SINAL[sinal.estado] }} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[13px] font-bold">{sinal.rotulo}</span>
          <span className="text-[11px] text-[var(--tse-muted)]">{sinal.fonte}</span>
          <TseStatus cor={COR_SINAL[sinal.estado]}>{ROTULO_SINAL[sinal.estado]}</TseStatus>
        </div>
        <p className="mt-0.5 text-[12.5px]">{sinal.resumo}</p>
        {sinal.detalhes.length > 0 ? (
          <ul className="mt-1 space-y-0.5 text-[11.5px] text-[var(--tse-muted)]">
            {sinal.detalhes.map((d, i) => (
              <li key={`${sinal.id}-${i}`}>{d}</li>
            ))}
          </ul>
        ) : null}
        {children}
      </div>
    </li>
  )
}

function PlanoDetalhe({
  idPlano,
  painel,
  sincronizando,
  onSincronizar,
  pedirRevisao,
}: {
  idPlano: number
  painel: PainelAcompanhamento
  sincronizando: boolean
  onSincronizar: (idPlano: number) => void
  pedirRevisao: (p: PedidoRevisao) => void
}) {
  const persistida = painel.fichas[String(idPlano)]
  const consultaTg = painel.consultasTransferegov[String(idPlano)]
  const candidatosDoPlano = painel.candidatos.filter((c) => Number(c.id_plano_acao) === idPlano)
  const historicoDe = (id: string) => painel.revisoes.filter((r) => r.alvo_id === id)

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[13px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Escada de sinais · plano {idPlano}</h3>
          <button type="button" onClick={() => onSincronizar(idPlano)} disabled={sincronizando} className={cn(tseBotaoCinzaClass, 'ml-auto')}>
            <RefreshCw className={cn(tseBotaoIconeClass, sincronizando && 'animate-spin')} aria-hidden />
            {sincronizando ? 'Atualizando… (até 1 min)' : 'Atualizar esta emenda'}
          </button>
        </div>
        {persistida ? (
          <>
            <p className="mt-1 text-[11.5px] text-[var(--tse-muted)]">
              Transferegov: {persistida.origem === 'completo' ? 'consulta completa' : 'consulta parcial (algumas tabelas falharam)'} em{' '}
              {formatarDataHora(persistida.consultadoEm)}
              {consultaTg?.ultima_tentativa_status && consultaTg.ultima_tentativa_status !== 'completo'
                ? ` · última tentativa (${formatarDataHora(consultaTg.ultima_tentativa_em)}) ${consultaTg.ultima_tentativa_status === 'falha' ? 'falhou' : 'parcial'}`
                : ''}
            </p>
            <ul className="mt-2">
              {persistida.ficha.sinais.map((s) => {
                const fonte = FONTE_DO_SINAL[s.id]
                if (!fonte) return <SinalLinha key={s.id} sinal={s} />
                const candidatos = candidatosDoPlano.filter((c) => c.fonte === fonte)
                const sinal = sinalDeCandidatos(fonte, painel.consultasCandidatos[chaveConsultaCandidatos(idPlano, fonte)], candidatos)
                const visiveis = candidatos.filter((c) => c.decisao !== 'pendente' || (c.ativo && c.nivel !== 'fraca'))
                return (
                  <SinalLinha key={s.id} sinal={sinal}>
                    {visiveis.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {visiveis.map((c) => (
                          <CandidatoCard key={c.id} c={c} historico={historicoDe(c.id)} nomes={painel.nomesUsuarios} pedirRevisao={pedirRevisao} />
                        ))}
                      </ul>
                    ) : null}
                  </SinalLinha>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-[12.5px] text-[var(--tse-muted)]">
            {consultaTg?.ultima_tentativa_em
              ? `Sem dados: a consulta ao Transferegov de ${formatarDataHora(consultaTg.ultima_tentativa_em)} falhou (${consultaTg.ultima_falha ?? 'sem detalhe'}). Isso não significa ausência de pagamento.`
              : 'Plano ainda não sincronizado. Use “Atualizar esta emenda” ou aguarde a sincronização programada.'}
          </p>
        )}
      </div>
      <div className="space-y-4">
        <TseCard
          titulo="Alertas"
          subtitulo="Prazo declarado, prazo legal (IN TCU 93/2024) e relatórios de gestão. Ausência na fonte e “sem execução informada” não provam descumprimento nem obra parada."
        >
          {persistida ? (
            persistida.ficha.alertas.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {persistida.ficha.alertas.map((a) => (
                  <li key={a.id} className="flex gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: COR_ALERTA[a.severidade] }} aria-hidden />
                    <div>
                      <p className="text-[13px] font-bold">
                        {a.titulo} <span className="font-normal text-[var(--tse-muted)]">· {ROTULO_ALERTA[a.severidade]}</span>
                      </p>
                      <p className="text-[12.5px]">{a.texto}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[12.5px] text-[var(--tse-muted)]">Nenhum alerta com os dados do Transferegov.</p>
            )
          ) : (
            <p className="mt-3 text-[12.5px] text-[var(--tse-muted)]">Disponível após a sincronização com o Transferegov.</p>
          )}
        </TseCard>
        {persistida ? <PrazosCard prazos={persistida.ficha.prazos} /> : null}
      </div>
    </div>
  )
}

/** Planos que entram na escada: ligados automaticamente ou confirmados, nunca rejeitados ou ambíguos pendentes. */
export function planosAtivos(destinacoes: DestinacaoRow[]): DestinacaoRow[] {
  return destinacoes.filter(
    (d) => d.decisao === 'confirmada' || (d.decisao === 'pendente' && d.estado_ligacao !== 'ambigua'),
  )
}

export function DetalheEmenda({
  emenda,
  estado,
  destinacoes,
  ligacao,
  painel,
  sincronizandoPlano,
  onSincronizar,
  pedirRevisao,
}: {
  emenda: Emenda
  estado: EstadoLinha
  destinacoes: DestinacaoRow[]
  ligacao: Ligacao | null
  painel: PainelAcompanhamento
  sincronizandoPlano: number | null
  onSincronizar: (idPlano: number) => void
  pedirRevisao: (p: PedidoRevisao) => void
}) {
  const ativos = planosAtivos(destinacoes)
  return (
    <div className="space-y-4 p-4">
      <TseCard titulo="Ligação com o Transferegov">
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <TseStatus cor={COR_LINHA[estado]}>{ROTULO_LINHA[estado]}</TseStatus>
          <span className="text-[12px] text-[var(--tse-muted)]">{ligacao?.motivo ?? 'A ligação é calculada na sincronização.'}</span>
        </div>
        {destinacoes.length > 0 ? (
          <ul className="mt-3 space-y-2 text-[12px]">
            {destinacoes.map((d) => {
              const descricao = `Emenda ${emenda.emenda} → plano ${d.id_plano_acao} (${d.beneficiario ?? '—'})`
              return (
                <li key={d.id} className="rounded-lg border border-[#EAEAE5] bg-white p-2.5">
                  <TseDados className="flex flex-wrap gap-x-5 gap-y-1">
                    <TseDado rotulo="Plano" valor={d.id_plano_acao} />
                    <TseDado rotulo="Código" valor={d.codigo_emenda ?? '—'} />
                    <TseDado rotulo="Beneficiário" valor={d.beneficiario ?? '—'} />
                    <TseDado rotulo="Valor do plano" valor={formatarBrl(d.valor_plano)} />
                  </TseDados>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {d.decisao === 'pendente' ? (
                      <>
                        {d.estado_ligacao !== 'ligada' ? (
                          <button type="button" onClick={() => pedirRevisao({ alvo: 'destinacao', id: d.id, acao: 'confirmar', descricao })} className={tseBotaoCinzaClass}>
                            Confirmar ligação
                          </button>
                        ) : null}
                        <button type="button" onClick={() => pedirRevisao({ alvo: 'destinacao', id: d.id, acao: 'rejeitar', descricao })} className={tseLinkAcaoClass}>
                          Rejeitar ligação
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold">{d.decisao === 'confirmada' ? 'Ligação confirmada' : 'Ligação rejeitada'}</span>
                        <button type="button" onClick={() => pedirRevisao({ alvo: 'destinacao', id: d.id, acao: 'desfazer', descricao })} className={tseLinkAcaoClass}>
                          Desfazer
                        </button>
                      </>
                    )}
                  </div>
                  <Historico revisoes={painel.revisoes.filter((r) => r.alvo_id === d.id)} nomes={painel.nomesUsuarios} />
                </li>
              )
            })}
          </ul>
        ) : null}
      </TseCard>
      {ativos.map((d) => (
        <PlanoDetalhe
          key={d.id}
          idPlano={Number(d.id_plano_acao)}
          painel={painel}
          sincronizando={sincronizandoPlano === Number(d.id_plano_acao)}
          onSincronizar={onSincronizar}
          pedirRevisao={pedirRevisao}
        />
      ))}
      {ativos.length === 0 && destinacoes.some((d) => d.estado_ligacao === 'ambigua' && d.decisao === 'pendente') ? (
        <p className="text-[12.5px] text-[var(--tse-muted)]">Confirme qual plano corresponde a esta emenda para ver pagamento, plano de trabalho e candidatos.</p>
      ) : null}
    </div>
  )
}
