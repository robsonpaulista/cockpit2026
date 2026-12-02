'use client'

import { useEffect } from 'react'
import { MapPin } from 'lucide-react'
import {
  TseFilterBar,
  TsePage,
  TseSelectGrande,
  TseTabs,
  tseLinkAcaoClass,
  type TseAba,
} from '@/components/tse/tse-ui'
import {
  MUNICIPIOS_PI_ORDENADOS,
  useTerritorioMunicipio,
} from '@/components/territorio-campo/territorio-municipio-context'
import {
  TERRITORIO_CAMPO_TAB_BASE,
  TERRITORIO_CAMPO_TAB_DEMANDAS,
  TERRITORIO_CAMPO_TAB_LIDERANCAS,
  TERRITORIO_CAMPO_TAB_VISITAS,
  type TerritorioCampoTab,
} from '@/lib/territorio-campo-route'
import { useAllowedHubTabs } from '@/hooks/use-allowed-hub-tabs'
import '@/app/dashboard/war-room/war-room-fonts.css'
import '@/app/dashboard/war-room/war-room-clean.css'
import '@/app/dashboard/shared/territorio-cx-chrome.css'
import '@/app/resultado-resumo-exec.css'

const TABS: readonly TseAba<TerritorioCampoTab>[] = [
  { id: TERRITORIO_CAMPO_TAB_BASE, label: 'Base' },
  { id: TERRITORIO_CAMPO_TAB_VISITAS, label: 'Visitas' },
  { id: TERRITORIO_CAMPO_TAB_LIDERANCAS, label: 'Lideranças' },
  { id: TERRITORIO_CAMPO_TAB_DEMANDAS, label: 'Demandas' },
]

const BANNER_POR_TAB: Record<TerritorioCampoTab, { titulo: string; descricao: string }> = {
  [TERRITORIO_CAMPO_TAB_BASE]: {
    titulo: 'Base de Lideranças',
    descricao:
      'Gestão da base de lideranças por município, cargo e cenário eleitoral, com comparação de desempenho e expectativa.',
  },
  [TERRITORIO_CAMPO_TAB_VISITAS]: {
    titulo: 'Visitas em campo',
    descricao: 'Cobertura e acompanhamento das visitas territoriais por município.',
  },
  [TERRITORIO_CAMPO_TAB_LIDERANCAS]: {
    titulo: 'Cadastro de lideranças',
    descricao: 'Gestão cadastral das lideranças da base eleitoral.',
  },
  [TERRITORIO_CAMPO_TAB_DEMANDAS]: {
    titulo: 'Demandas e obras',
    descricao: 'Demandas municipais e obras vinculadas à base territorial.',
  },
}

interface TerritorioCampoShellProps {
  activeTab: TerritorioCampoTab
  onTabChange: (tab: TerritorioCampoTab) => void
  children: React.ReactNode
}

export function TerritorioCampoShell({ activeTab, onTabChange, children }: TerritorioCampoShellProps) {
  const visibleTabs = useAllowedHubTabs('territorio', TABS, activeTab, onTabChange)
  const { municipio, setMunicipio } = useTerritorioMunicipio()
  const banner = BANNER_POR_TAB[activeTab]

  // Abas ainda não migradas para o padrão TSE dependem do tema Cockpit X (seletores em body[data-*]).
  useEffect(() => {
    document.body.setAttribute('data-war-room-clean', '')
    document.body.setAttribute('data-wr-copiloto', '')
    document.body.setAttribute('data-territorio-cx', '')
    return () => {
      document.body.removeAttribute('data-wr-copiloto')
      document.body.removeAttribute('data-territorio-cx')
    }
  }, [])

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
              <p className="rx-banner__context">Base eleitoral · Piauí</p>
              <h2 className="rx-banner__title">{banner.titulo}</h2>
            </div>
            <span className="rx-banner__rule" aria-hidden />
            <p className="rx-banner__desc hidden sm:block">{banner.descricao}</p>
          </div>
        </section>
      </div>

      <TseFilterBar>
        <TseSelectGrande
          icone={MapPin}
          rotulo="Município"
          value={municipio ?? ''}
          onChange={(e) => setMunicipio(e.target.value || null)}
        >
          <option value="">Piauí</option>
          {MUNICIPIOS_PI_ORDENADOS.map((nome) => (
            <option key={nome} value={nome}>
              {nome}
            </option>
          ))}
        </TseSelectGrande>
        {municipio ? (
          <button type="button" onClick={() => setMunicipio(null)} className={tseLinkAcaoClass}>
            Ver Piauí inteiro
          </button>
        ) : null}
      </TseFilterBar>

      <div data-tse-escopo="" className="mt-5">
        <TseTabs className="resumo-exec-tabs" abas={visibleTabs} ativa={activeTab} onChange={onTabChange} />
      </div>

      <div className="mt-5">{children}</div>
    </TsePage>
  )
}

export type { TerritorioCampoTab }
