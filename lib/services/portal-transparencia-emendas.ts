/**
 * Cliente do Portal da Transparência (CGU) — API REST de emendas.
 * Documentação: api.portaldatransparencia.gov.br (header chave-api-dados).
 * Chave: PORTAL_TRANSPARENCIA_API_KEY (cadastro gratuito no portal).
 */

import { getJsonComRetry, loggerConsole, type Logger } from '@/lib/services/http-retry'
import { extrairCodigoEmenda, municipiosIguais } from '@/lib/transferegov-especiais/ligacao'
import { PARLAMENTAR_FILTRO } from '@/lib/transferegov-especiais/types'

const BASE = 'https://api.portaldatransparencia.gov.br/api-de-dados'
/** Centavos / arredondamento de cadastro (ex.: 499999 × 499998,49). */
const TOLERANCIA_VALOR = 2
/** Folga relativa para fatias municipais vs valor do Portal. */
const TOLERANCIA_RELATIVA = 0.01

export type EmendaPortalCgu = {
  codigoEmenda: string
  ano: number | null
  autor: string | null
  nomeAutor: string | null
  tipoEmenda: string | null
  localidadeDoGasto: string | null
  municipio: string | null
  uf: string | null
  funcao: string | null
  valorEmpenhado: number | null
  valorLiquidado: number | null
  valorPago: number | null
  /** por_favorecido | resumo_emenda | plano_te */
  origem?: string | null
  /** Campos brutos úteis para handoff futuro (parceria / convênio). */
  bruto: Record<string, unknown>
}

export type EmendaParaPortal = {
  id: string
  emenda: string
  exercicio: number | null
  municipio_beneficiario: string | null
  valor_indicado: number | null
  valor_empenhado: number | null
  valor_pago: number | null
  /** Texto extra para achar código (bloco, objeto, empenho…). */
  textoCodigo?: string | null
}

export type ResultadoPortalEmenda = {
  estado: 'encontrada' | 'nao_encontrada' | 'chave_ausente' | 'erro'
  motivo: string
  consultas: EmendaPortalCgu[]
  consultadoEm: string
}

function chaveApi(): string | null {
  const k = process.env.PORTAL_TRANSPARENCIA_API_KEY?.trim()
  return k || null
}

function dinheiro(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim()) {
    const n = Number(v.replace(/\./g, '').replace(',', '.'))
    return Number.isFinite(n) ? n : null
  }
  return null
}

function texto(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s || null
}

function numero(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim())
  return null
}

/** Normaliza um item da API REST (campos variam levemente entre versões). */
export function normalizarEmendaPortal(raw: Record<string, unknown>): EmendaPortalCgu {
  const codigo =
    texto(raw.codigoEmenda) ??
    texto(raw.codigo) ??
    texto(raw.codigo_emenda) ??
    ''
  const localidade = texto(raw.localidadeDoGasto) ?? texto(raw.localidade) ?? null
  const municipio = texto(raw.municipio) ?? localidade
  return {
    codigoEmenda: codigo,
    ano: numero(raw.ano) ?? numero(raw.anoEmenda),
    autor: texto(raw.autor) ?? texto(raw.nomeAutor),
    nomeAutor: texto(raw.nomeAutor) ?? texto(raw.autor),
    tipoEmenda: texto(raw.tipoEmenda) ?? texto(raw.tipo),
    localidadeDoGasto: localidade,
    municipio,
    uf: texto(raw.uf) ?? texto(raw.siglaUfBeneficiario),
    funcao: texto(raw.funcao) ?? texto(raw.nomeFuncao),
    valorEmpenhado: dinheiro(raw.valorEmpenhado),
    valorLiquidado: dinheiro(raw.valorLiquidado),
    valorPago: dinheiro(raw.valorPago),
    bruto: raw,
  }
}

