'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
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
  TseThOrdenavel,
  TseVazio,
  tseBotaoPrimarioClass,
  tseBotaoIconeClass,
  tseLinkAcaoClass,
  tseTabela,
} from '@/components/tse/tse-ui'
import {
  KpisRastreabilidade,
  type KpiFiltroChave,
} from '@/components/emendas/acompanhamento/kpis-rastreabilidade'
import { montarLinhaBase, type LinhaAcompanhamento } from '@/components/emendas/acompanhamento/linha-acompanhamento'
import { PainelLateral } from '@/components/emendas/acompanhamento/painel-lateral'
import { RevisaoModal, type PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import { formatarDataHora, piorSeveridade, type EstadoLinha } from '@/components/emendas/acompanhamento/rotulos'
import {
  checkEtapaTrilha,
  COLUNAS_TRILHA,
  nosTrilhaDaLinha,
  rotuloTipoCadastro,
} from '@/components/emendas/acompanhamento/status-didatico'
import { CirculoAlerta, CirculoEstadoTrilha } from '@/components/emendas/acompanhamento/trilha-sinais'
import '@/app/resultado-resumo-exec.css'

const POR_PAGINA = 10

type Aviso = { tipo: 'ok' | 'atencao' | 'erro'; texto: string }

type SortCol =
  | 'municipio'
  | 'tipo'
  | 'ano'
  | 'valor'
  | 'pagamento'
  | 'plano_trabalho'
  | 'relatorio_gestao'
  | 'contrato'
  | 'obra_fisica'
  | 'alertas'

const SORT_CHECK = new Set<SortCol>(['pagamento', 'plano_trabalho', 'relatorio_gestao', 'contrato', 'obra_fisica'])

function baseEtapaLinha(linha: LinhaAcompanhamento) {
  return {
    estadoPortal: linha.estadoPortal,
    escopo: linha.escopo,
    estado: linha.estado,
    ficha: linha.ficha,
    idPlano: linha.planoAtivo?.id_plano_acao,
    motivoLigacao: linha.ligacao?.motivo,
  }
}

function valorOrdenacao(linha: LinhaAcompanhamento, col: SortCol): string | number {
  if (col === 'municipio') return (linha.emenda.municipio_beneficiario ?? '').toLocaleLowerCase('pt-BR')
  if (col === 'tipo') return rotuloTipoCadastro(linha.emenda)
  if (col === 'ano') return linha.emenda.exercicio ?? 0
  if (col === 'valor') return Number(linha.emenda.valor_pago) || 0
  if (col === 'alertas') {
    const sev = piorSeveridade(linha.alertas)
    const peso = sev === 'critico' ? 300 : sev === 'atencao' ? 200 : sev === 'info' ? 100 : 0
    return peso + linha.alertas.length
  }
  if (SORT_CHECK.has(col)) {
    return checkEtapaTrilha(col as 'pagamento' | 'plano_trabalho' | 'relatorio_gestao' | 'contrato' | 'obra_fisica', baseEtapaLinha(linha))
      .ok
      ? 1
      : 0
  }
  return 0
}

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
  if (totais.emendas_avaliadas_te) partes.push(`${totais.emendas_avaliadas_te} TE avaliadas`)
  if (totais.emendas_fora_te_puladas) partes.push(`${totais.emendas_fora_te_puladas} fora do Especial`)
  if (totais.portal_zip_linhas) partes.push(`${totais.portal_zip_linhas} linhas do Portal`)
  if (totais.portal_encontradas) partes.push(`${totais.portal_encontradas} achou no Portal`)
  if (totais.portal_sem_vinculo) partes.push(`${totais.portal_sem_vinculo} sem casamento no Portal`)
  if (totais.portal_emendas_gravadas) partes.push(`${totais.portal_emendas_gravadas} gravadas`)
  if (totais.portal_migration_pendente) partes.push('migration Portal pendente')
  if (totais.portal_zip_ausente) partes.push('dados do Portal ausentes — rode sync-emendas-portal-linhas')
  if (totais.planos_processados) partes.push(`${totais.planos_processados} plano(s) atualizados`)
  if (totais.candidatos_gravados) partes.push(`${totais.candidatos_gravados} candidato(s)`)
  if (totais.adiados_por_tempo || totais.portal_adiado_por_tempo) {
    partes.push(`${(totais.adiados_por_tempo ?? 0) + (totais.portal_adiado_por_tempo ?? 0)} adiado(s)`)
  }
  if (totais.pulados_por_trava) partes.push(`${totais.pulados_por_trava} já em execução`)
  if (partes.length === 0) return 'nada novo (dados ainda dentro do prazo de validade)'
  if (totais.planos_em_dia) partes.push(`${totais.planos_em_dia} já em dia`)
  return partes.join(' · ')
}

