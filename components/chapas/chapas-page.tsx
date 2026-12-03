'use client'

import dynamic from 'next/dynamic'
import { PanelLoader } from '@/components/resumo-eleicoes/panel-loader'
import type { ChapasEscopo } from '@/components/chapas/chapas-panel'
import { TsePage } from '@/components/tse/tse-ui'
import '@/app/resultado-resumo-exec.css'

const ChapasPanel = dynamic(
  () => import('@/components/chapas/chapas-panel').then((mod) => mod.ChapasPanel),
  { loading: () => <PanelLoader label="Carregando chapas…" /> },
)

const TEXTOS: Record<ChapasEscopo, { titulo: string; contexto: string; descricao: string }> = {
  federal: {
    titulo: 'Simulador de Chapas — Federal',
    contexto: 'Deputado Federal',
    descricao: 'Projeção interativa de votos, vagas diretas e sobras (D’Hondt).',
  },
  estadual: {
    titulo: 'Simulador de Chapas — Estadual',
    contexto: 'Deputado Estadual',
    descricao: 'Projeção interativa de votos, vagas diretas e sobras (D’Hondt).',
  },
}

export function ChapasPage({ escopo }: { escopo: ChapasEscopo }) {
  const { titulo, contexto, descricao } = TEXTOS[escopo]
  return (
    <TsePage>
      <div data-tse-escopo="" data-resumo-exec="" className="mb-4">
        <section className="rx-banner" aria-label={titulo}>
          <div className="rx-banner__bg" aria-hidden />
          <div className="rx-banner__geo" aria-hidden>
            <div className="rx-banner__geo-a" />
            <div className="rx-banner__geo-b" />
          </div>
          <div className="rx-banner__inner rx-banner__inner--guia">
            <div className="min-w-0 shrink-0">
              <p className="rx-banner__context">{contexto}</p>
              <h2 className="rx-banner__title">Chapas</h2>
            </div>
            <span className="rx-banner__rule" aria-hidden />
            <p className="rx-banner__desc hidden sm:block">{descricao}</p>
          </div>
        </section>
      </div>
      <ChapasPanel embedded escopoOverride={escopo} />
    </TsePage>
  )
}
