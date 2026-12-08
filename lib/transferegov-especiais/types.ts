/**
 * Tipos do acompanhamento de emendas via Transferegov (Transferências Especiais).
 * Campos conforme a API aberta `api.transferegov.gestao.gov.br/transferenciasespeciais`.
 */
/** Parlamentar usado para listar os planos de ação no Transferegov. */
export const PARLAMENTAR_FILTRO = 'JADYEL'

export type PlanoAcaoEspecial = {
  id_plano_acao: number
  ano_plano_acao: number | null
  situacao_plano_acao: string | null
  cnpj_beneficiario_plano_acao: string | null
  nome_beneficiario_plano_acao: string | null
  ano_emenda_parlamentar_plano_acao: string | null
  codigo_parlamentar_emenda_plano_acao: string | null
  sequencial_emenda_parlamentar_plano_acao: number | null
  numero_emenda_parlamentar_plano_acao: string | null
  codigo_emenda_parlamentar_formatado_plano_acao: string | null
  valor_custeio_plano_acao: number | null
  valor_investimento_plano_acao: number | null
}

export type ExecutorEspecial = {
  id_executor: number
  id_plano_acao: number
  nome_executor: string | null
  objeto_executor: string | null
}

export type MetaEspecial = {
  id_executor: number
  id_meta: number
  nome_meta: string | null
  desc_meta: string | null
  un_medida_meta: string | null
  qt_uniade_meta: number | null
  vl_custeio_emenda_especial_meta: number | null
  vl_investimento_emenda_especial_meta: number | null
  qt_meses_meta: number | null
}

export type PlanoTrabalhoEspecial = {
  id_plano_trabalho: number
  id_plano_acao: number
  situacao_plano_trabalho: string | null
  data_inicio_execucao_plano_trabalho: string | null
  data_fim_execucao_plano_trabalho: string | null
  prazo_execucao_meses_plano_trabalho: number | null
  justificativa_prorrogacao_pt?: string | null
  ind_justificativa_prorrogacao_atraso_pt?: boolean | null
  ind_justificativa_prorrogacao_paralizacao_pt?: boolean | null
}

export type EmpenhoEspecial = {
  id_empenho: number
  id_plano_acao: number
  numero_empenho: string | null
  data_emissao_empenho: string | null
  valor_empenho: number | null
}

export type DocumentoHabilEspecial = {
  id_dh: number
  id_empenho: number
  numero_documento_habil: string | null
  data_emissao_dh: string | null
  valor_dh: number | null
}

export type OrdemBancariaEspecial = {
  id_op_ob: number
  id_dh: number
  numero_ordem_bancaria: string | null
  data_emissao_ob: string | null
  descricao_situacao_op: string | null
}

export type RelatorioGestaoEspecial = {
  id_relatorio_gestao_novo: number
  id_plano_acao: number
  data_e_hora_relatorio_gestao_novo: string | null
  tipo_relatorio_gestao_novo: string | null
  valor_executado_relatorio_gestao_novo: number | null
  valor_pendente_relatorio_gestao_novo: number | null
  situacao_relatorio_gestao_novo: string | null
}

/** Relatório do modelo antigo (`relatorio_gestao_especial`): a fonte não traz data nem valores. */
export type RelatorioGestaoAntigoEspecial = {
  id_relatorio_gestao: number
  id_plano_acao: number
  situacao_relatorio_gestao: string | null
  parecer_relatorio_gestao: string | null
}

/**
 * Resultado de uma consulta a uma fonte.
 * `ok: true` com lista vazia = consultei e não achei; `ok: false` = a fonte falhou.
 */
export type Fonte<T> = { ok: true; dados: T[] } | { ok: false; erro: string }

export type FichaBruta = {
  plano: Fonte<PlanoAcaoEspecial>
  executores: Fonte<ExecutorEspecial>
  metas: Fonte<MetaEspecial>
  planosTrabalho: Fonte<PlanoTrabalhoEspecial>
  empenhos: Fonte<EmpenhoEspecial>
  documentosHabeis: Fonte<DocumentoHabilEspecial>
  ordensBancarias: Fonte<OrdemBancariaEspecial>
  relatoriosGestao: Fonte<RelatorioGestaoEspecial>
  /** Ausente em fichas salvas antes desta consulta existir: tratar como "não consultado". */
  relatoriosGestaoAntigos?: Fonte<RelatorioGestaoAntigoEspecial>
}

/**
 * Estado de um sinal da escada.
 * - `confirmado`: a fonte foi consultada e trouxe evidência.
 * - `nao_encontrado`: a fonte foi consultada e não trouxe nada.
 * - `candidatos`: a fonte trouxe possíveis correspondências, ainda sem revisão humana (não é evidência).
 * - `sem_dados`: a fonte falhou (não dá para afirmar nada).
 * - `nao_testado`: a fonte ainda não é consultada pelo sistema.
 */
