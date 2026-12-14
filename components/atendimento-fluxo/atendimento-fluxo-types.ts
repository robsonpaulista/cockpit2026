export const ATENDIMENTO_FLUXO_ETAPAS = [
  { id: 'municipio_liderancas', rotulo: 'Município', icone: 'map-pin' },
  { id: 'boas_vindas', rotulo: 'Boas-vindas', icone: 'heart-handshake' },
  { id: 'eleitoral', rotulo: 'Eleitoral', icone: 'bar-chart' },
  { id: 'investimentos', rotulo: 'Investimentos', icone: 'layers' },
  { id: 'atendimento', rotulo: 'Painel Cidade', icone: 'file-text' },
] as const

export type AtendimentoFluxoEtapaId = (typeof ATENDIMENTO_FLUXO_ETAPAS)[number]['id']
export type AtendimentoFluxoIcone = (typeof ATENDIMENTO_FLUXO_ETAPAS)[number]['icone']

export type LiderancaFluxo = {
  id: string
  nome: string
  cargo: string
  depEstadual?: string
  /** Prefeito do município (TSE 2024), mesmo fora da base do deputado. */
  institucional?: boolean
}

export type AtendimentoFluxoEstado = {
  etapa: number
  municipio: string | null
  liderancasIds: string[]
  liderancas: LiderancaFluxo[]
}

/** v2: município + lideranças unificados na etapa 0 (5 etapas no total). */
export const ATENDIMENTO_FLUXO_STORAGE_KEY = 'cockpit.atendimento-fluxo.v2'

export function estadoInicialFluxo(): AtendimentoFluxoEstado {
  return {
    etapa: 0,
    municipio: null,
    liderancasIds: [],
    liderancas: [],
  }
}