function valoresDaEmenda(e: EmendaParaPortal): number[] {
  return [e.valor_pago, e.valor_empenhado, e.valor_indicado].filter(
    (v): v is number => typeof v === 'number' && v > 0,
  )
}

function valorBate(e: EmendaParaPortal, p: EmendaPortalCgu): boolean {
  const candidatos = [p.valorPago, p.valorEmpenhado, p.valorLiquidado].filter(
    (v): v is number => typeof v === 'number' && v > 0,
  )
  if (candidatos.length === 0) return false
  return valoresDaEmenda(e).some((v) =>
    candidatos.some((c) => {
      const diff = Math.abs(v - c)
      if (diff <= TOLERANCIA_VALOR) return true
      const base = Math.max(v, c)
      return base > 0 && diff / base <= TOLERANCIA_RELATIVA
    }),
  )
}

function municipioUtil(p: EmendaPortalCgu): boolean {
  const m = (p.municipio || p.localidadeDoGasto || '').trim().toLowerCase()
  if (!m) return false
  return !['múltiplo', 'multiplo', 'sem informação', 'sem informacao', 'nacional'].includes(m)
}

function mesmoMunicipio(emenda: EmendaParaPortal, p: EmendaPortalCgu): boolean {
  return (
    municipiosIguais(emenda.municipio_beneficiario, p.municipio) ||
    municipiosIguais(emenda.municipio_beneficiario, p.localidadeDoGasto)
  )
}

function extrairCodigoCadastro(emenda: EmendaParaPortal): string | null {
  return (
    extrairCodigoEmenda(emenda.emenda) ||
    extrairCodigoEmenda(emenda.textoCodigo ?? '') ||
    extrairCodigoEmenda(emenda.municipio_beneficiario ?? '')
  )
}

/**
 * Casa linha do cadastro com dados do Portal da Transparência.
 *
 * O site lista ~N emendas do autor (código). O cadastro tem muitas linhas
 * (município/órgão). Por isso o match não exige município quando o valor casa
 * com o resumo da emenda (ex.: PRF ≈ 499998,49).
 */
export function casarEmendaComPortal(emenda: EmendaParaPortal, lista: EmendaPortalCgu[]): EmendaPortalCgu[] {
  const codigo = extrairCodigoCadastro(emenda)
  const doAno = (xs: EmendaPortalCgu[]) =>
    xs.filter((p) => emenda.exercicio == null || p.ano == null || p.ano === emenda.exercicio)

  // 1) Código oficial no cadastro → emenda do Portal (como o filtro por autor no site)
  if (codigo) {
    const porCodigo = doAno(
      lista.filter((p) => {
        const c = (p.codigoEmenda || '').replace(/\D/g, '')
        return c.endsWith(codigo) || c.includes(codigo)
      }),
    )
    if (porCodigo.length === 0) {
      /* cai nos passos seguintes */
    } else {
      const comMun = porCodigo.filter((p) => municipioUtil(p) && mesmoMunicipio(emenda, p))
      if (comMun.length > 0) {
        const comValor = comMun.filter((p) => valorBate(emenda, p))
        return comValor.length > 0 ? comValor : comMun
      }
      // Prefere a linha-resumo da emenda (é o que o site lista)
      const resumo = porCodigo.filter((p) => p.origem === 'resumo_emenda' || !municipioUtil(p))
      return resumo.length > 0 ? resumo : porCodigo
    }
  }

  // 2) Município + valor (PorFavorecido / plano TE)
  const doMunicipio = doAno(lista).filter((p) => municipioUtil(p) && mesmoMunicipio(emenda, p))
  const munValor = doMunicipio.filter((p) => valorBate(emenda, p))
  if (munValor.length > 0) return munValor

  // 3) Só valor + ano no resumo da emenda (órgãos: PRF, PF, secretarias…)
  //    Exige match único no ano para não amarrar todo R$ 500 mil na mesma emenda.
  const resumos = doAno(lista).filter((p) => p.origem === 'resumo_emenda' || !municipioUtil(p))
  const porValorResumo = resumos.filter((p) => valorBate(emenda, p))
  if (porValorResumo.length === 1) return porValorResumo
  if (porValorResumo.length > 1) {
    const codigos = new Set(porValorResumo.map((p) => p.codigoEmenda))
    if (codigos.size === 1) return porValorResumo
  }

  // 4) Município no ano (recebeu algo do autor) — vínculo fraco, só se houver uma linha
  if (doMunicipio.length === 1) return doMunicipio

  return []
}

