/**
 * Classificação de escopo e roteamento de coleta.
 *
 * Premissa normativa (EC 105/2019): Transferência Especial é exclusiva de
 * emendas individuais impositivas (RP6). Bancada (RP7), comissão (RP8) e RP2
 * não entram no módulo Transferegov Especial — buscar nessas modalidades no
 * Especial é fonte errada, não falha de coleta.
 *
 * Este módulo define *onde buscar* por família. TE exige evidência de
 * Transferência Especial + RP6/individual; RP6 sozinho pode ser finalidade definida.
 */

export type EscopoModalidade = 'contemplada' | 'fora_do_escopo' | 'nao_identificada'

export type FamiliaRoteamento =
  | 'rp6_te'
  | 'rp6_finalidade'
  | 'rp7'
  | 'rp8'
  | 'rp2'
  | 'saude'
  | 'outra'
  | 'nao_identificada'

export type SituacaoAcompanhamento =
  | 'fora_do_escopo'
  | 'modalidade_nao_identificada'
  | 'coletor_nao_implementado'
  | 'portal_encontrada'
  | 'portal_nao_encontrada'
  | 'sem_dados'
  | 'nao_encontrada'
  | 'ligada'
  | 'provavel'
  | 'ambigua'
  | 'confirmada'
  | 'rejeitada'

/** Estado da coleta no Portal da Transparência (quando a família usa esse coletor). */
export type EstadoPortalUi = 'nao_sincronizada' | 'encontrada' | 'nao_encontrada' | 'indisponivel'

/** Situação de ligação já usada na UI (sem os rótulos enganosos de escopo). */
export type EstadoLigacaoUi =
  | 'nao_sincronizada'
  | 'nao_encontrada'
  | 'ligada'
  | 'provavel'
  | 'ambigua'
  | 'confirmada'
  | 'rejeitada'

export type CamposModalidade = {
  bloco?: string | null
  emenda?: string | null
  objeto?: string | null
  funcional?: string | null
  gnd?: string | null
}

export type RoteamentoFontes = {
  familia: FamiliaRoteamento
  escopo: EscopoModalidade
  /** Fonte para a emenda em si (autor, valor, beneficiário, empenho/pago). */
  fontePrimaria: string
  /** Fonte de execução / instrumento. */
  fonteExecucao: string
  /** Coletor ativo neste estágio do produto. */
  coletor: 'transferegov_especial' | 'portal_transparencia' | 'siop' | 'nenhum'
  /** Explicação operacional (painel / dossiê). */
  orientacao: string
}

/** Famílias que o sync consulta no Transferegov Especial. */
export function familiaUsaTransferegovEspecial(familia: FamiliaRoteamento): boolean {
  return familia === 'rp6_te'
}

/** Famílias que o sync consulta no Portal da Transparência (CGU). */
export function familiaUsaPortal(familia: FamiliaRoteamento): boolean {
  return familia === 'rp6_finalidade' || familia === 'rp7' || familia === 'rp8' || familia === 'saude' || familia === 'outra'
}

/** Famílias cujo coletor ainda não está implementado (ex.: RP2 → SIOP). */
export function familiaColetorPendente(familia: FamiliaRoteamento): boolean {
  return familia === 'rp2'
}

function normalizar(s: string | null | undefined): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function textoCampos(c: CamposModalidade): string {
  return [c.bloco, c.emenda, c.objeto, c.funcional, c.gnd].map(normalizar).filter(Boolean).join(' | ')
}

function temRp(texto: string, n: 2 | 6 | 7 | 8 | 9): boolean {
  return new RegExp(`\\brp\\s*${n}\\b`).test(texto)
}

/** Transferência Especial explícita (EC 105 — só faz sentido com individual/RP6). */
function temSinalTe(texto: string): boolean {
  if (/transferencia especial/.test(texto)) return true
  if (/transf\.?\s*espec/.test(texto)) return true
  if (/emenda especial/.test(texto)) return true
  if (/\bte\b/.test(texto) && /(especial|transfer|transf|rp\s*6|individual)/.test(texto)) return true
  return false
}

function temSinalSaude(texto: string): boolean {
  return /\bsaude\b|\bsus\b|\bfns\b|\binvestsus\b|\bmac\b|\bpap\b|\bfnas\b/.test(texto)
}

