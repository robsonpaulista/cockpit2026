'use client'

import { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { PanelLoader } from '@/components/resumo-eleicoes/panel-loader'
import '@/components/ficha-atendimento/ficha-pdf.css'
import {
  isResumoEleicoesHubTab,
  RESUMO_ELEICOES_TAB_ATENDIMENTO,
  resumoEleicoesHref,
} from '@/lib/resumo-eleicoes-hub-route'

const ResumoEleicoesAtendimentoPanel = dynamic(
  () =>
    import('@/components/resumo-eleicoes/resumo-eleicoes-atendimento-panel').then(
      (mod) => mod.ResumoEleicoesAtendimentoPanel,
    ),
  { loading: () => <PanelLoader label="Carregando atendimento…" /> },
)

const AtendimentoFluxoShell = dynamic(
  () =>
    import('@/components/atendimento-fluxo/atendimento-fluxo-shell').then(
      (mod) => mod.AtendimentoFluxoShell,
    ),
  { loading: () => <PanelLoader label="Carregando atendimento…" /> },
)

export default function AtendimentoPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabLegada = searchParams.get('tab')
  const fluxoParam = searchParams.get('fluxo')
  const returnFromPesquisa = searchParams.get('returnFromPesquisa') === '1'
  // Menu abre o fluxo; deep links / retorno / finalização usam a tela clássica sem alterá-la.
  const usarTelaClassica =
    fluxoParam === 'legado' || returnFromPesquisa || fluxoParam === 'painel'
  const redirecionar = isResumoEleicoesHubTab(tabLegada) && tabLegada !== RESUMO_ELEICOES_TAB_ATENDIMENTO

  useEffect(() => {
    if (!isResumoEleicoesHubTab(tabLegada) || tabLegada === RESUMO_ELEICOES_TAB_ATENDIMENTO) return
    const extra = Object.fromEntries(searchParams.entries())
    delete extra.tab
    router.replace(resumoEleicoesHref(tabLegada, extra))
  }, [router, searchParams, tabLegada])

  if (redirecionar) return null

  if (usarTelaClassica) return <ResumoEleicoesAtendimentoPanel />

  return <AtendimentoFluxoShell />
}
