'use client'

import { useCallback, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { TseTabs } from '@/components/tse/tse-ui'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { EtapaCabecalho } from '@/components/atendimento-fluxo/etapa-cabecalho'
import { CityDemandsPanel } from '@/components/city-demands-panel'
import { TetosDoMunicipio } from '@/components/atendimento-fluxo/tetos-do-municipio'
const EmendasPanel = dynamic(
  () => import('@/components/emendas/emendas-panel').then((mod) => mod.EmendasPanel),
  { loading: () => <AvisoCarregando texto="Carregando emendas…" /> },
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
  const [carregando, setCarregando] = useState(true)
  const informarCarregamento = useCallback((valor: boolean) => {
    setCarregando(valor)
  }, [])

  const filtroDemandas = useMemo(() => nomesFiltroDemandas(liderancas), [liderancas])
  const soPrefeito =
    liderancas.length > 0 &&
    liderancas.every((l) => l.institucional || cargoEhPrefeito(l.cargo))

  return (
    <div className="space-y-4">
      <EtapaCabecalho
        etapa={5}
        total={ATENDIMENTO_FLUXO_ETAPAS.length}
        titulo={`Investimentos · ${municipio}`}
        subtitulo="Emendas, demandas e tetos — mesmas fontes da tela clássica e da ficha de atendimento."
      />

      {carregando ? (
        <AvisoCarregando
          texto={
            aba === 'emendas'
              ? `Carregando emendas de ${municipio}…`
              : aba === 'demandas'
                ? `Carregando demandas de ${municipio}…`
                : `Carregando tetos de ${municipio}…`
          }
        />
      ) : null}

      <TseTabs
        ativa={aba}
        onChange={(proxima) => {
          setCarregando(true)
          setAba(proxima)
        }}
        abas={[
          { id: 'emendas', label: 'Emendas' },
          { id: 'demandas', label: 'Demandas' },
          { id: 'tetos', label: 'Tetos' },
        ]}
      />

      {aba === 'emendas' ? (
        <div className="-mx-4 sm:-mx-6 2xl:-mx-8">
          <EmendasPanel
            variant="copiloto"
            municipioInicial={municipio}
            ocultarMunicipioBeneficiario
            onCarregandoChange={informarCarregamento}
          />
        </div>
      ) : aba === 'tetos' ? (
        <TetosDoMunicipio municipio={municipio} onCarregandoChange={informarCarregamento} />
      ) : (
        <div className="space-y-2">
          {soPrefeito ? (
            <p className="text-[12px] text-[var(--tse-muted)]">
              Prefeito no atendimento: exibindo todas as demandas de {municipio}.
            </p>
          ) : null}
          <CityDemandsPanel
            cidade={municipio}
            liderancasFiltro={filtroDemandas}
            onCarregandoChange={informarCarregamento}
          />
        </div>
      )}
    </div>
  )
}
