import type { Candidato, FonteCandidato, ResultadoCandidatos } from '@/lib/transferegov-especiais/candidatos'
import type { ResultadoPortalEmenda } from '@/lib/services/portal-transparencia-emendas'
import type { FichaBruta, FichaEmenda, Ligacao } from '@/lib/transferegov-especiais/types'

/** Linhas das tabelas emendas_* (ver database/create-emendas-acompanhamento.sql). */

export type FonteConsulta =
  | 'transferegov_planos'
  | 'transferegov_plano'
  | 'ligacao'
  | 'pncp'
  | 'obrasgov'
  | 'tce_pi'
  | 'portal_transparencia'
  | 'portal_transparencia_ano'
export type StatusConsulta = 'completo' | 'parcial' | 'falha'

export type ConsultaRow<T = unknown> = {
  fonte: FonteConsulta
  chave: string
  ultimo_completo: T | null
  ultimo_completo_em: string | null
  ultimo_parcial: T | null
  ultimo_parcial_em: string | null
  ultimo_parcial_falhas: string[] | null
  ultima_tentativa_em: string | null
  ultima_tentativa_status: StatusConsulta | null
  ultima_falha: string | null
  falhas_seguidas: number
  em_execucao_desde: string | null
  em_execucao_por: string | null
  atualizado_em: string
}

export type DecisaoDestinacao = 'pendente' | 'confirmada' | 'rejeitada'
export type DecisaoCandidato = 'pendente' | 'confirmado' | 'rejeitado'

export type DestinacaoRow = {
  id: string
  emenda_id: string
  fonte: string
  id_plano_acao: number
  codigo_emenda: string | null
  beneficiario: string | null
  cnpj_beneficiario: string | null
  valor_plano: number | null
  estado_ligacao: 'ligada' | 'provavel' | 'ambigua' | 'manual'
  criterios: string[]
  motivo: string | null
  decisao: DecisaoDestinacao
  decidido_por: string | null
  decidido_em: string | null
  justificativa: string | null
  evidencia: string | null
  detectado_em: string
  atualizado_em: string
}

export type CandidatoRow = {
  id: string
  id_plano_acao: number
  fonte: FonteCandidato
  id_externo: string
  tipo: Candidato['tipo']
  titulo: string | null
  descricao: string | null
  valor: number | null
  data_referencia: string | null
  situacao: string | null
  url: string | null
  nivel: Candidato['nivel']
  pontuacao: number
  criterios: Candidato['criterios']
  dados: { consulta: StatusConsulta } | null
  ativo: boolean
  decisao: DecisaoCandidato
  decidido_por: string | null
  decidido_em: string | null
  justificativa: string | null
  evidencia: string | null
  primeira_deteccao_em: string
  ultima_deteccao_em: string
}

export type VinculoRow = {
  id: string
  id_plano_acao: number
  candidato_id: string | null
  fonte: string
  id_externo: string
  tipo: string
  descricao: string | null
  valor: number | null
  url: string | null
  confirmado_por: string
  confirmado_em: string
  justificativa: string
  evidencia: string | null
  ativo: boolean
}

export type RevisaoRow = {
  id: string
  alvo: 'candidato' | 'destinacao'
  alvo_id: string
  id_plano_acao: number | null
  acao: 'confirmar' | 'rejeitar' | 'desfazer'
  decisao_anterior: string | null
  decisao_nova: string | null
  usuario_id: string
  justificativa: string
  evidencia: string | null
  criado_em: string
}

export type EntradaLog = { t: string; nivel: 'info' | 'aviso' | 'erro'; msg: string }

export type SincronizacaoRow = {
  id: string
  origem: 'cron' | 'manual'
  escopo: Record<string, unknown>
  usuario_id: string | null
  status: 'executando' | 'completo' | 'parcial' | 'falha'
  iniciado_em: string
  concluido_em: string | null
  totais: Record<string, number>
  erros: string[]
  log: EntradaLog[]
}

/** Ficha montada no servidor a partir do último dado salvo do Transferegov. */
export type FichaPersistida = {
  ficha: FichaEmenda
  /** De qual consulta veio: a última completa ou, na falta dela, a última parcial. */
  origem: 'completo' | 'parcial'
  consultadoEm: string | null
}

/** Payload do GET /api/emendas/acompanhamento. */
export type PainelAcompanhamento = {
  destinacoes: DestinacaoRow[]
  ligacoes: Record<string, ConsultaRow<Ligacao>>
  /** Resultado Portal CGU por emenda_id (após migration propose-emendas-portal-transparencia.sql). */
  portal: Record<string, ConsultaRow<ResultadoPortalEmenda>>
  fichas: Record<string, FichaPersistida>
  consultasTransferegov: Record<string, ConsultaRow<FichaBruta>>
  consultasCandidatos: Record<string, ConsultaRow<ResultadoCandidatos>>
  candidatos: CandidatoRow[]
  vinculos: VinculoRow[]
  revisoes: RevisaoRow[]
  sincronizacoes: SincronizacaoRow[]
  nomesUsuarios: Record<string, string>
}

export function chaveConsultaCandidatos(idPlano: number, fonte: FonteCandidato): string {
  return `${fonte}:${idPlano}`
}