const FONTES = ['Cockpit Emendas', 'Transferegov Especial', 'Portal CGU', 'PNCP', 'Obrasgov'] as const

export function EmendasAcompanhamentoPanel() {
  const [emendas, setEmendas] = useState<Emenda[]>([])
  const [painel, setPainel] = useState<PainelAcompanhamento | null>(null)
  const [erroEmendas, setErroEmendas] = useState<string | null>(null)
  const [erroPainel, setErroPainel] = useState<{ texto: string; tabelasAusentes: boolean } | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [selecionadaId, setSelecionadaId] = useState<string | null>(null)
  const [busca, setBusca] = useState<string>('')
  const [filtroExercicio, setFiltroExercicio] = useState<string>('')
  const [filtroMunicipio, setFiltroMunicipio] = useState<string>('')
  const [filtroKpi, setFiltroKpi] = useState<KpiFiltroChave | null>(null)
  const [sortCol, setSortCol] = useState<SortCol>('municipio')
  const [sortAsc, setSortAsc] = useState<boolean>(true)
  const [pagina, setPagina] = useState<number>(1)
  const [sincronizandoLote, setSincronizandoLote] = useState<boolean>(false)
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

  const sincronizar = useCallback(async () => {
    setSincronizandoLote(true)
    setAviso(null)
    try {
      const r = await sincronizarAcompanhamento()
      if (r.status === 'em_andamento') setAviso({ tipo: 'atencao', texto: r.mensagem ?? 'Já existe uma sincronização em andamento.' })
      else if (r.status === 'falha')
        setAviso({
          tipo: 'erro',
          texto: `Sincronização falhou: ${r.erros.slice(0, 2).join('; ') || 'sem detalhe'}. Os últimos dados completos foram mantidos.`,
        })
      else
        setAviso({
          tipo: r.status === 'completo' ? 'ok' : 'atencao',
          texto: `${r.status === 'completo' ? 'Sincronização concluída' : 'Sincronização parcial'}: ${resumoSincronizacao(r.totais)}.`,
        })
      await recarregarPainel()
    } catch (e) {
      setAviso({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Erro ao sincronizar.' })
    } finally {
      setSincronizandoLote(false)
    }
  }, [recarregarPainel])

  const enviarRevisao = useCallback(
    async (justificativa: string, evidencia: string) => {
      if (!pedido) return
      await revisarRegistro({
        alvo: pedido.alvo,
        id: pedido.id,
        acao: pedido.acao,
        justificativa,
        evidencia: evidencia || undefined,
      })
      setPedido(null)
      await recarregarPainel()
    },
    [pedido, recarregarPainel],
  )

  const pagas = useMemo(() => emendas.filter((e) => (e.valor_pago ?? 0) > 0), [emendas])

  const destinacoesPorEmenda = useMemo(() => {
    const m = new Map<string, DestinacaoRow[]>()
    for (const d of painel?.destinacoes ?? []) {
      const lista = m.get(d.emenda_id) ?? []
      lista.push(d)
      m.set(d.emenda_id, lista)
    }
    return m
  }, [painel])

  const linhasBase = useMemo((): LinhaAcompanhamento[] => {
    const fichas = painel?.fichas ?? {}
    return pagas.map((e) => {
      const destinacoes = destinacoesPorEmenda.get(e.id) ?? []
      const ligacao = painel?.ligacoes[e.id]?.ultimo_completo ?? null
      const portal = painel?.portal?.[e.id]?.ultimo_completo ?? null
      return montarLinhaBase(e, destinacoes, ligacao, estadoDaLinha(destinacoes, ligacao), fichas, portal)
    })
  }, [pagas, destinacoesPorEmenda, painel])

  const exercicios = useMemo(
    () => Array.from(new Set(linhasBase.map((l) => l.emenda.exercicio).filter((a): a is number => a != null))).sort((a, b) => b - a),
    [linhasBase],
  )

  const municipios = useMemo(
    () =>
      Array.from(new Set(linhasBase.map((l) => l.emenda.municipio_beneficiario).filter((m): m is string => Boolean(m)))).sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      ),
    [linhasBase],
  )

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const filtradas = linhasBase
      .filter((l) => !filtroExercicio || String(l.emenda.exercicio ?? '') === filtroExercicio)
      .filter((l) => !filtroMunicipio || l.emenda.municipio_beneficiario === filtroMunicipio)
      .filter((l) => {
        if (!filtroKpi) return true
        if (filtroKpi === 'provaveis') return l.situacao === 'provavel' || l.situacao === 'ambigua'
        if (filtroKpi === 'criticas') return piorSeveridade(l.alertas) === 'critico'
        if (filtroKpi === 'contempladas') return l.escopo === 'contemplada'
        if (filtroKpi === 'foraEscopo') return l.escopo === 'fora_do_escopo'
        return true
      })
      .filter(
        (l) =>
          !termo ||
          `${l.emenda.emenda} ${l.emenda.municipio_beneficiario ?? ''} ${l.emenda.objeto ?? ''}`.toLowerCase().includes(termo),
      )

    const dir = sortAsc ? 1 : -1
    return [...filtradas].sort((a, b) => {
      const va = valorOrdenacao(a, sortCol)
      const vb = valorOrdenacao(b, sortCol)
      if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb, 'pt-BR') * dir
      if (va < vb) return -1 * dir
      if (va > vb) return 1 * dir
      return (a.emenda.municipio_beneficiario ?? '').localeCompare(b.emenda.municipio_beneficiario ?? '', 'pt-BR')
    })
  }, [linhasBase, busca, filtroExercicio, filtroMunicipio, filtroKpi, sortCol, sortAsc])

  const ordenar = (col: SortCol) => {
    if (col === sortCol) setSortAsc((v) => !v)
    else {
      setSortCol(col)
      // Checks: começa com ✓ primeiro (maior → menor)
      setSortAsc(!SORT_CHECK.has(col))
    }
  }

  useEffect(() => {
    setPagina(1)
  }, [busca, filtroExercicio, filtroMunicipio, filtroKpi, sortCol, sortAsc])

  useEffect(() => {
    if (selecionadaId && !linhas.some((l) => l.emenda.id === selecionadaId)) {
      setSelecionadaId(null)
    }
  }, [linhas, selecionadaId])

  const totalPaginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const fatia = linhas.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA)

  const kpis = useMemo(() => {
    let contempladas = 0
    let foraEscopo = 0
    let provaveis = 0
    let criticas = 0
    for (const l of linhasBase) {
      if (l.escopo === 'contemplada') contempladas++
      if (l.escopo === 'fora_do_escopo') foraEscopo++
      if (l.situacao === 'provavel' || l.situacao === 'ambigua') provaveis++
      if (piorSeveridade(l.alertas) === 'critico') criticas++
    }
    return { monitoradas: linhasBase.length, contempladas, foraEscopo, provaveis, criticas }
  }, [linhasBase])

  const selecionada = linhas.find((l) => l.emenda.id === selecionadaId) ?? null
  const ultimaSync = painel?.sincronizacoes[0]
  const inicio = linhas.length === 0 ? 0 : (paginaAtual - 1) * POR_PAGINA + 1
  const fim = Math.min(paginaAtual * POR_PAGINA, linhas.length)

  return (
    <TsePage>
      <div data-tse-escopo="" data-resumo-exec="" className="mb-4">
        <section className="rx-banner" aria-label="Central de rastreabilidade">
          <div className="rx-banner__bg" aria-hidden />
          <div className="rx-banner__geo" aria-hidden>
            <div className="rx-banner__geo-a" />
            <div className="rx-banner__geo-b" />
          </div>
          <div className="rx-banner__inner rx-banner__inner--guia">
            <div className="min-w-0 shrink-0">
              <p className="rx-banner__context">Emendas · Acompanhamento</p>
              <h2 className="rx-banner__title">Central de rastreabilidade</h2>
            </div>
            <span className="rx-banner__rule" aria-hidden />
            <p className="rx-banner__desc hidden sm:block">Monitoramento de emendas pagas e evidências de execução.</p>
            <div className="ml-auto hidden shrink-0 text-right lg:block">
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-white/70">Fontes consultadas</div>
              <div className="mt-1 flex flex-wrap justify-end gap-1.5">
                {FONTES.map((f) => (
                  <span key={f} className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <KpisRastreabilidade kpis={kpis} filtroAtivo={filtroKpi} onFiltro={setFiltroKpi} />

      <div className="mt-4">
        <TseFilterBar>
          <TseBusca value={busca} onChange={setBusca} placeholder="Buscar emenda, município ou objeto…" className="w-64" />
          <TsePillSelect rotulo="Município" value={filtroMunicipio} onChange={(e) => setFiltroMunicipio(e.target.value)} selectClassName="max-w-[160px] truncate">
            <option value="">Todos</option>
            {municipios.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </TsePillSelect>
          <TsePillSelect rotulo="Ano" value={filtroExercicio} onChange={(e) => setFiltroExercicio(e.target.value)}>
            <option value="">Todos</option>
            {exercicios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </TsePillSelect>
          {busca || filtroExercicio || filtroMunicipio || filtroKpi ? (
            <button
              type="button"
              onClick={() => {
                setBusca('')
                setFiltroExercicio('')
                setFiltroMunicipio('')
                setFiltroKpi(null)
              }}
              className={tseLinkAcaoClass}
            >
              Limpar
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void sincronizar()}
            disabled={sincronizandoLote || loading || Boolean(erroPainel?.tabelasAusentes)}
            className={cn(tseBotaoPrimarioClass, 'ml-auto')}
            title="Consulta as fontes externas para os planos com dados mais antigos"
          >
            <RefreshCw className={cn(tseBotaoIconeClass, 'text-white', sincronizandoLote && 'animate-spin')} aria-hidden />
            {sincronizandoLote ? 'Sincronizando…' : 'Sincronizar fontes'}
          </button>
        </TseFilterBar>
      </div>

      <p className="mt-2 text-[11.5px] text-[var(--tse-muted)]">
        {ultimaSync
          ? `Última sincronização (${ultimaSync.origem === 'cron' ? 'programada' : 'manual'}): ${formatarDataHora(ultimaSync.iniciado_em)} · ${
              ultimaSync.status === 'executando' ? 'em andamento' : ultimaSync.status
            }.`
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

      <div
        className={cn(
          'mt-4 grid gap-4',
          selecionada && 'xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]',
        )}
      >
        <div className="min-w-0">
          {loading ? (
            <TseCarregando texto="Carregando emendas e dados salvos…" />
          ) : linhas.length === 0 ? (
            <TseVazio>Nenhuma emenda paga encontrada com os filtros atuais.</TseVazio>
          ) : (
            <div className={tseTabela.container}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2F2EE] px-3 py-2.5">
                <div className="min-w-0">
                  <h2 className="text-[14px] font-bold">Emendas pagas ({linhas.length})</h2>
                  <p className="mt-0.5 text-[11px] text-[var(--tse-muted)]">
                    Clique na linha para abrir o detalhe · Ordene pelos cabeçalhos da trilha
                  </p>
                </div>
                <Link href="/dashboard/emendas" className={tseLinkAcaoClass}>
                  Cadastro de emendas
                </Link>
              </div>
              <table className={tseTabela.table} data-tse-tabela="">
                <thead className={tseTabela.thead}>
                  <tr>
                    <TseThOrdenavel col="municipio" sortCol={sortCol} sortAsc={sortAsc} onSort={ordenar} className="py-1.5">
                      Município
                    </TseThOrdenavel>
                    <TseThOrdenavel col="tipo" sortCol={sortCol} sortAsc={sortAsc} onSort={ordenar} className="py-1.5">
                      Tipo
                    </TseThOrdenavel>
                    <TseThOrdenavel col="ano" sortCol={sortCol} sortAsc={sortAsc} onSort={ordenar} className="py-1.5">
                      Ano
                    </TseThOrdenavel>
                    <TseThOrdenavel col="valor" sortCol={sortCol} sortAsc={sortAsc} onSort={ordenar} alinhar="right" className="py-1.5">
                      Valor
                    </TseThOrdenavel>
                    {COLUNAS_TRILHA.map((col) => (
                      <TseThOrdenavel
                        key={col.id}
                        col={col.id}
                        sortCol={sortCol}
                        sortAsc={sortAsc}
                        onSort={ordenar}
                        className="whitespace-nowrap py-1.5 text-center"
                      >
                        {col.rotulo}
                      </TseThOrdenavel>
                    ))}
                    <TseThOrdenavel col="alertas" sortCol={sortCol} sortAsc={sortAsc} onSort={ordenar} className="py-1.5">
                      Alertas
                    </TseThOrdenavel>
                  </tr>
                </thead>
                <tbody>
                  {fatia.map((linha) => {
                    const { emenda, alertas } = linha
                    const sev = piorSeveridade(alertas)
                    const ativa = selecionadaId === emenda.id
                    const tipo = rotuloTipoCadastro(emenda)
                    const nos = nosTrilhaDaLinha(baseEtapaLinha(linha))
                    return (
                      <tr
                        key={emenda.id}
                        className={cn(
                          tseTabela.trClicavel,
                          ativa && 'bg-[var(--tse-yellow-soft)] shadow-[inset_3px_0_0_var(--tse-yellow)] hover:bg-[var(--tse-yellow-soft)]',
                        )}
                        onClick={() => setSelecionadaId((id) => (id === emenda.id ? null : emenda.id))}
                        aria-selected={ativa}
                      >
                        <td className={cn(tseTabela.td, 'px-2 py-1 font-semibold')}>{emenda.municipio_beneficiario ?? '—'}</td>
                        <td className={cn(tseTabela.td, 'whitespace-nowrap px-2 py-1')} title={emenda.emenda || undefined}>
                          {tipo}
                        </td>
                        <td className={cn(tseTabela.td, 'px-2 py-1')}>{emenda.exercicio ?? '—'}</td>
                        <td className={cn(tseTabela.td, 'px-2 py-1 text-right tabular-nums')}>{formatarBrl(emenda.valor_pago)}</td>
                        {nos.map((no) => (
                          <td key={no.id} className={cn(tseTabela.td, 'px-1 py-1 text-center')}>
                            <CirculoEstadoTrilha no={no} />
                          </td>
                        ))}
                        <td className={cn(tseTabela.td, 'px-1 py-1 text-center')}>
                          <Link
                            href={`/dashboard/emendas/acompanhamento/${emenda.id}`}
                            className="inline-flex rounded-full outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--tse-yellow)] focus-visible:ring-offset-2"
                            title={sev ? 'Abrir dossiê · alertas' : 'Abrir dossiê'}
                            aria-label="Abrir dossiê"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <CirculoAlerta qtd={alertas.length} severidade={sev} />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F2EE] px-3 py-2.5 text-[12px] text-[var(--tse-muted)]">
                <span>
                  Mostrando {inicio} a {fim} de {linhas.length} emendas
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={paginaAtual <= 1}
                    onClick={() => setPagina((p) => Math.max(1, p - 1))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E5DF] disabled:opacity-40"
                    aria-label="Página anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="px-2 font-semibold tabular-nums text-[var(--tse-text)]">
                    {paginaAtual} / {totalPaginas}
                  </span>
                  <button
                    type="button"
                    disabled={paginaAtual >= totalPaginas}
                    onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E5DF] disabled:opacity-40"
                    aria-label="Próxima página"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {selecionada ? (
          <div className="min-w-0 xl:sticky xl:top-3 xl:self-start">
            <PainelLateral
              selecionada={selecionada}
              onRevisar={setPedido}
              onFechar={() => setSelecionadaId(null)}
            />
          </div>
        ) : null}
      </div>

      {pedido ? <RevisaoModal pedido={pedido} onCancelar={() => setPedido(null)} onEnviar={enviarRevisao} /> : null}
    </TsePage>
  )
}
