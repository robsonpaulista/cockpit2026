import type { CriterioFinanceiro, CriterioOrigem, CriterioTemporal } from '@/lib/transferegov-especiais/candidatos'
import type { Alerta, EstadoSinal, SeveridadeAlerta } from '@/lib/transferegov-especiais/types'

export const COR_SINAL: Record<EstadoSinal, string> = {
  confirmado: '#6A8421',
  candidatos: '#005B8F',
  nao_encontrado: '#E2B41B',
  sem_dados: '#717171',
  nao_testado: '#C9C9C0',
}

export const ROTULO_SINAL: Record<EstadoSinal, string> = {
  confirmado: 'Confirmado',
  candidatos: 'Candidatos (revisar)',
  nao_encontrado: 'Não encontrado',
  sem_dados: 'Sem dados (fonte falhou)',
  nao_testado: 'Não sincronizado',
}

export const COR_ALERTA: Record<SeveridadeAlerta, string> = {
  critico: '#B3261E',
  atencao: '#E2B41B',
  info: '#717171',
}

export const ROTULO_ALERTA: Record<SeveridadeAlerta, string> = {
  critico: 'Crítico',
  atencao: 'Atenção',
  info: 'Informativo',
}

/** Situação da ligação emenda -> plano, vista pela tela (inclui decisão humana). */
export type EstadoLinha = 'nao_sincronizada' | 'nao_encontrada' | 'ligada' | 'provavel' | 'ambigua' | 'confirmada' | 'rejeitada'

export const COR_LINHA: Record<EstadoLinha, string> = {
  nao_sincronizada: '#C9C9C0',
  nao_encontrada: '#C9C9C0',
  ligada: '#6A8421',
  provavel: '#E2B41B',
  ambigua: '#E2B41B',
  confirmada: '#6A8421',
  rejeitada: '#717171',
}

export const ROTULO_LINHA: Record<EstadoLinha, string> = {
  nao_sincronizada: 'Ainda não sincronizada',
  nao_encontrada: 'Não encontrada no Transferegov',
  ligada: 'Ligada (código + município + valor)',
  provavel: 'Provável (revisar)',
  ambigua: 'Ambígua (revisar)',
  confirmada: 'Confirmada na revisão',
  rejeitada: 'Rejeitada na revisão',
}

export const ROTULO_FINANCEIRO: Record<CriterioFinanceiro, string> = {
  exato: 'Valor igual ao da emenda',
  proximo: 'Valor próximo (±10%)',
  plausivel: 'Valor plausível (obra pode somar outras fontes)',
  atipico: 'Valor muito diferente',
  indisponivel: 'Valor não informado',
}

export const ROTULO_TEMPORAL: Record<CriterioTemporal, string> = {
  compativel: 'Data compatível com a execução',
  incompativel: 'Data fora da janela da emenda',
  indisponivel: 'Data não informada',
}

export const ROTULO_ORIGEM: Record<CriterioOrigem, string> = {
  compativel: 'Cita emenda / transferência especial',
  divergente: 'Indica outra origem de recurso',
  desconhecida: 'Origem do recurso não informada',
}

export function piorSeveridade(alertas: Alerta[]): SeveridadeAlerta | null {
  if (alertas.some((a) => a.severidade === 'critico')) return 'critico'
  if (alertas.some((a) => a.severidade === 'atencao')) return 'atencao'
  if (alertas.length > 0) return 'info'
  return null
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
