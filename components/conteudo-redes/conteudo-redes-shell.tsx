'use client'

import type { ReactNode } from 'react'
import { CalendarDays, RefreshCw } from 'lucide-react'
import {
  TseFilterBar,
  TsePage,
  TseSelectGrande,
  TseTabs,
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
  type TseAba,
} from '@/components/tse/tse-ui'
import { useAllowedHubTabs } from '@/hooks/use-allowed-hub-tabs'
import { FOLLOWERS_HISTORY_RANGE_OPTIONS } from '@/lib/instagram-followers-history-chart'
import { cn } from '@/lib/utils'
import '@/app/resultado-resumo-exec.css'

export type ConteudoRedesTab = 'audience' | 'locations'

const TABS: readonly TseAba<ConteudoRedesTab>[] = [
  { id: 'audience', label: 'Audiência' },
  { id: 'locations', label: 'Por Cidade' },
]

const BANNER_POR_TAB: Record<ConteudoRedesTab, { titulo: string; descricao: string }> = {
  audience: {
    titulo: 'Instagram Pessoal',
    descricao:
      'Desempenho de audiência, engajamento e classificação das publicações do perfil.',
  },
  locations: {
    titulo: 'Instagram por cidade',
    descricao: 'Distribuição de audiência e menções por município no período selecionado.',
  },
}

interface ConteudoRedesShellProps {
  activeTab: ConteudoRedesTab
  onTabChange: (tab: ConteudoRedesTab) => void
  dateRange: string
  onDateRangeChange: (range: string) => void
  username?: string
  seguidores?: number
  publicacoes: number
  loading: boolean
  onAtualizar: () => void
  children: ReactNode
}

export function ConteudoRedesShell({
  activeTab,
  onTabChange,
  dateRange,
  onDateRangeChange,
  username,
  seguidores,
  publicacoes,
  loading,
  onAtualizar,
  children,
}: ConteudoRedesShellProps) {
  const visibleTabs = useAllowedHubTabs('conteudo', TABS, activeTab, onTabChange)
  const banner = BANNER_POR_TAB[activeTab]

  return (
    <TsePage>
      <div data-tse-escopo="" data-resumo-exec="" className="mb-4">
        <section className="rx-banner" aria-label={banner.titulo}>
          <div className="rx-banner__bg" aria-hidden />
          <div className="rx-banner__geo" aria-hidden>
            <div className="rx-banner__geo-a" />
            <div className="rx-banner__geo-b" />
          </div>
          <div className="rx-banner__inner rx-banner__inner--guia">
            <div className="min-w-0 shrink-0">
              <p className="rx-banner__context">Redes · Instagram</p>
              <h2 className="rx-banner__title">{banner.titulo}</h2>
            </div>
            <span className="rx-banner__rule" aria-hidden />
            <p className="rx-banner__desc hidden sm:block">{banner.descricao}</p>
          </div>
        </section>
      </div>

      <TseFilterBar>
        {username ? (
          <div className="text-[13px] leading-tight">
            <p className="font-bold">@{username}</p>
            <p className="text-[var(--tse-muted)]">
              {(seguidores ?? 0).toLocaleString('pt-BR')} seguidores ·{' '}
              {publicacoes.toLocaleString('pt-BR')}{' '}
              {publicacoes === 1 ? 'publicação' : 'publicações'} no período
            </p>
          </div>
        ) : null}
        <TseSelectGrande
          icone={CalendarDays}
          rotulo="Período"
          value={dateRange}
          onChange={(e) => onDateRangeChange(e.target.value)}
        >
          {FOLLOWERS_HISTORY_RANGE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              Últimos {o.label}
            </option>
          ))}
        </TseSelectGrande>
        <button
          type="button"
          onClick={onAtualizar}
          disabled={loading}
          className={cn(tseBotaoCinzaClass, 'ml-auto')}
        >
          <RefreshCw className={cn(tseBotaoIconeClass, loading && 'animate-spin')} />
          Atualizar
        </button>
      </TseFilterBar>

      <div data-tse-escopo="" className="mt-5">
        <TseTabs
          className="resumo-exec-tabs"
          abas={visibleTabs}
          ativa={activeTab}
          onChange={onTabChange}
        />
      </div>

      <div className="mt-5">{children}</div>
    </TsePage>
  )
}
