import { normalizarMunicipio } from '@/lib/transferegov-especiais/ligacao'
import type { FichaBruta } from '@/lib/transferegov-especiais/types'

/**
 * Candidatos de contrato/licitação (PNCP) e de obra (Obrasgov) para uma emenda.
 * Tudo aqui é CANDIDATO: só vira evidência depois de revisão humana.
 * O valor é indicador de compatibilidade, nunca condição: uma obra pode somar várias emendas e
 * recursos próprios, e uma emenda pode financiar vários contratos.
 */

export type FonteCandidato = 'pncp' | 'obrasgov'
export type TipoCandidato = 'contrato' | 'licitacao' | 'obra' | 'outro'

export type ReferenciaEmenda = {
  valor: number | null
  objeto: string
  cnpj: string | null
  municipio: string | null
  /** Código da emenda no formato do Transferegov, ex.: "202543980007". */
  codigoEmenda: string | null
  /** AAAA-MM-DD do primeiro empenho. */
  dataInicio: string | null
  /** AAAA-MM-DD do fim de execução declarado no plano de trabalho. */
  dataFimExecucao: string | null
}

export type CriterioFinanceiro = 'exato' | 'proximo' | 'plausivel' | 'atipico' | 'indisponivel'
export type CriterioTemporal = 'compativel' | 'incompativel' | 'indisponivel'
export type CriterioOrigem = 'compativel' | 'divergente' | 'desconhecida'

export type CriteriosCandidato = {
  natureza: { emenda: string[]; candidato: string[]; emComum: string[] }
  acoes: { emenda: AcaoObjeto[]; candidato: AcaoObjeto[] }
  palavrasEmComum: string[]
  localidadesEmComum: string[]
  origem: CriterioOrigem
  origemIndicios: string[]
  temporal: CriterioTemporal
  financeiro: CriterioFinanceiro
  executorConfere: boolean
}

export type Candidato = {
  fonte: FonteCandidato
  /** Identificador estável na fonte (usado na revisão humana e no upsert). */
  id: string
  tipo: TipoCandidato
  titulo: string
  descricao: string
  valor: number | null
  /** AAAA-MM-DD */
  data: string | null
  situacao: string | null
  url: string | null
  pontuacao: number
  nivel: 'forte' | 'media' | 'fraca'
  criterios: CriteriosCandidato
}

export type MotivoDescarte = 'natureza_incompativel' | 'objeto_sem_relacao' | 'pontuacao_baixa'

export type ResultadoCandidatos = {
  fonte: FonteCandidato
  /** Quantos documentos/projetos foram examinados. */
  examinados: number
  /** `true` se parte da consulta falhou: ausência de candidatos NÃO vale como "não encontrado". */
  incompleto: boolean
  falhas: string[]
  candidatos: Candidato[]
  descartados: Record<MotivoDescarte, number>
  geradoEm: string
}

/* --------------------------- texto --------------------------- */

const PALAVRAS_GENERICAS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'para', 'por', 'com', 'sem', 'sob', 'entre',
  'municipio', 'municipal', 'municipai', 'prefeitura', 'piaui', 'estado', 'zona', 'rural', 'urbana', 'urbano',
  'localidade', 'trecho', 'servico', 'obra', 'execucao', 'contratacao', 'empresa', 'especializada', 'objeto',
  'referente', 'atender', 'necessidade', 'secretaria', 'etapa', 'meta', 'unidade', 'aquisicao', 'registro',
  'preco', 'eventual', 'futura', 'prestacao', 'conforme', 'termo', 'referencia', 'edital', 'sede', 'povoado',
  'comunidade', 'diversa', 'demai', 'atraves', 'visando', 'destinado', 'destinada', 'contratada', 'total',
])