export type EstadoSinal = 'confirmado' | 'candidatos' | 'nao_encontrado' | 'sem_dados' | 'nao_testado'

export type SinalId = 'pagamento' | 'plano_trabalho' | 'relatorio_gestao' | 'contrato' | 'obra_fisica' | 'campo'

export type Sinal = {
  id: SinalId
  rotulo: string
  fonte: string
  estado: EstadoSinal
  resumo: string
  detalhes: string[]
}

export type SeveridadeAlerta = 'critico' | 'atencao' | 'info'

export type Alerta = {
  id: string
  severidade: SeveridadeAlerta
  titulo: string
  texto: string
}

/* ---------- Prazos administrativos (regras em prazos.ts) ---------- */

export type NormaRef = { norma: string; dispositivo: string; url: string }

export type PrazoDeclarado =
  | { estado: 'informado'; inicio: string | null; fim: string | null; meses: number | null; situacao: string | null }
  | { estado: 'nao_informado' | 'sem_dados'; motivo: string }

export type PrazoLegal =
  | {
      estado: 'calculado'
      meses: 36 | 48 | 60
      faixa: string
      valorBase: number
      baseValor: 'recebido' | 'plano'
      recebimentoEm: string
      inicioContagem: string
      fim: string
      transicao: boolean
      recebimentoEmAnosDiferentes: boolean
      /** Justificativa de prorrogação registrada no plano de trabalho (hipóteses do art. 5º). */
      prorrogacao: { atraso: boolean; paralisacao: boolean; justificativa: string | null } | null
      normas: NormaRef[]
    }
  | { estado: 'nao_calculavel' | 'sem_dados'; motivo: string; normas: NormaRef[] }

export type SituacaoCiclo =
  | 'localizado'
  | 'localizado_apos_marco'
  | 'em_elaboracao'
  | 'nao_localizado'
  | 'modelo_antigo_sem_data'

export type CicloRelatorio = { marco: string; situacao: SituacaoCiclo; relatorioEm: string | null }

export type RelatorioFinal = {
  devidoAte: string | null
  situacao: 'localizado' | 'em_elaboracao' | 'nao_localizado' | 'modelo_antigo_sem_data' | 'ainda_nao_devido'
  relatorioEm: string | null
  aplicabilidadeAConfirmar: boolean
}

export type RelatoriosPrazos =
  | {
      estado: 'avaliado'
      ciclos: CicloRelatorio[]
      final: RelatorioFinal | null
      antigos: { consultado: boolean; quantidade: number; situacoes: string[] }
      normas: NormaRef[]
    }
  | { estado: 'sem_dados' | 'nao_calculavel'; motivo: string; normas: NormaRef[] }

export type ProgramacaoPrazo =
  | { estado: 'informada' }
  | { estado: 'nao_localizada'; devidaAte: string; vencida: boolean }
  | { estado: 'nao_calculavel' | 'sem_dados'; motivo: string }

export type PrazosAdministrativos = {
  concluido: boolean
  declarado: PrazoDeclarado
  legal: PrazoLegal
  programacao: ProgramacaoPrazo
  relatorios: RelatoriosPrazos
}

/** Documento financeiro da escada de pagamento (empenho / DH / OB). */
export type DocumentoPagamento = {
  tipo: 'empenho' | 'documento_habil' | 'ordem_bancaria'
  identificacao: string
  data: string | null
  valor: number | null
}

export type FichaEmenda = {
  idPlanoAcao: number
  codigoEmenda: string | null
  beneficiario: string | null
  objeto: string | null
  valorPlano: number | null
  valorPago: number | null
  sinais: Sinal[]
  alertas: Alerta[]
  prazos: PrazosAdministrativos
  /** Ausente em fichas salvas antes desta versão. */
  documentosPagamento?: DocumentoPagamento[]
  geradoEm: string
}

/** Item da lista de planos devolvido pela API (sem detalhes). */
export type PlanoResumo = {
  idPlanoAcao: number
  anoEmenda: number | null
  numeroEmenda: string | null
  codigoParlamentar: string | null
  sequencial: number | null
  beneficiario: string | null
  cnpj: string | null
  situacao: string | null
  valor: number | null
}

export type EstadoLigacao = 'ligada' | 'provavel' | 'ambigua' | 'nao_encontrada'

export type Ligacao = {
  estado: EstadoLigacao
  /** Plano escolhido (somente `ligada` ou `provavel`). */
  planoId: number | null
  /** Critérios que bateram para o plano escolhido. */
  criterios: Array<'codigo' | 'municipio' | 'valor' | 'ano'>
  /** Todos os candidatos considerados (útil para revisão humana). */
  candidatos: PlanoResumo[]
  motivo: string
}
