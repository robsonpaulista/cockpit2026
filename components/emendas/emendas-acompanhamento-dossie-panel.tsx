'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { fetchEmendas, type Emenda } from '@/lib/services/emendas-client'
import {
  PainelIndisponivelError,
  fetchPainelAcompanhamento,
  revisarRegistro,
  sincronizarAcompanhamento,
} from '@/lib/services/emendas-acompanhamento-client'
import type { DestinacaoRow, PainelAcompanhamento } from '@/lib/transferegov-especiais/persistencia'
import type { Ligacao } from '@/lib/transferegov-especiais/types'
import { TseCarregando, TseErro, TsePage, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import { DossieEmenda } from '@/components/emendas/acompanhamento/dossie-emenda'
import { RevisaoModal, type PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import type { EstadoLinha } from '@/components/emendas/acompanhamento/rotulos'
import '@/app/resultado-resumo-exec.css'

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

export function EmendasAcompanhamentoDossiePanel({ emendaId }: { emendaId: string }) {
  const [emenda, setEmenda] = useState<Emenda | null>(null)
  const [painel, setPainel] = useState<PainelAcompanhamento | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tabelasAusentes, setTabelasAusentes] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)
  const [sincronizando, setSincronizando] = useState<boolean>(false)
  const [pedido, setPedido] = useState<PedidoRevisao | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    setLoading(true)
    setErro(null)
    try {
      const [lista, p] = await Promise.all([fetchEmendas(), fetchPainelAcompanhamento()])
      setEmenda(lista.find((e) => e.id === emendaId) ?? null)
      setPainel(p)
      setTabelasAusentes(false)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar o dossiê.')
      setTabelasAusentes(e instanceof PainelIndisponivelError && e.tabelasAusentes)
    } finally {
      setLoading(false)
    }
  }, [emendaId])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  const destinacoes = useMemo(
    () => (painel?.destinacoes ?? []).filter((d) => d.emenda_id === emendaId),
    [painel, emendaId],
  )
  const ligacao = painel?.ligacoes[emendaId]?.ultimo_completo ?? null
  const estado = estadoDaLinha(destinacoes, ligacao)

  const sincronizar = useCallback(
    async (idPlano: number) => {
      setSincronizando(true)
      setAviso(null)
      try {
        const r = await sincronizarAcompanhamento(idPlano)
        if (r.status === 'falha') setAviso(`Sincronização falhou: ${r.erros.slice(0, 2).join('; ') || 'sem detalhe'}.`)
        else if (r.status === 'em_andamento') setAviso(r.mensagem ?? 'Já existe uma sincronização em andamento.')
        await recarregar()
      } catch (e) {
        setAviso(e instanceof Error ? e.message : 'Erro ao sincronizar.')
      } finally {
        setSincronizando(false)
      }
    },
    [recarregar],
  )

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
      await recarregar()
    },
    [pedido, recarregar],
  )

  return (
    <TsePage>
      {loading ? <TseCarregando texto="Carregando dossiê…" /> : null}
      {!loading && erro ? (
        <TseErro>
          {tabelasAusentes
            ? 'As tabelas do acompanhamento ainda não foram criadas no banco. Aplique database/create-emendas-acompanhamento.sql no Supabase.'
            : erro}
        </TseErro>
      ) : null}
      {!loading && !erro && !emenda ? (
        <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-6 text-center">
          <p className="text-[14px] font-semibold">Emenda não encontrada</p>
          <Link href="/dashboard/emendas/acompanhamento" className={tseLinkAcaoClass}>
            Voltar ao acompanhamento
          </Link>
        </div>
      ) : null}
      {aviso ? <p className="mb-3 rounded-lg border border-[#F0DFA0] bg-[#FFF8D6] px-3 py-2 text-[12.5px]">{aviso}</p> : null}
      {!loading && emenda && painel ? (
        <DossieEmenda
          emenda={emenda}
          estado={estado}
          destinacoes={destinacoes}
          ligacao={ligacao}
          painel={painel}
          sincronizando={sincronizando}
          onSincronizar={(id) => void sincronizar(id)}
          pedirRevisao={setPedido}
        />
      ) : null}
      {pedido ? <RevisaoModal pedido={pedido} onCancelar={() => setPedido(null)} onEnviar={enviarRevisao} /> : null}
    </TsePage>
  )
}