function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function normalizarTexto(s: string): string {
  return semAcento(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Raiz simples para tolerar plural/gênero ("estradas"/"estrada", "vicinais"/"vicinal"). */
function raiz(p: string): string {
  if (p.endsWith('ais')) return `${p.slice(0, -3)}al`
  if (p.endsWith('oes')) return `${p.slice(0, -3)}ao`
  if (p.endsWith('s') && p.length > 4) return p.slice(0, -1)
  return p
}

/** Palavras significativas (≥ 4 letras, sem termos genéricos nem o nome do município). */
export function palavrasDoObjeto(texto: string, municipio: string | null): string[] {
  const nomeMun = new Set(normalizarMunicipio(municipio).split(' ').filter(Boolean))
  const brutas = normalizarTexto(texto)
    .split(' ')
    .filter((p) => p.length >= 4 && !nomeMun.has(p) && !/^\d+$/.test(p))
    .map(raiz)
    .filter((p) => !PALAVRAS_GENERICAS.has(p))
  return Array.from(new Set(brutas))
}

/* ------------------------- natureza -------------------------- */

/** Natureza/finalidade do objeto. Cada categoria tem padrões sobre o texto normalizado. */
const NATUREZAS: Record<string, RegExp> = {
  estrada_vicinal: /\b(estradas? vicina\w*|vicina(l|is)|cascalh\w*|terraplan\w*|terraplen\w*|patrolament\w*|passagem molhada|bueiro\w*)\b/,
  pavimentacao: /\b(paviment\w*|calcament\w*|asfalt\w*|recapeament\w*|paralelepiped\w*|meio fio|drenagem)\b/,
  educacao: /\b(escola\w*|creche\w*|unidade escolar|ensino|educa\w*|sala de aula)\b/,
  saude: /\b(saude|ubs|posto de saude|hospital\w*|unidade basica|policlinica|ambulancia)\b/,
  esporte: /\b(quadra\w*|poliesportiv\w*|ginasio\w*|campo de futebol|society|arena\w*|espaco esportivo|estadio)\b/,
  agua: /\b(poco\w*|artesian\w*|abastecimento de agua|adutora\w*|caixa d agua|cisterna\w*|sistema de agua|dessaliniz\w*)\b/,
  saneamento: /\b(saneament\w*|esgot\w*|melhorias sanitarias|residuos solidos)\b/,
  habitacao: /\b(habitac\w*|unidades habitacionais|moradia\w*|melhorias habitacionais)\b/,
  edificacao_publica: /\b(predio\w* publico\w*|sede da prefeitura|mercado publico|mercado municipal|praca\w*|cemiterio\w*|centro de convivencia|auditorio)\b/,
  iluminacao: /\b(iluminac\w*|luminaria\w*|led)\b/,
  equipamento: /\b(equipament\w*|maquina\w*|trator\w*|retroescavadeira|caminhao|veiculo\w* novo\w*|implement\w* agricola\w*)\b/,
}

/** Naturezas que, sozinhas, não dizem a finalidade do objeto. */
const NATUREZAS_GENERICAS = new Set(['equipamento'])

/**
 * Naturezas que não combinam com emenda de investimento em obra/equipamento.
 * Candidato que só tem uma destas naturezas é descartado (ex.: show artístico que cita "quadra").
 */
const NATUREZAS_EXCLUDENTES: Record<string, RegExp> = {
  evento_show: /\b(show\w*|apresentac\w* artistic\w*|banda\w*|atracao\w* artistic\w*|festival|festa\w*|carnaval|reveillon|aniversario do municipio|evento\w* festiv\w*|sonorizac\w*|palco\w*)\b/,
  alimentacao: /\b(generos alimenticios|merenda|alimentac\w* escolar|refeic\w*|lanche\w*|kit\w* alimentac\w*)\b/,
  consumo: /\b(combustive\w*|pneu\w*|material de expediente|material de limpeza|higiene|papelaria|medicament\w*|insumos|fardamento\w*)\b/,
  servico_continuo: /\b(locac\w* de veicul\w*|transporte escolar|assessoria|consultoria contabil|coleta de lixo|limpeza urbana|software|sistema de gestao|publicidade)\b/,
}

/** Tipo de ação do objeto: obra de engenharia ou aquisição de bens. Serviço comum não entra. */
export type AcaoObjeto = 'obra' | 'aquisicao'

const ACAO_OBRA =
  /\b(constru\w*|reforma\w*|amplia\w*|paviment\w*|calcament\w*|recupera\w*|perfura\w*|terraplan\w*|terraplen\w*|cascalh\w*|recapea\w*|edifica\w*|obras?|servicos? de engenharia|empresa de engenharia|manutenc\w* de estradas?)\b/
const ACAO_AQUISICAO = /\b(aquisic\w*|fornecimento|compra\w*)\b/

export function acoesDoTexto(texto: string): AcaoObjeto[] {
  const t = normalizarTexto(texto).replace(/\bmao de obra\b/g, ' ')
  const acoes: AcaoObjeto[] = []
  if (ACAO_OBRA.test(t)) acoes.push('obra')
  if (ACAO_AQUISICAO.test(t)) acoes.push('aquisicao')
  return acoes
}

export function naturezasDoTexto(texto: string): string[] {
  const t = normalizarTexto(texto)
  return Object.entries(NATUREZAS)
    .filter(([, re]) => re.test(t))
    .map(([k]) => k)
}

export function naturezasExcludentes(texto: string): string[] {
  const t = normalizarTexto(texto)
  return Object.entries(NATUREZAS_EXCLUDENTES)
    .filter(([, re]) => re.test(t))
    .map(([k]) => k)
}

/* ------------------------ localização ------------------------ */

const MARCADORES_LOCAL = /\b(?:localidades?|povoados?|comunidades?|assentamentos?|bairros?|trechos?)\s*:?\s+((?:[a-z0-9]+(?:\s+(?:d[aoe]s?|e|a))?\s*){1,4})/g

function semConectores(t: string): string {
  return t.replace(/\b(d[aoe]s?|a|o|na|no)\b/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Extrai nomes de localidades citadas ("localidade Cruz", "povoado Santana - Piedade"). */
export function localidadesDoTexto(texto: string, municipio: string | null): string[] {
  const t = normalizarTexto(texto.replace(/[-–/]/g, ' e '))
  const nomeMun = normalizarMunicipio(municipio)
  const achados = new Set<string>()
  for (const m of Array.from(t.matchAll(MARCADORES_LOCAL))) {
    for (const parte of m[1].split(/\s+e\s+/)) {
      const nome = semConectores(
        parte
          .replace(/\b(zona|rural|urbana|municipio|localidade|povoado|comunidade)\b/g, ' ')
          .replace(/\b\d+\s*km\b|\bkm\b|\d+/g, ' '),
      )
      if (nome.length >= 3 && nome !== nomeMun && !PALAVRAS_GENERICAS.has(nome)) achados.add(nome)
    }
  }
  return Array.from(achados)
}

/* -------------------------- origem --------------------------- */

const INDICIOS_COMPATIVEIS = /\b(emenda\w* parlamentar\w*|emenda individual|transferencia\w* especia\w*|emenda pix)\b/
const INDICIOS_DIVERGENTES = /\b(convenio\s*(?:n[a-z]{0,2}\.?\s*)?\d{4,}|convenio\s*n|contrato de repasse|termo de compromisso|fnde|pac\s*\d?|funasa|codevasf|caixa economica|recursos? propri\w*|tesouro municipal|bndes|novo pac)\b/

export function avaliarOrigem(texto: string, codigoEmenda: string | null): { origem: CriterioOrigem; indicios: string[] } {
  const t = normalizarTexto(texto)
  const indicios: string[] = []
  if (codigoEmenda && t.includes(codigoEmenda)) indicios.push(`cita o código da emenda ${codigoEmenda}`)
  const comp = t.match(INDICIOS_COMPATIVEIS)
  if (comp) indicios.push(`cita "${comp[0]}"`)
  const div = t.match(INDICIOS_DIVERGENTES)
  if (div) indicios.push(`cita outra origem: "${div[0]}"`)
  if (indicios.some((i) => i.startsWith('cita o código') || i.startsWith('cita "'))) return { origem: 'compativel', indicios }
  if (div) return { origem: 'divergente', indicios }
  return { origem: 'desconhecida', indicios }
}

/* ---------------------- tempo e dinheiro --------------------- */

const MS_DIA = 86_400_000
/** Licitação pode anteceder o empenho; mais do que isto torna o candidato improvável. */
const FOLGA_DIAS_ANTES = 365
/** Depois do fim de execução declarado ainda pode haver contrato/aditivo. */
const FOLGA_DIAS_DEPOIS_FIM = 365

function dias(deIso: string, ateIso: string): number | null {
  const a = Date.parse(deIso.slice(0, 10))
  const b = Date.parse(ateIso.slice(0, 10))
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.floor((b - a) / MS_DIA)
}

export function avaliarTemporal(ref: ReferenciaEmenda, data: string | null): CriterioTemporal {
  if (!ref.dataInicio || !data) return 'indisponivel'
  const desdeInicio = dias(ref.dataInicio, data)
  if (desdeInicio == null) return 'indisponivel'
  if (desdeInicio < -FOLGA_DIAS_ANTES) return 'incompativel'
  if (ref.dataFimExecucao) {
    const depoisFim = dias(ref.dataFimExecucao, data)
    if (depoisFim != null && depoisFim > FOLGA_DIAS_DEPOIS_FIM) return 'incompativel'
  }
  return 'compativel'
}

export function avaliarFinanceiro(referencia: number | null, candidato: number | null): CriterioFinanceiro {
  if (referencia == null || referencia <= 0 || candidato == null || candidato <= 0) return 'indisponivel'
  const dif = Math.abs(referencia - candidato)
  if (dif <= 1) return 'exato'
  if (dif / referencia <= 0.1) return 'proximo'
  const razao = candidato / referencia
  // Faixa plausível: emenda dividida em alguns contratos, ou obra que soma outras fontes.
  if (razao >= 0.2 && razao <= 5) return 'plausivel'
  return 'atipico'
}

/* ------------------------- pontuação ------------------------- */

const PESOS = {
  naturezaEmComum: 25,
  naturezaGenerica: 10,
  palavraEmComum: 3,
  palavrasMax: 15,
  localidade: 15,
  origemCompativel: 20,
  origemDivergente: -15,
  temporalCompativel: 10,
  temporalIncompativel: -20,
  financeiro: { exato: 15, proximo: 10, plausivel: 4, atipico: 0, indisponivel: 0 } as Record<CriterioFinanceiro, number>,
  executor: 10,
  acaoIndefinida: -12,
}

export const LIMIAR_NIVEL = { forte: 65, media: 40, fraca: 25 } as const

export type BaseCandidato = Pick<Candidato, 'fonte' | 'id' | 'tipo' | 'titulo' | 'descricao' | 'valor' | 'data' | 'situacao' | 'url'>

export type AvaliacaoCandidato = { candidato: Candidato } | { descarte: MotivoDescarte }

/**
 * Pontua um registro externo como candidato da emenda. Nunca produz confirmação.
 * Descarta: natureza excludente sem natureza de obra em comum; objeto sem relação; pontuação baixa.
 */
export function avaliarCandidato(
  ref: ReferenciaEmenda,
  base: BaseCandidato,
  textoCandidato: string,
  opcoes: { executorConfere: boolean; textoOrigem?: string },
): AvaliacaoCandidato {
  const natEmenda = naturezasDoTexto(ref.objeto)
  const natCand = naturezasDoTexto(textoCandidato)
  const natComum = natEmenda.filter((n) => natCand.includes(n))
  const excludentes = naturezasExcludentes(textoCandidato)

  const acoesEmenda = acoesDoTexto(ref.objeto)
  const acoesCand = acoesDoTexto(textoCandidato)
  const acaoConfere = acoesCand.some((a) => acoesEmenda.includes(a))

  if (excludentes.length > 0 && natComum.length === 0) return { descarte: 'natureza_incompativel' }
  // Natureza dominante do candidato é excludente (ex.: show com estrutura numa quadra).
  if (excludentes.includes('evento_show')) return { descarte: 'natureza_incompativel' }
  // Merenda "escolar", material de consumo etc. só passam se o candidato for obra.
  if (excludentes.length > 0 && !acoesCand.includes('obra')) return { descarte: 'natureza_incompativel' }
  // Emenda de obra x fornecimento de material (e vice-versa): mesmo tema, ação diferente.
  if (acoesEmenda.length > 0 && acoesCand.length > 0 && !acaoConfere) return { descarte: 'natureza_incompativel' }
  // Só a natureza genérica em comum ("equipamentos") e o candidato tem finalidade específica
  // que a emenda não tem (ex.: equipamentos de saúde x equipamentos para poços).
  const natComumEspecifica = natComum.filter((n) => !NATUREZAS_GENERICAS.has(n))
  const natCandEspecifica = natCand.filter((n) => !NATUREZAS_GENERICAS.has(n))
  if (natComum.length > 0 && natComumEspecifica.length === 0 && natCandEspecifica.some((n) => !natEmenda.includes(n))) {
    return { descarte: 'natureza_incompativel' }
  }

  const palavrasEmenda = palavrasDoObjeto(ref.objeto, ref.municipio)
  const palavrasCand = new Set(palavrasDoObjeto(textoCandidato, ref.municipio))
  const palavrasEmComum = palavrasEmenda.filter((p) => palavrasCand.has(p))

  if (natComum.length === 0 && palavrasEmComum.length < 2) return { descarte: 'objeto_sem_relacao' }

  const locEmenda = localidadesDoTexto(ref.objeto, ref.municipio)
  const locCand = new Set(localidadesDoTexto(textoCandidato, ref.municipio))
  const textoCandNorm = semConectores(normalizarTexto(textoCandidato))
  const localidadesEmComum = locEmenda.filter((l) => locCand.has(l) || new RegExp(`\\b${l}\\b`).test(textoCandNorm))

  const { origem, indicios } = avaliarOrigem(opcoes.textoOrigem ?? textoCandidato, ref.codigoEmenda)
  const temporal = avaliarTemporal(ref, base.data)
  const financeiro = avaliarFinanceiro(ref.valor, base.valor)

  let pontos = 0
  if (natComumEspecifica.length > 0) pontos += PESOS.naturezaEmComum
  else if (natComum.length > 0) pontos += PESOS.naturezaGenerica
  // Candidato sem ação identificável (ex.: "solução educacional") pesa menos.
  if (acoesEmenda.length > 0 && acoesCand.length === 0) pontos += PESOS.acaoIndefinida
  pontos += Math.min(PESOS.palavrasMax, palavrasEmComum.length * PESOS.palavraEmComum)
  if (localidadesEmComum.length > 0) pontos += PESOS.localidade
  if (origem === 'compativel') pontos += PESOS.origemCompativel
  if (origem === 'divergente') pontos += PESOS.origemDivergente
  if (temporal === 'compativel') pontos += PESOS.temporalCompativel
  if (temporal === 'incompativel') pontos += PESOS.temporalIncompativel
  pontos += PESOS.financeiro[financeiro]
  if (opcoes.executorConfere) pontos += PESOS.executor
  const pontuacao = Math.max(0, Math.min(100, pontos))

  if (pontuacao < LIMIAR_NIVEL.fraca) return { descarte: 'pontuacao_baixa' }

  // "Forte" exige natureza em comum, tempo não incompatível e um sinal específico além do tema.
  const sinalEspecifico =
    localidadesEmComum.length > 0 || origem === 'compativel' || financeiro === 'exato' || financeiro === 'proximo'
  const nivel: Candidato['nivel'] =
    pontuacao >= LIMIAR_NIVEL.forte && natComumEspecifica.length > 0 && temporal !== 'incompativel' && sinalEspecifico
      ? 'forte'
      : pontuacao >= LIMIAR_NIVEL.media
        ? 'media'
        : 'fraca'

  return {
    candidato: {
      ...base,
      pontuacao,
      nivel,
      criterios: {
        natureza: { emenda: natEmenda, candidato: natCand, emComum: natComum },
        acoes: { emenda: acoesEmenda, candidato: acoesCand },
        palavrasEmComum,
        localidadesEmComum,
        origem,
        origemIndicios: indicios,
        temporal,
        financeiro,
        executorConfere: opcoes.executorConfere,
      },
    },
  }
}

export function ordenarCandidatos(lista: Candidato[]): Candidato[] {
  return [...lista].sort((a, b) => b.pontuacao - a.pontuacao || (b.data ?? '').localeCompare(a.data ?? ''))
}

export function descartesVazios(): Record<MotivoDescarte, number> {
  return { natureza_incompativel: 0, objeto_sem_relacao: 0, pontuacao_baixa: 0 }
}

/** Monta a referência a partir da cadeia já coletada do Transferegov. */
export function referenciaDaFichaBruta(bruta: FichaBruta): ReferenciaEmenda | null {
  if (!bruta.plano.ok || bruta.plano.dados.length === 0) return null
  const plano = bruta.plano.dados[0]
  const executores = bruta.executores.ok ? bruta.executores.dados : []
  const metas = bruta.metas.ok ? bruta.metas.dados : []
  const empenhos = bruta.empenhos.ok ? bruta.empenhos.dados : []
  const pt = bruta.planosTrabalho.ok ? bruta.planosTrabalho.dados[0] : undefined
  const objeto = [...executores.map((e) => e.objeto_executor ?? ''), ...metas.map((m) => m.desc_meta ?? '')].join(' ')
  const datas = empenhos
    .map((e) => e.data_emissao_empenho)
    .filter((d): d is string => !!d)
    .sort()
  return {
    valor: (plano.valor_investimento_plano_acao ?? 0) + (plano.valor_custeio_plano_acao ?? 0),
    objeto,
    cnpj: plano.cnpj_beneficiario_plano_acao,
    municipio: plano.nome_beneficiario_plano_acao,
    codigoEmenda: plano.numero_emenda_parlamentar_plano_acao,
    dataInicio: datas[0] ?? null,
    dataFimExecucao: pt?.data_fim_execucao_plano_trabalho?.slice(0, 10) ?? null,
  }
}