async function listarPagina(
  ano: number,
  pagina: number,
  log: Logger,
): Promise<{ ok: true; dados: EmendaPortalCgu[] } | { ok: false; erro: string }> {
  const key = chaveApi()
  if (!key) return { ok: false, erro: 'PORTAL_TRANSPARENCIA_API_KEY ausente' }

  const params = new URLSearchParams({
    ano: String(ano),
    nomeAutor: PARLAMENTAR_FILTRO,
    pagina: String(pagina),
  })
  const r = await getJsonComRetry(`${BASE}/emendas?${params}`, {
    rotulo: `portal emendas ${ano} p${pagina}`,
    log,
    tentativas: 3,
    headers: { 'chave-api-dados': key },
  })
  if (!r.ok) return { ok: false, erro: r.erro }
  if (!Array.isArray(r.json)) return { ok: false, erro: 'resposta não é lista' }
  return {
    ok: true,
    dados: (r.json as Record<string, unknown>[]).map(normalizarEmendaPortal),
  }
}

/**
 * Lista emendas do parlamentar no Portal para um exercício (até `maxPaginas`).
 */
export async function listarEmendasPortalPorAno(
  ano: number,
  log: Logger = loggerConsole,
  maxPaginas = 20,
): Promise<{ ok: true; dados: EmendaPortalCgu[] } | { ok: false; erro: string }> {
  if (!chaveApi()) return { ok: false, erro: 'PORTAL_TRANSPARENCIA_API_KEY ausente' }

  const todos: EmendaPortalCgu[] = []
  for (let pagina = 1; pagina <= maxPaginas; pagina++) {
    const r = await listarPagina(ano, pagina, log)
    if (!r.ok) {
      if (todos.length > 0) {
        log('aviso', `portal ${ano}: parou na página ${pagina} (${r.erro}); usando ${todos.length} já obtidos`)
        break
      }
      return r
    }
    if (r.dados.length === 0) break
    todos.push(...r.dados)
    if (r.dados.length < 15) break // página típica do Portal
  }
  return { ok: true, dados: todos }
}

export function resultadoPortalSemChave(): ResultadoPortalEmenda {
  return {
    estado: 'chave_ausente',
    motivo: 'Defina PORTAL_TRANSPARENCIA_API_KEY (cadastro em portaldatransparencia.gov.br/api-de-dados).',
    consultas: [],
    consultadoEm: new Date().toISOString(),
  }
}

function municipioDeFavorecido(favorecido: string | null | undefined): string | null {
  const s = (favorecido ?? '').trim()
  if (!s) return null
  const m = s.match(/^(munic[ií]pio\s+de\s+)(.+)$/i)
  return (m ? m[2] : s).trim() || null
}

/**
 * Documentos relacionados da emenda (empenho/liquidação/pagamento por favorecido).
 * É o mesmo detalhe da ficha no site do Portal — município + valor.
 * GET /api-de-dados/emendas/documentos/{codigoEmenda}
 */
