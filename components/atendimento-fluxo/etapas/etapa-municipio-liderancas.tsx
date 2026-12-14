'use client'

import { EtapaMunicipio } from '@/components/atendimento-fluxo/etapas/etapa-municipio'
import { EtapaLiderancas } from '@/components/atendimento-fluxo/etapas/etapa-liderancas'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'

/**
 * Etapa unificada: escolhe o município → carrega lideranças → seleciona participantes.
 */
export function EtapaMunicipioLiderancas({
  municipio,
  selecionadasIds,
  selecionadas,
  onSelecionarMunicipio,
  onChangeLiderancas,
}: {
  municipio: string | null
  selecionadasIds: string[]
  selecionadas: LiderancaFluxo[]
  onSelecionarMunicipio: (nome: string | null) => void
  onChangeLiderancas: (liderancas: LiderancaFluxo[], ids: string[]) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <EtapaMunicipio municipio={municipio} onSelecionar={onSelecionarMunicipio} />
      {municipio ? (
        <div className="border-t border-[var(--sig-border)] pt-3">
          <EtapaLiderancas
            key={municipio}
            municipio={municipio}
            selecionadasIds={selecionadasIds}
            selecionadas={selecionadas}
            onChange={onChangeLiderancas}
            embutida
          />
        </div>
      ) : (
        <p className="sig-body rounded-[16px] border border-dashed border-[var(--sig-border)] bg-[var(--sig-surface)] px-4 py-5 text-center text-[var(--sig-text-secondary)]">
          Selecione um município para carregar as lideranças (opcional).
        </p>
      )}
    </div>
  )
}