function temSinalIndividual(texto: string): boolean {
  return /individual|impositiv/.test(texto) || temRp(texto, 6)
}

function temSinalFinalidadeDefinida(texto: string): boolean {
  return /finalidade definida|com finalidade|convenio|convênio|parceria/.test(texto)
}

const PORTAL = 'Portal da Transparência (CGU)'
const SIOP = 'SIOP / Siga Brasil'
const TG_ESPECIAL = 'Transferegov · Transferência Especial'
const TG_CONVENIOS = 'Transferegov · Convênios / Gestão de Parcerias'
const FNS = 'FNS / InvestSUS'

/**
 * Tabela de roteamento de coleta: tipo → fonte primária → fonte de execução → coletor.
 */
export function roteamentoFontes(campos: CamposModalidade): RoteamentoFontes {
  const texto = textoCampos(campos)
  if (!texto) {
    return {
      familia: 'nao_identificada',
      escopo: 'nao_identificada',
      fontePrimaria: PORTAL,
      fonteExecucao: 'A definir após identificar a modalidade',
      coletor: 'nenhum',
      orientacao: 'Cadastro sem indício de RP/modalidade. Ajuste bloco ou nome (ex.: “Individual RP6 - Transferência Especial”).',
    }
  }

  const te = temSinalTe(texto)
  const saude = temSinalSaude(texto)
  const rp6 = temRp(texto, 6) || (/individual/.test(texto) && te)
  const rp7 = temRp(texto, 7) || (/bancada/.test(texto) && !te)
  const rp8 = temRp(texto, 8) || (/comissao/.test(texto) && !te)
  const rp2 = temRp(texto, 2)

  // 1) RP6 Transferência Especial → único caso do módulo Especial
  if (te && temSinalIndividual(texto)) {
    return {
      familia: 'rp6_te',
      escopo: 'contemplada',
      fontePrimaria: PORTAL,
      fonteExecucao: TG_ESPECIAL,
      coletor: 'transferegov_especial',
      orientacao: 'Emenda individual RP6 em Transferência Especial (EC 105/2019). Coleta no Transferegov Especial.',
    }
  }

  // TE sem indício de individual/RP6: não afirmar Especial (bancada/comissão não usam TE)
  if (te && !temSinalIndividual(texto)) {
    return {
      familia: 'nao_identificada',
      escopo: 'nao_identificada',
      fontePrimaria: PORTAL,
      fonteExecucao: TG_CONVENIOS,
      coletor: 'nenhum',
      orientacao:
        'Há menção a “especial”, mas sem RP6/individual. Transferência Especial só vale para emenda individual impositiva.',
    }
  }

  // 2) Saúde (qualquer RP) → Portal (+ FNS/InvestSUS depois, via parceria)
  if (saude) {
    return {
      familia: 'saude',
      escopo: 'fora_do_escopo',
      fontePrimaria: PORTAL,
      fonteExecucao: `${FNS} · ${TG_CONVENIOS}`,
      coletor: 'portal_transparencia',
      orientacao: 'Emenda de Saúde: coleta no Portal da Transparência; execução/parceria via FNS/InvestSUS e Convênios.',
    }
  }

  // 3) RP2 → SIOP (coletor ainda não implementado)
  if (rp2) {
    return {
      familia: 'rp2',
      escopo: 'fora_do_escopo',
      fontePrimaria: SIOP,
      fonteExecucao: 'SIAFI (execução direta)',
      coletor: 'siop',
      orientacao: 'RP2: coleta prevista no SIOP / Siga Brasil (ainda não implementada). Sem indicação de beneficiário.',
    }
  }

  // 4) RP7 bancada
  if (rp7) {
    return {
      familia: 'rp7',
      escopo: 'fora_do_escopo',
      fontePrimaria: PORTAL,
      fonteExecucao: TG_CONVENIOS,
      coletor: 'portal_transparencia',
      orientacao: 'Emenda de bancada (RP7): coleta no Portal da Transparência; instrumento em Convênios / Parcerias.',
    }
  }

  // 5) RP8 comissão
  if (rp8) {
    return {
      familia: 'rp8',
      escopo: 'fora_do_escopo',
      fontePrimaria: PORTAL,
      fonteExecucao: TG_CONVENIOS,
      coletor: 'portal_transparencia',
      orientacao: 'Emenda de comissão (RP8): coleta no Portal da Transparência; instrumento em Convênios / Parcerias.',
    }
  }

  // 6) RP6 sem TE → finalidade definida / outro instrumento
  if (rp6 || temSinalFinalidadeDefinida(texto)) {
    return {
      familia: 'rp6_finalidade',
      escopo: 'fora_do_escopo',
      fontePrimaria: PORTAL,
      fonteExecucao: TG_CONVENIOS,
      coletor: 'portal_transparencia',
      orientacao: 'RP6 com finalidade definida: coleta no Portal da Transparência; não usa Transferegov Especial.',
    }
  }

  // 7) Outras marcas conhecidas sem família clara
  if (/relator|comissao|bancada|rp\s*9/.test(texto)) {
    return {
      familia: 'outra',
      escopo: 'fora_do_escopo',
      fontePrimaria: PORTAL,
      fonteExecucao: `${SIOP} · ${TG_CONVENIOS}`,
      coletor: 'portal_transparencia',
      orientacao: 'Modalidade fora do Transferegov Especial. Coleta inicial no Portal da Transparência.',
    }
  }

  return {
    familia: 'nao_identificada',
    escopo: 'nao_identificada',
    fontePrimaria: PORTAL,
    fonteExecucao: 'A definir após identificar a modalidade',
    coletor: 'nenhum',
    orientacao: 'Não foi possível classificar RP/modalidade só com o cadastro. Não buscar no Transferegov Especial.',
  }
}

