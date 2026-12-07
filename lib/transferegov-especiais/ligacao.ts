import type { Ligacao, PlanoResumo } from '@/lib/transferegov-especiais/types'

/** Campos mínimos da nossa emenda usados na ligação. */
export type EmendaParaLigacao = {
  emenda: string
  exercicio: number | null
  municipio_beneficiario: string | null
  valor_indicado: number | null
  valor_empenhado: number | null
  valor_pago: number | null
}

const TOLERANCIA_VALOR = 1

function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/** Normaliza nome de município: sem acento, caixa baixa, sem "município de"/"prefeitura de". */
export function normalizarMunicipio(nome: string | null | undefined): string {
  return semAcento(nome ?? '')
    .toLowerCase()
    .replace(/\b(municipio|prefeitura municipal|prefeitura|pm)\s+(de|do|da)\s+/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "bela vista" casa com "bela vista do piaui"; "pedro ii" só casa com "pedro ii". */
export function municipiosIguais(nossa: string | null | undefined, plano: string | null | undefined): boolean {
  const a = normalizarMunicipio(nossa)
  const b = normalizarMunicipio(plano)
  if (!a || !b) return false
  if (a === b) return true
  const semUf = (s: string) => s.replace(/ do piaui$/, '')
  return semUf(a) === semUf(b)
}

/** Extrai o código de 8 dígitos da emenda (autor + sequencial), ex.: "43980007 - TE" -> "43980007". */
export function extrairCodigoEmenda(texto: string): string | null {
  const m = texto.match(/(?<!\d)(\d{8})(?!\d)/)
  return m ? m[1] : null
}

function codigoDoPlano(p: PlanoResumo): string | null {
  if (!p.codigoParlamentar || p.sequencial == null) return null
  return `${p.codigoParlamentar}${String(p.sequencial).padStart(4, '0')}`
}

function valoresDaEmenda(e: EmendaParaLigacao): number[] {
  return [e.valor_pago, e.valor_empenhado, e.valor_indicado].filter(
    (v): v is number => typeof v === 'number' && v > 0,
  )
}

function valorBate(e: EmendaParaLigacao, p: PlanoResumo): boolean {
  if (p.valor == null) return false
  const alvo = p.valor
  return valoresDaEmenda(e).some((v) => Math.abs(v - alvo) <= TOLERANCIA_VALOR)
}

/**
 * Liga uma emenda nossa a um plano de ação do Transferegov.
 * Exige município + valor (e ano, quando conhecido). O código da emenda só desempata/reforça,
 * porque o mesmo código pode se repetir em vários municípios (ex.: 202443980001).
 * Mais de um candidato sem desempate vira `ambigua` (revisão humana), nunca escolha silenciosa.
 */
export function ligarEmenda(emenda: EmendaParaLigacao, planos: PlanoResumo[]): Ligacao {
  const doAno = planos.filter((p) => emenda.exercicio == null || p.anoEmenda === emenda.exercicio)
  const doMunicipio = doAno.filter((p) => municipiosIguais(emenda.municipio_beneficiario, p.beneficiario))
  const candidatos = doMunicipio.filter((p) => valorBate(emenda, p))

  if (candidatos.length === 0) {
    return {
      estado: 'nao_encontrada',
      planoId: null,
      criterios: [],
      candidatos: doMunicipio,
      motivo: doMunicipio.length
        ? 'Há plano(s) no município e ano, mas nenhum com o mesmo valor.'
        : 'Nenhum plano do parlamentar para este município e ano no Transferegov.',
    }
  }

  const codigo = extrairCodigoEmenda(emenda.emenda)
  const comCodigo = codigo ? candidatos.filter((p) => codigoDoPlano(p) === codigo) : []
  const escolhidos = comCodigo.length > 0 ? comCodigo : candidatos

  if (escolhidos.length > 1) {
    return {
      estado: 'ambigua',
      planoId: null,
      criterios: ['municipio', 'valor'],
      candidatos: escolhidos,
      motivo: `${escolhidos.length} planos com o mesmo município e valor. Confirme manualmente.`,
    }
  }

  const plano = escolhidos[0]
  const codigoBate = codigo != null && codigoDoPlano(plano) === codigo
  return {
    estado: codigoBate ? 'ligada' : 'provavel',
    planoId: plano.idPlanoAcao,
    criterios: [...(codigoBate ? (['codigo'] as const) : []), 'municipio', 'valor', 'ano'],
    candidatos: escolhidos,
    motivo: codigoBate
      ? 'Código da emenda, município e valor conferem.'
      : 'Município e valor conferem, mas o código da emenda não confirma. Vale revisar.',
  }
}