export async function listarDocumentosEmenda(
  codigoEmenda: string,
  log: Logger = loggerConsole,
): Promise<{ ok: true; dados: EmendaPortalCgu[] } | { ok: false; erro: string }> {
  const key = chaveApi()
  if (!key) return { ok: false, erro: 'PORTAL_TRANSPARENCIA_API_KEY ausente' }
  const codigo = codigoEmenda.replace(/\D/g, '')
  if (codigo.length < 8) return { ok: false, erro: 'código de emenda inválido' }

  const r = await getJsonComRetry(`${BASE}/emendas/documentos/${codigo}`, {
    rotulo: `portal documentos ${codigo}`,
    log,
    tentativas: 3,
    headers: { 'chave-api-dados': key },
  })
  if (!r.ok) return { ok: false, erro: r.erro }
  if (!Array.isArray(r.json)) return { ok: false, erro: 'resposta não é lista' }

  const ano = codigo.length >= 4 ? Number(codigo.slice(0, 4)) : null
  const dados: EmendaPortalCgu[] = []
  for (const raw of r.json as Record<string, unknown>[]) {
    const fase = String(raw.fase ?? raw.faseDocumento ?? '').toUpperCase()
    // Empenho é o que a ficha do Portal mostra como destino municipal principal.
    if (fase && !fase.includes('EMPENHO') && !fase.includes('PAGAMENTO') && !fase.includes('LIQUID')) {
      continue
    }
    const favorecido = texto(raw.nomeFavorecido) ?? texto(raw.favorecido) ?? texto(raw.nomePessoa)
    const mun = municipioDeFavorecido(favorecido)
    const valor = dinheiro(raw.valorDocumento) ?? dinheiro(raw.valor) ?? dinheiro(raw.valorAmount)
    dados.push({
      codigoEmenda: codigo.length === 12 ? codigo : codigoEmenda,
      ano: Number.isFinite(ano) ? ano : null,
      autor: null,
      nomeAutor: null,
      tipoEmenda: null,
      localidadeDoGasto: mun,
      municipio: mun,
      uf: texto(raw.ufFavorecido) ?? texto(raw.uf),
      funcao: fase || null,
      valorEmpenhado: fase.includes('EMPENHO') ? valor : null,
      valorLiquidado: fase.includes('LIQUID') ? valor : null,
      valorPago: fase.includes('PAGAMENTO') || fase.includes('PAGO') ? valor : valor,
      origem: 'documento',
      bruto: raw,
    })
  }
  return { ok: true, dados }
}

/** Enriquece a lista do ZIP com documentos relacionados (quando a chave API existir). */
export async function enriquecerComDocumentos(
  linhas: EmendaPortalCgu[],
  log: Logger = loggerConsole,
  maxCodigos = 30,
): Promise<EmendaPortalCgu[]> {
  if (!chaveApi()) return linhas
  const codigos = [
    ...new Set(
      linhas
        .filter((l) => l.origem === 'resumo_emenda' || !l.origem)
        .map((l) => l.codigoEmenda)
        .filter(Boolean),
    ),
  ].slice(0, maxCodigos)

  const extra: EmendaPortalCgu[] = []
  for (const codigo of codigos) {
    const r = await listarDocumentosEmenda(codigo, log)
    if (!r.ok) {
      log('aviso', `documentos ${codigo}: ${r.erro}`)
      continue
    }
    extra.push(...r.dados)
    log('info', `documentos ${codigo}: ${r.dados.length} linha(s)`)
  }
  return extra.length > 0 ? [...linhas, ...extra] : linhas
}

export function montarResultadoPortal(
  emenda: EmendaParaPortal,
  listaAno: EmendaPortalCgu[],
): ResultadoPortalEmenda {
  const consultas = casarEmendaComPortal(emenda, listaAno)
  return {
    estado: consultas.length > 0 ? 'encontrada' : 'nao_encontrada',
    motivo:
      consultas.length > 0
        ? `${consultas.length} registro(s) no Portal (município + valor${emenda.exercicio ? ` + ${emenda.exercicio}` : ''}).`
        : 'Nenhum registro do Portal casou município + valor (e ano, quando houver).',
    consultas,
    consultadoEm: new Date().toISOString(),
  }
}