/** Atalho: só o escopo (TE Especial × demais). */
export function classificarEscopoModalidade(campos: CamposModalidade): EscopoModalidade {
  return roteamentoFontes(campos).escopo
}

/**
 * Situação exibida na Central: combina família/coletor com o resultado da ligação TE
 * ou da coleta no Portal. Fora de TE nunca vira “não encontrada” no Especial.
 */
export function situacaoAcompanhamento(
  roteamento: RoteamentoFontes,
  estadoLigacao: EstadoLigacaoUi,
  estadoPortal: EstadoPortalUi = 'nao_sincronizada',
): SituacaoAcompanhamento {
  // Fora do Transferegov Especial: o ZIP do Portal é a busca básica de vínculo.
  if (roteamento.escopo !== 'contemplada') {
    if (estadoPortal === 'encontrada') return 'portal_encontrada'
    if (estadoPortal === 'nao_encontrada') return 'portal_nao_encontrada'
    if (roteamento.escopo === 'nao_identificada') return 'modalidade_nao_identificada'
    if (familiaColetorPendente(roteamento.familia) || roteamento.coletor === 'siop') {
      return 'coletor_nao_implementado'
    }
    return 'fora_do_escopo'
  }

  if (estadoLigacao === 'nao_sincronizada') return 'sem_dados'
  if (estadoLigacao === 'nao_encontrada') return 'nao_encontrada'
  if (estadoLigacao === 'ligada') return 'ligada'
  if (estadoLigacao === 'provavel') return 'provavel'
  if (estadoLigacao === 'ambigua') return 'ambigua'
  if (estadoLigacao === 'confirmada') return 'confirmada'
  if (estadoLigacao === 'rejeitada') return 'rejeitada'
  return 'sem_dados'
}

export const ROTULO_SITUACAO_FIXO: Record<SituacaoAcompanhamento, string> = {
  fora_do_escopo: 'Aguardando Portal',
  modalidade_nao_identificada: 'Sem modalidade',
  coletor_nao_implementado: 'SIOP pendente',
  portal_encontrada: 'No Portal',
  portal_nao_encontrada: 'Sem match',
  sem_dados: 'Sem dados',
  nao_encontrada: 'Sem Especial',
  ligada: 'Ligada',
  provavel: 'Provável',
  ambigua: 'Ambígua',
  confirmada: 'Confirmada',
  rejeitada: 'Rejeitada',
}

/** Modalidades que este módulo sincroniza hoje no Transferegov Especial. */
export const MODALIDADES_CONTEMPLADAS_ATUAL = ['transferencia_especial_rp6'] as const
