import {
  avaliarCandidato,
  descartesVazios,
  ordenarCandidatos,
  type BaseCandidato,
  type Candidato,
  type ReferenciaEmenda,
  type ResultadoCandidatos,
} from '@/lib/transferegov-especiais/candidatos'
import { MUNICIPIOS_PI } from '@/lib/transferegov-especiais/municipios-pi'
import { normalizarMunicipio } from '@/lib/transferegov-especiais/ligacao'
import { getJsonComRetry, pausa, type Logger } from '@/lib/services/http-retry'

const PNCP_SEARCH = 'https://pncp.gov.br/api/search/'
const PNCP_APP = 'https://pncp.gov.br/app'
const OBRASGOV = 'https://api-publica.obrasgov.gestao.gov.br/obras'
const PAUSA_ENTRE_PAGINAS_MS = 400
const TAMANHO_PAGINA_PNCP = 50
const MAX_PAGINAS_PNCP = 12
const MAX_PAGINAS_OBRASGOV = 10
const MAX_CANDIDATOS = 15

export type OpcoesConsulta = {
  /** Tempo máximo desta consulta; ao estourar, o resultado volta marcado como incompleto. */
  orcamentoMs: number
  log: Logger
}

function dia(iso: string | null | undefined): string | null {
  return iso ? iso.slice(0, 10) : null
}

function finalizar(
  fonte: ResultadoCandidatos['fonte'],
  examinados: number,
  falhas: string[],
  candidatos: Candidato[],
  descartados: ResultadoCandidatos['descartados'],
): ResultadoCandidatos {
  return {
    fonte,
    examinados,
    incompleto: falhas.length > 0,
    falhas,
    candidatos: ordenarCandidatos(candidatos).slice(0, MAX_CANDIDATOS),
    descartados,
    geradoEm: new Date().toISOString(),
  }
}

/* ----------------------------- PNCP ----------------------------- */

type ItemPncp = {
  title?: string | null
  description?: string | null
  item_url?: string | null
  orgao_cnpj?: string | null
  data_publicacao_pncp?: string | null
  data_assinatura?: string | null
  valor_global?: number | null
  situacao_nome?: string | null
  modalidade_licitacao_nome?: string | null
  cancelado?: boolean | null
}

type PaginaPncp = { items?: ItemPncp[]; total?: number }

function urlPncp(caminho: string | null | undefined): string | null {
  if (!caminho) return null
  // O portal usa /editais/ onde a API de busca usa /compras/.
  return `${PNCP_APP}${caminho.replace(/^\/compras\//, '/editais/')}`
}

/**
 * Contratos e licitações no PNCP do órgão com o CNPJ da prefeitura (executora do plano).
 * Pagina do mais novo para o mais antigo e para ao sair da janela de interesse.
 */
export async function consultarCandidatosPncp(ref: ReferenciaEmenda, opcoes: OpcoesConsulta): Promise<ResultadoCandidatos> {
  const inicio = Date.now()
  const falhas: string[] = []
  const candidatos: Candidato[] = []
  const descartados = descartesVazios()
  let examinados = 0

  if (!ref.cnpj) return finalizar('pncp', 0, ['CNPJ do município indisponível'], [], descartados)
  const corte = ref.dataInicio
    ? new Date(Date.parse(ref.dataInicio) - 365 * 86_400_000).toISOString().slice(0, 10)
    : null

  for (const tipo of ['contrato', 'edital'] as const) {
    let lidos = 0
    for (let pagina = 1; pagina <= MAX_PAGINAS_PNCP; pagina++) {
      const restante = opcoes.orcamentoMs - (Date.now() - inicio)
      if (restante < 5_000) {
        falhas.push(`${tipo}: tempo esgotado antes da página ${pagina}`)
        break
      }
      const q = new URLSearchParams({
        q: ref.cnpj,
        tipos_documento: tipo,
        ordenacao: '-data',
        pagina: String(pagina),
        tam_pagina: String(TAMANHO_PAGINA_PNCP),
      })
      const r = await getJsonComRetry(`${PNCP_SEARCH}?${q.toString()}`, {
        rotulo: `pncp ${tipo} p${pagina}`,
        log: opcoes.log,
        prazoTotalMs: restante - 2_000,
      })
      if (!r.ok) {
        falhas.push(`${tipo} página ${pagina}: ${r.erro}`)
        break
      }
      const pag = r.json as PaginaPncp
      const itens = Array.isArray(pag.items) ? pag.items : []
      if (itens.length === 0) break
      let passouDoCorte = false
      for (const it of itens) {
        // A busca textual pode trazer outros órgãos que citam o CNPJ; fica só o órgão da prefeitura.
        if (it.orgao_cnpj && it.orgao_cnpj !== ref.cnpj) continue
        if (it.cancelado) continue
        const data = dia(it.data_assinatura) ?? dia(it.data_publicacao_pncp)
        if (corte && data && data < corte) {
          passouDoCorte = true
          continue
        }
        examinados++
        const base: BaseCandidato = {
          fonte: 'pncp',
          id: it.item_url ?? `${tipo}-${pagina}-${examinados}`,
          tipo: tipo === 'contrato' ? 'contrato' : 'licitacao',
          titulo: `${tipo === 'contrato' ? 'Contrato' : 'Licitação'} · ${it.title ?? '—'}`,
          descricao: it.description ?? '',
          valor: typeof it.valor_global === 'number' ? it.valor_global : null,
          data,
          situacao: [it.modalidade_licitacao_nome, it.situacao_nome].filter(Boolean).join(' · ') || null,
          url: urlPncp(it.item_url),
        }
        const av = avaliarCandidato(ref, base, it.description ?? '', { executorConfere: true })
        if ('candidato' in av) candidatos.push(av.candidato)
        else descartados[av.descarte]++
      }
      lidos += itens.length
      if (passouDoCorte || (pag.total != null && lidos >= pag.total)) break
      await pausa(PAUSA_ENTRE_PAGINAS_MS)
    }
  }

  opcoes.log('info', `pncp: ${examinados} examinados, ${candidatos.length} candidatos, ${falhas.length} falhas`)
  return finalizar('pncp', examinados, falhas, candidatos, descartados)
}

