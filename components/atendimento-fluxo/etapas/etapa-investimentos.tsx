'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { TseTabs } from '@/components/tse/tse-ui'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { EtapaCabecalho } from '@/components/atendimento-fluxo/etapa-cabecalho'
import { CityDemandsPanel } from '@/components/city-demands-panel'
import { TetosDoMunicipio } from '@/components/atendimento-fluxo/tetos-do-municipio'
import { PanelLoader } from '@/components/resumo-eleicoes/panel-loader'

const EmendasPanel = dynamic(
  () => import('@/components/emendas/emendas-panel').then((mod) => mod.EmendasPanel),
  { loading: () => <PanelLoader label="Carregando emendas…" /> },
)

type AbaInvestimentos = 'emendas' | 'demandas' | 'tetos'

function cargoEhPrefeito(cargo: string): boolean {
  const c = cargo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return c.includes('prefeito') && !c.includes('vice')
}

/** Prefeitos não entram no filtro: com eles (só eles) a lista mostra todas as demandas. */
function nomesFiltroDemandas(liderancas: LiderancaFluxo[]): string[] {
  return liderancas
    .filter((l) => !l.institucional && !cargoEhPrefeito(l.cargo))
    .map((l) => l.nome.trim())
    .filter(Boolean)
}

export function EtapaInvestimentos({
  municipio,
  liderancas,
}: {
  municipio: string
  liderancas: LiderancaFluxo[]
}) {
  const [aba, setAba] = useState<AbaInvestimentos>('emendas')

  const filtroDemandas = useMemo(() => nomesFiltroDemandas(liderancas), [liderancas])
  const soPrefeito =
    liderancas.length > 0 &&
    liderancas.every((l) => l.institucional || cargoEhPrefeito(l.cargo))

  return (
    <div className="space-y-4 rounded-[18px] border border-[#ECECE6] bg-white p-5 shadow-sm sm:p-6">
      <EtapaCabecalho
        etapa={5}
        total={ATENDIMENTO_FLUXO_ETAPAS.length}
        titulo={`Investimentos · ${municipio}`}
        subtitulo="Emendas, demandas e tetos — mesmas fontes da tela clássica e da ficha de atendimento."
      />

      <TseTabs
        ativa={aba}
        onChange={setAba}
        abas={[
          { id: 'emendas', label: 'Emendas' },
          { id: 'demandas', label: 'Demandas' },
          { id: 'tetos', label: 'Tetos' },
        ]}
      />

      {aba === 'emendas' ? (
        <div className="-mx-4 sm:-mx-6 2xl:-mx-8">
          <EmendasPanel variant="copiloto" municipioInicial={municipio} ocultarMunicipioBeneficiario />
        </div>
      ) : aba === 'tetos' ? (
        <TetosDoMunicipio municipio={municipio} />
      ) : (
        <div className="space-y-2">
          {soPrefeito ? (
            <p className="text-[12px] text-[var(--tse-muted)]">
              Prefeito no atendimento: exibindo todas as demandas de {municipio}.
            </p>
          ) : null}
          <CityDemandsPanel cidade={municipio} liderancasFiltro={filtroDemandas} />
        </div>
      )}
    </div>
  )
}
