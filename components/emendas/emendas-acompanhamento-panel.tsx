'use client'

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fetchEmendas, type Emenda } from '@/lib/services/emendas-client'
import {
  PainelIndisponivelError,
  fetchPainelAcompanhamento,
  revisarRegistro,
  sincronizarAcompanhamento,
} from '@/lib/services/emendas-acompanhamento-client'
import { formatarBrl } from '@/lib/transferegov-especiais/ficha'
import type { DestinacaoRow, PainelAcompanhamento } from '@/lib/transferegov-especiais/persistencia'
import type { Ligacao } from '@/lib/transferegov-especiais/types'
import {
  TseBusca,
  TseCarregando,
  TseErro,
  TseFilterBar,
  TsePage,
  TsePillSelect,
  TseStatus,
  TseVazio,
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
  tseLinkAcaoClass,
  tseTabela,
} from '@/components/tse/tse-ui'
import { DetalheEmenda, planosAtivos } from '@/components/emendas/acompanhamento/detalhe-emenda'
import { RevisaoModal, type PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import {
  COR_ALERTA,
  COR_LINHA,
  ROTULO_ALERTA,
  ROTULO_LINHA,
  formatarDataHora,
  piorSeveridade,
  type EstadoLinha,
} from '@/components/emendas/acompanhamento/rotulos'

type Aviso = { tipo: 'ok' | 'atencao' | 'erro'; texto: string }

function estadoDaLinha(destinacoes: DestinacaoRow[], ligacao: Ligacao | null): EstadoLinha {
  if (destinacoes.some((d) => d.decisao === 'confirmada')) return 'confirmada'
  const pendentes = destinacoes.filter((d) => d.decisao === 'pendente')
  if (pendentes.length === 0 && destinacoes.length > 0) return 'rejeitada'
  if (pendentes.some((d) => d.estado_ligacao === 'ambigua')) return 'ambigua'
  if (pendentes.some((d) => d.estado_ligacao === 'provavel')) return 'provavel'
  if (pendentes.length > 0) return 'ligada'
  if (ligacao) return 'nao_encontrada'
  return 'nao_sincronizada'
}

function resumoSincronizacao(totais: Record<string, number>): string {
  const partes: string[] = []
  if (totais.planos_processados) partes.push(`${totais.planos_processados} plano(s) atualizados`)
  if (totais.candidatos_gravados) partes.push(`${totais.candidatos_gravados} candidato(s)`)
  if (totais.adiados_por_tempo) partes.push(`${totais.adiados_por_tempo} adiado(s) para a próxima execução`)
  if (totais.pulados_por_trava) partes.push(`${totais.pulados_por_trava} já em execução`)
  if (partes.length === 0) return 'nada novo (dados ainda dentro do prazo de validade)'
  if (totais.planos_em_dia) partes.push(`${totais.planos_em_dia} já em dia`)
  return partes.join(' · ')
}

export function EmendasAcompanhamentoPanel() {
  const [emendas, setEmendas] = useState<Emenda[]>([])
  const [painel, setPainel] = useState<PainelAcompanhamento | null>(null)
  const [erroEmendas, setErroEmendas] = useState<string | null>(null)
  const [erroPainel, setErroPainel] = useState<{ texto: string; tabelasAusentes: boolean } | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [aberta, setAberta] = useState<string | null>(null)
  const [busca, setBusca] = useState<string>('')
  const [filtroExercicio, setFiltroExercicio] = useState<string>('')
  const [sincronizandoLote, setSincronizandoLote] = useState<boolean>(false)
  const [sincronizandoPlano, setSincronizandoPlano] = useState<number | null>(null)
  const [pedido, setPedido] = useState<PedidoRevisao | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)

  const recarregarPainel = useCallback(async () => {
    try {
      setPainel(await fetchPainelAcompanhamento())
      setErroPainel(null)
    } catch (e) {
      setErroPainel({
        texto: e instanceof Error ? e.message : 'Erro ao carregar o acompanhamento.',
        tabelasAusentes: e instanceof PainelIndisponivelError && e.tabelasAusentes,
      })
    }
  }, [])

  const carregar = useCallback(async () => {
    setLoading(true)
    const [rEmendas] = await Promise.allSettled([fetchEmendas(), recarregarPainel()])
    if (rEmendas.status === 'fulfilled') {
      setEmendas(rEmendas.value)
      setErroEmendas(null)
    } else {
      setEmendas([])
      setErroEmendas(rEmendas.reason instanceof Error ? rEmendas.reason.message : 'Erro ao carregar emendas.')
    }
    setLoading(false)
  }, [recarregarPainel])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const sincronizar = useCallback(
    async (idPlano?: number) => {
      if (idPlano != null) setSincronizandoPlano(idPlano)
      else setSincronizandoLote(true)
      setAviso(null)
      try {
        const r = await sincronizarAcompanhamento(idPlano)
        if (r.status === 'em_andamento') setAviso({ tipo: 'atencao', texto: r.mensagem ?? 'Já existe uma sincronização em andamento.' })
        else if (r.status === 'falha') setAviso({ tipo: 'erro', texto: `Sincronização falhou: ${r.erros.slice(0, 2).join('; ') || 'sem detalhe'}. Os últimos dados completos foram mantidos.` })
        else
          setAviso({
            tipo: r.status === 'completo' ? 'ok' : 'atencao',
            texto: `${r.status === 'completo' ? 'Sincronização concluída' : 'Sincronização parcial'}: ${resumoSincronizacao(r.totais)}.`,
          })
        await recarregarPainel()
      } catch (e) {
        setAviso({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Erro ao sincronizar.' })
      } finally {
        setSincronizandoPlano(null)
        setSincronizandoLote(false)
      }
    },
    [recarregarPainel],
  )

  const enviarRevisao = useCallback(
    async (justificativa: string, evidencia: string) => {
      if (!pedido) return
      await revisarRegistro({ alvo: pedido.alvo, id: pedido.id, acao: pedido.acao, justificativa, evidencia: evidencia || undefined })
      setPedido(null)
      await recarregarPainel()
    },
    [pedido, recarregarPainel],
  )

  const pagas = useMemo(() => emendas.filter((e) => (e.valor_pago ?? 0) > 0), [emendas])

  const exercicios = useMemo(
    () => Array.from(new Set(pagas.map((e) => e.exercicio).filter((a): a is number => a != null))).sort((a, b) => b - a),
    [pagas],
  )

  const destinacoesPorEmenda = useMemo(() => {
    const m = new Map<string, DestinacaoRow[]>()
    for (const d of painel?.destinacoes ?? []) {
      const lista = m.get(d.emenda_id) ?? []
      lista.push(d)
      m.set(d.emenda_id, lista)
    }
    return m
  }, [painel])

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pagas
      .filter((e) => !filtroExercicio || String(e.exercicio ?? '') === filtroExercicio)
      .filter((e) => !termo || `${e.emenda} ${e.municipio_beneficiario ?? ''} ${e.objeto ?? ''}`.toLowerCase().includes(termo))
      .map((e) => {
        const destinacoes = destinacoesPorEmenda.get(e.id) ?? []
        const ligacao = painel?.ligacoes[e.id]?.ultimo_completo ?? null
        const ativos = planosAtivos(destinacoes)
        const alertas = ativos.flatMap((d) => painel?.fichas[String(d.id_plano_acao)]?.ficha.alertas ?? [])
        const temFicha = ativos.some((d) => painel?.fichas[String(d.id_plano_acao)])
        return { emenda: e, destinacoes, ligacao, estado: estadoDaLinha(destinacoes, ligacao), alertas, temFicha }
      })
  }, [pagas, busca, filtroExercicio, destinacoesPorEmenda, painel])

  const resumo = useMemo(() => {
    let ligadas = 0
    let revisar = 0
    let criticos = 0
    let atencao = 0
    for (const l of linhas) {
      if (l.estado === 'ligada' || l.estado === 'confirmada') ligadas++
      else if (l.estado === 'provavel' || l.estado === 'ambigua') revisar++
      const p = piorSeveridade(l.alertas)
      if (p === 'critico') criticos++
      else if (p === 'atencao') atencao++
    }
    return { ligadas, revisar, criticos, atencao }
  }, [linhas])

  const ultimaSync = painel?.sincronizacoes[0]

  return (
    <TsePage>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/dashboard/emendas" className={tseBotaoCinzaClass}>
          <ArrowLeft className={tseBotaoIconeClass} aria-hidden />
          Emendas
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-[18px] font-bold">Acompanhamento de emendas pagas</h1>
          <p className="text-[12.5px] text-[var(--tse-muted)]">
            Cruza as emendas do sistema com o Transferegov: pagamento, plano de trabalho e relatório de gestão. Contrato (PNCP) e
            obra (Obrasgov) aparecem como candidatos, que só valem como evidência depois de confirmados por alguém da equipe, com
            justificativa.
          </p>
        </div>
      </div>

      <TseFilterBar>
        <TsePillSelect rotulo="Exercício" value={filtroExercicio} onChange={(e) => setFiltroExercicio(e.target.value)}>
          <option value="">Todos</option>
          {exercicios.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </TsePillSelect>
        <TseBusca value={busca} onChange={setBusca} placeholder="Buscar emenda, município ou objeto…" className="w-64" />
        {busca || filtroExercicio ? (
          <button
            type="button"
            onClick={() => {
              setBusca('')
              setFiltroExercicio('')
            }}
            className={tseLinkAcaoClass}
          >
            Limpar
          </button>
        ) : null}
        <div className="ml-auto text-[12.5px] text-[var(--tse-muted)]">
          {linhas.length} emendas pagas · {resumo.ligadas} ligadas · {resumo.revisar} para revisar ·{' '}
          <span className="font-bold text-[#B3261E]">{resumo.criticos} críticas</span> ·{' '}
          <span className="font-bold">{resumo.atencao} em atenção</span>
        </div>
        <button
          type="button"
          onClick={() => void sincronizar()}
          disabled={sincronizandoLote || loading || Boolean(erroPainel?.tabelasAusentes)}
          className={tseBotaoCinzaClass}
          title="Consulta as fontes externas para os planos com dados mais antigos"
        >
          <RefreshCw className={cn(tseBotaoIconeClass, sincronizandoLote && 'animate-spin')} aria-hidden />
          {sincronizandoLote ? 'Sincronizando… (até 1 min)' : 'Sincronizar fontes'}
        </button>
      </TseFilterBar>

      <p className="mt-2 text-[11.5px] text-[var(--tse-muted)]">
        {ultimaSync
          ? `Última sincronização (${ultimaSync.origem === 'cron' ? 'programada' : 'manual'}): ${formatarDataHora(ultimaSync.iniciado_em)} · ${
              ultimaSync.status === 'executando' ? 'em andamento' : ultimaSync.status
            }. A página mostra só dados salvos; as fontes externas são consultadas na sincronização.`
          : 'Nenhuma sincronização registrada ainda. A página mostra só dados salvos.'}
      </p>

      {aviso ? (
        <div className="mt-3">
          {aviso.tipo === 'erro' ? (
            <TseErro>{aviso.texto}</TseErro>
          ) : aviso.tipo === 'atencao' ? (
            <p className="rounded-lg border border-[#F0DFA0] bg-[#FFF8D6] px-3 py-2 text-[12.5px] text-[#333333]">{aviso.texto}</p>
          ) : (
            <p className="rounded-lg border border-[#DDE5C8] bg-[#F5F8EC] px-3 py-2 text-[12.5px]">{aviso.texto}</p>
          )}
        </div>
      ) : null}
      {erroEmendas ? (
        <div className="mt-3">
          <TseErro>{erroEmendas}</TseErro>
        </div>
      ) : null}
      {erroPainel ? (
        <div className="mt-3">
          <TseErro>
            {erroPainel.tabelasAusentes
              ? 'As tabelas do acompanhamento ainda não foram criadas no banco. Aplique database/create-emendas-acompanhamento.sql no Supabase.'
              : `Acompanhamento indisponível (${erroPainel.texto}). As emendas aparecem sem ligação: isso é falta de dados, não ausência de pagamento.`}
          </TseErro>
        </div>
      ) : null}

      <div className="mt-4">
        {loading ? (
          <TseCarregando texto="Carregando emendas e dados salvos…" />
        ) : linhas.length === 0 ? (
          <TseVazio>Nenhuma emenda paga encontrada com os filtros atuais.</TseVazio>
        ) : (
          <div className={tseTabela.container}>
            <table className={tseTabela.table} data-tse-tabela="">
              <thead className={tseTabela.thead}>
                <tr>
                  <th className={tseTabela.th}>Exercício</th>
                  <th className={tseTabela.th}>Emenda</th>
                  <th className={tseTabela.th}>Município</th>
                  <th className={cn(tseTabela.th, 'text-right')}>Valor pago</th>
                  <th className={tseTabela.th}>Ligação</th>
                  <th className={tseTabela.th}>Alertas</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ emenda, destinacoes, ligacao, estado, alertas, temFicha }) => {
                  const sev = piorSeveridade(alertas)
                  const aberto = aberta === emenda.id
                  return (
                    <Fragment key={emenda.id}>
                      <tr className={tseTabela.trClicavel} onClick={() => setAberta(aberto ? null : emenda.id)} aria-expanded={aberto}>
                        <td className={tseTabela.td}>{emenda.exercicio ?? '—'}</td>
                        <td className={cn(tseTabela.td, 'font-semibold')}>{emenda.emenda}</td>
                        <td className={tseTabela.td}>{emenda.municipio_beneficiario ?? '—'}</td>
                        <td className={cn(tseTabela.td, 'text-right tabular-nums')}>{formatarBrl(emenda.valor_pago)}</td>
                        <td className={tseTabela.td}>
                          <TseStatus cor={COR_LINHA[estado]}>{ROTULO_LINHA[estado]}</TseStatus>
                        </td>
                        <td className={tseTabela.td}>
                          {sev ? (
                            <TseStatus cor={COR_ALERTA[sev]}>
                              {alertas.length} · {ROTULO_ALERTA[sev]}
                            </TseStatus>
                          ) : (
                            <span className="text-[12px] text-[var(--tse-muted)]">{temFicha ? 'Nenhum' : '—'}</span>
                          )}
                        </td>
                      </tr>
                      {aberto && painel ? (
                        <tr className="border-t border-[#F2F2EE] bg-[#FAFAF8]">
                          <td colSpan={6} className="p-0">
                            <DetalheEmenda
                              emenda={emenda}
                              estado={estado}
                              destinacoes={destinacoes}
                              ligacao={ligacao}
                              painel={painel}
                              sincronizandoPlano={sincronizandoPlano}
                              onSincronizar={(id) => void sincronizar(id)}
                              pedirRevisao={setPedido}
                            />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pedido ? <RevisaoModal pedido={pedido} onCancelar={() => setPedido(null)} onEnviar={enviarRevisao} /> : null}
    </TsePage>
  )
}
