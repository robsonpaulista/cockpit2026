'use client'

import type { ReactNode } from 'react'
import { Settings2, UserRound } from 'lucide-react'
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
import type { PoliticalActorWithTerms } from '@/lib/youtube-radar-types'
import '@/app/resultado-resumo-exec.css'

export type MonitoramentoTab = 'geral' | 'youtube' | 'trends' | 'google-alerts' | 'google-news' | 'meta-ads' | 'instagram'

const TABS: readonly TseAba<MonitoramentoTab>[] = [
  { id: 'geral', label: 'Panorama' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'google-alerts', label: 'Alertas' },
  { id: 'google-news', label: 'Notícias' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'meta-ads', label: 'Anúncios' },
  { id: 'trends', label: 'Buscas' },
]

interface MonitoramentoShellProps {
  activeTab: MonitoramentoTab
  onTabChange: (tab: MonitoramentoTab) => void
  ativos: PoliticalActorWithTerms[]
  candidato: string | null
  onCandidatoChange: (slug: string | null) => void
  /** Linha secundária do bloco de informações (ex.: janela e atualização do Panorama). */
  info?: ReactNode
  /** Ações extras da barra (Recarregar / Coletar no Panorama). */
  actions?: ReactNode
  onAbrirCandidatos: () => void
  children: ReactNode
}

export function MonitoramentoShell({
  activeTab,
  onTabChange,
  ativos,
  candidato,
  onCandidatoChange,
  info,
  actions,
  onAbrirCandidatos,
  children,
}: MonitoramentoShellProps) {
  const visibleTabs = useAllowedHubTabs('noticias', TABS, activeTab, onTabChange)

  return (
    <TsePage>
      <div data-tse-escopo="" data-resumo-exec="" className="mb-4">
        <section className="rx-banner" aria-label="Radar Eleitoral">
          <div className="rx-banner__bg" aria-hidden />
          <div className="rx-banner__geo" aria-hidden>
            <div className="rx-banner__geo-a" />
            <div className="rx-banner__geo-b" />
          </div>
          <div className="rx-banner__inner rx-banner__inner--guia">
            <div className="min-w-0 shrink-0">
              <p className="rx-banner__context">Monitoramento de mídia</p>
              <h2 className="rx-banner__title">Radar Eleitoral</h2>
            </div>
            <span className="rx-banner__rule" aria-hidden />
            <p className="rx-banner__desc hidden sm:block">
              Inteligência consolidada de notícias, Instagram, YouTube, buscas e anúncios dos candidatos
              monitorados.
            </p>
          </div>
        </section>
      </div>

      <TseFilterBar>
        <TseSelectGrande
          icone={UserRound}
          rotulo="Candidato"
          value={candidato ?? ''}
          onChange={(e) => onCandidatoChange(e.target.value || null)}
        >
          <option value="">Todos os candidatos</option>
          {ativos.map((a) => (
            <option key={a.id} value={a.slug}>
              {a.name}
            </option>
          ))}
        </TseSelectGrande>
        <div className="text-[13px] leading-tight">
          <p className="font-bold">
            {ativos.length.toLocaleString('pt-BR')}{' '}
            {ativos.length === 1 ? 'candidato monitorado' : 'candidatos monitorados'}
          </p>
          <p className="text-[var(--tse-muted)]">
            {info ?? 'YouTube, notícias, Instagram, anúncios e buscas'}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={onAbrirCandidatos} className={tseBotaoCinzaClass}>
            <Settings2 className={tseBotaoIconeClass} />
            Candidatos
          </button>
          {actions}
        </div>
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
