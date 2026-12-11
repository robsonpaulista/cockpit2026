import {
  ATENDIMENTO_FLUXO_ETAPAS,
  ATENDIMENTO_FLUXO_STORAGE_KEY,
  type AtendimentoFluxoEstado,
  type LiderancaFluxo,
} from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'

/** Sinaliza ao shell para pular a tela institucional e ir direto às etapas. */
export const ATENDIMENTO_FLUXO_SKIP_ABERTURA_KEY = 'cockpit.atendimento-fluxo.skip-abertura.v1'

const etapaBoasVindas = ATENDIMENTO_FLUXO_ETAPAS.findIndex((item) => item.id === 'boas_vindas')
export const ATENDIMENTO_FLUXO_ETAPA_BOAS_VINDAS = etapaBoasVindas >= 0 ? etapaBoasVindas : 2

export function gravarAtendimentoFluxoEstado(estado: AtendimentoFluxoEstado): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(ATENDIMENTO_FLUXO_STORAGE_KEY, JSON.stringify(estado))
  } catch {
    /* ignore */
  }
}

export function marcarPularAberturaAtendimento(): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(ATENDIMENTO_FLUXO_SKIP_ABERTURA_KEY, '1')
  } catch {
    /* ignore */
  }
}

export function consumirPularAberturaAtendimento(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = sessionStorage.getItem(ATENDIMENTO_FLUXO_SKIP_ABERTURA_KEY)
    if (raw !== '1') return false
    sessionStorage.removeItem(ATENDIMENTO_FLUXO_SKIP_ABERTURA_KEY)
    return true
  } catch {
    return false
  }
}

export type AtendimentoFluxoSessaoRemota = {
  municipio: string
  liderancas: LiderancaFluxo[]
  etapa: number
  updatedAt: string
  iniciadoPorNome?: string | null
  origem?: string
}

export const ATENDIMENTO_FLUXO_SESSAO_APPLIED_KEY = 'cockpit.atendimento-fluxo.sessao-applied.v1'

export function lerSessaoAplicadaUpdatedAt(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return sessionStorage.getItem(ATENDIMENTO_FLUXO_SESSAO_APPLIED_KEY)
  } catch {
    return null
  }
}

export function marcarSessaoAplicada(updatedAt: string): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(ATENDIMENTO_FLUXO_SESSAO_APPLIED_KEY, updatedAt)
  } catch {
    /* ignore */
  }
}

export function estadoFromSessaoRemota(sessao: AtendimentoFluxoSessaoRemota): AtendimentoFluxoEstado {
  const municipio = sessao.municipio.trim()
  const liderancas = (sessao.liderancas ?? []).filter((item) => item?.nome?.trim())
  const etapaMax = ATENDIMENTO_FLUXO_ETAPAS.length - 1
  const etapa =
    typeof sessao.etapa === 'number'
      ? Math.min(Math.max(0, sessao.etapa), etapaMax)
      : ATENDIMENTO_FLUXO_ETAPA_BOAS_VINDAS
  return {
    etapa,
    municipio,
    liderancas,
    liderancasIds: liderancas.map((item) => item.id),
  }
}

/** Grava município + lideranças localmente e publica a sessão para os demais usuários. */
export async function bootstrapAtendimentoParaBoasVindas(input: {
  municipio: string
  liderancas: LiderancaFluxo[]
  origem?: string
}): Promise<AtendimentoFluxoEstado> {
  const municipio = input.municipio.trim()
  const liderancas = input.liderancas.filter((item) => item.nome.trim())
  const estado: AtendimentoFluxoEstado = {
    etapa: ATENDIMENTO_FLUXO_ETAPA_BOAS_VINDAS,
    municipio,
    liderancas,
    liderancasIds: liderancas.map((item) => item.id),
  }
  gravarAtendimentoFluxoEstado(estado)
  marcarPularAberturaAtendimento()
  persistResumoEleicoesCidade(municipio, { buscaIniciada: true })

  const res = await fetch('/api/atendimento-fluxo/sessao', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      municipio,
      liderancas,
      etapa: ATENDIMENTO_FLUXO_ETAPA_BOAS_VINDAS,
      origem: input.origem ?? 'agenda',
    }),
  })
  const json = (await res.json().catch(() => ({}))) as {
    error?: string
    sessao?: { updatedAt?: string }
  }
  if (!res.ok) {
    throw new Error(json.error || 'Não foi possível publicar o atendimento para os demais usuários.')
  }
  if (json.sessao?.updatedAt) {
    marcarSessaoAplicada(json.sessao.updatedAt)
  }
  return estado
}