/* --------------------------- Obrasgov --------------------------- */

type ProjetoObrasgov = {
  id_projeto_investimento?: string | null
  desc_nome?: string | null
  desc_projeto?: string | null
  situacao?: string | null
  dt_cadastro?: string | null
  dt_inicial_prevista?: string | null
  obs_pertinentes_intervencao?: string | null
  sistema_resp?: string | null
  executores?: Array<{ cnpj_executor?: string | null }> | null
  repassadores?: Array<{ organizacao_repassador?: string | null }> | null
  investimentos_previstos?: Array<{ vl_investimento_previsto?: number | null }> | null
}

type PaginaObrasgov = { data?: ProjetoObrasgov[]; total_pages?: number }

/** Variantes do nome para a busca textual (a API diferencia acento). */
export function variantesNomeMunicipio(municipio: string | null): string[] {
  const alvo = normalizarMunicipio(municipio).replace(/ do piaui$/, '')
  if (!alvo) return []
  const oficial = MUNICIPIOS_PI.filter((n) => normalizarMunicipio(n).replace(/ do piaui$/, '') === alvo)
  return Array.from(new Set([...oficial, alvo.toUpperCase()]))
}

/** Projetos do Obrasgov executados pela prefeitura (CNPJ do executor = CNPJ do plano). */
export async function consultarCandidatosObrasgov(ref: ReferenciaEmenda, opcoes: OpcoesConsulta): Promise<ResultadoCandidatos> {
  const inicio = Date.now()
  const falhas: string[] = []
  const vistos = new Map<string, ProjetoObrasgov>()
  const descartados = descartesVazios()
  const variantes = variantesNomeMunicipio(ref.municipio)

  if (!ref.cnpj || variantes.length === 0) return finalizar('obrasgov', 0, ['Município/CNPJ indisponível'], [], descartados)

  for (const nome of variantes) {
    for (let pagina = 1; pagina <= MAX_PAGINAS_OBRASGOV; pagina++) {
      const restante = opcoes.orcamentoMs - (Date.now() - inicio)
      if (restante < 3_000) {
        falhas.push(`projetos "${nome}": tempo esgotado antes da página ${pagina}`)
        break
      }
      const q = new URLSearchParams({ uf_principal: 'PI', desc_nome: nome, pagina: String(pagina), tamanho_da_pagina: '100' })
      const r = await getJsonComRetry(`${OBRASGOV}/projeto-investimento?${q.toString()}`, {
        rotulo: `obrasgov "${nome}" p${pagina}`,
        log: opcoes.log,
        prazoTotalMs: restante - 1_000,
      })
      if (!r.ok) {
        falhas.push(`projetos "${nome}" página ${pagina}: ${r.erro}`)
        break
      }
      const pag = r.json as PaginaObrasgov
      for (const p of pag.data ?? []) {
        if (p.id_projeto_investimento) vistos.set(p.id_projeto_investimento, p)
      }
      if (pagina >= (pag.total_pages ?? 1)) break
    }
  }

  const daPrefeitura = Array.from(vistos.values()).filter((p) => (p.executores ?? []).some((e) => e.cnpj_executor === ref.cnpj))
  const candidatos: Candidato[] = []
  for (const p of daPrefeitura) {
    const previstos = (p.investimentos_previstos ?? [])
      .map((i) => i.vl_investimento_previsto)
      .filter((v): v is number => typeof v === 'number' && v > 1)
    const valor = previstos.length ? previstos.reduce((a, b) => a + b, 0) : null
    const texto = `${p.desc_nome ?? ''} ${p.desc_projeto ?? ''}`
    const origemTexto = [
      p.obs_pertinentes_intervencao,
      ...(p.repassadores ?? []).map((r) => r.organizacao_repassador),
    ]
      .filter(Boolean)
      .join(' ')
    const base: BaseCandidato = {
      fonte: 'obrasgov',
      id: p.id_projeto_investimento ?? '',
      tipo: 'obra',
      titulo: `Projeto ${p.id_projeto_investimento ?? '—'}`,
      descricao: p.desc_nome ?? '',
      valor,
      data: dia(p.dt_inicial_prevista) ?? dia(p.dt_cadastro),
      situacao: p.situacao ?? null,
      url: null,
    }
    const av = avaliarCandidato(ref, base, texto, { executorConfere: true, textoOrigem: `${texto} ${origemTexto}` })
    if ('candidato' in av) candidatos.push(av.candidato)
    else descartados[av.descarte]++
  }

  opcoes.log('info', `obrasgov: ${daPrefeitura.length} projetos da prefeitura, ${candidatos.length} candidatos, ${falhas.length} falhas`)
  return finalizar('obrasgov', daPrefeitura.length, falhas, candidatos, descartados)
}
