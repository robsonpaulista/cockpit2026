import type { SupabaseClient } from '@supabase/supabase-js'
import { coletarFichaBruta, listarPlanosParlamentar } from '@/lib/services/transferegov-especiais'
import { consultarCandidatosObrasgov, consultarCandidatosPncp } from '@/lib/services/candidatos-externos'
import { enriquecerComDocumentos, type ResultadoPortalEmenda } from '@/lib/services/portal-transparencia-emendas'
import { loadEmendasPortalLinhas, resultadoPortalDoZip } from '@/lib/services/emendas-portal-zip'
import {
  adquirirLock,
  gravarCandidatos,
  gravarResultadosCompletos,
  lerConsulta,
  registrarResultado,
} from '@/lib/services/emendas-acompanhamento-repo'
import { loggerConsole, type Logger, type NivelLog } from '@/lib/services/http-retry'
import { referenciaDaFichaBruta, type FonteCandidato, type ReferenciaEmenda } from '@/lib/transferegov-especiais/candidatos'
import { familiaUsaTransferegovEspecial, roteamentoFontes } from '@/lib/transferegov-especiais/classificacao-modalidade'
import { ligarEmenda, type EmendaParaLigacao } from '@/lib/transferegov-especiais/ligacao'
import {
  chaveConsultaCandidatos,
  type ConsultaRow,
  type EntradaLog,
  type FonteConsulta,
} from '@/lib/transferegov-especiais/persistencia'
import { PARLAMENTAR_FILTRO, type FichaBruta, type Ligacao, type PlanoResumo } from '@/lib/transferegov-especiais/types'

/**
 * Sincronização do acompanhamento de emendas.
 * - A página lê só dados persistidos; esta rotina é chamada por cron e por atualização manual.
 * - Processa em lote dentro de um orçamento de tempo; o que sobrar fica para a próxima execução.
 * - Trava por (fonte, chave) evita duas execuções consultando a mesma coisa.
 * - Falha nunca apaga a última consulta completa.
 */

const TTL_MS: Record<'transferegov_planos' | 'transferegov_plano' | FonteCandidato, number> = {
  transferegov_planos: 6 * 3600_000,
  transferegov_plano: 12 * 3600_000,
  pncp: 24 * 3600_000,
  obrasgov: 24 * 3600_000,
}
/** Espera mínima depois de falha, dobrando a cada falha seguida (máx. o TTL da fonte). */
const ESPERA_FALHA_BASE_MS = 30 * 60_000
const ORCAMENTO_PNCP_MAX_MS = 45_000
const ORCAMENTO_OBRASGOV_MAX_MS = 20_000
/** Uma sincronização "executando" mais antiga que isto é tratada como abandonada. */
const SYNC_ABANDONADA_MS = 10 * 60_000
const MAX_LOG = 400
const CONCORRENCIA_PLANOS = 2

export type OpcoesSincronizacao = {
  origem: 'cron' | 'manual'
  usuarioId?: string | null
  /** Tempo total disponível (a rota tem limite de execução). */
  orcamentoMs: number
  /** Restringe a um plano (atualização manual de uma emenda). */
  idPlano?: number
  /** Ignora o TTL (atualização manual). */
  forcar?: boolean
}

export type ResultadoSincronizacao = {
  ok: boolean
  sincronizacaoId: string | null
  status: 'completo' | 'parcial' | 'falha' | 'em_andamento'
  totais: Record<string, number>
  erros: string[]
  mensagem?: string
}

type Contexto = {
  db: SupabaseClient
  syncId: string
  inicio: number
  orcamentoMs: number
  forcar: boolean
  log: Logger
  entradas: EntradaLog[]
  erros: string[]
  totais: Record<string, number>
}

function restante(ctx: Contexto): number {
  return ctx.orcamentoMs - (Date.now() - ctx.inicio)
}

function somar(ctx: Contexto, chave: string, n = 1): void {
  ctx.totais[chave] = (ctx.totais[chave] ?? 0) + n
}

/** Decide se a fonte/chave precisa ser consultada agora. */
export function deveConsultar(row: Pick<ConsultaRow, 'ultima_tentativa_em' | 'ultima_tentativa_status' | 'falhas_seguidas'> | null, ttlMs: number, agora = Date.now()): boolean {
  if (!row || !row.ultima_tentativa_em) return true
  const idade = agora - Date.parse(row.ultima_tentativa_em)
  if (row.ultima_tentativa_status === 'completo') return idade >= ttlMs
  const espera = Math.min(ttlMs, ESPERA_FALHA_BASE_MS * 2 ** Math.max(0, row.falhas_seguidas - 1))
  return idade >= espera
}

function fichaCompleta(b: FichaBruta): boolean {
  return Object.values(b).every((f) => f.ok)
}

function falhasDaFicha(b: FichaBruta): string[] {
  return Object.values(b)
    .filter((f): f is { ok: false; erro: string } => !f.ok)
    .map((f) => f.erro)
}

/** Executa `fn` com a fonte/chave travada; devolve `null` se já estava em execução por outro processo. */
async function comLock<T, R>(
  ctx: Contexto,
  fonte: FonteConsulta,
  chave: string,
  fn: (atual: ConsultaRow<T>) => Promise<R>,
): Promise<R | null> {
  const atual = await adquirirLock<T>(ctx.db, fonte, chave, ctx.syncId)
  if (!atual) {
    ctx.log('aviso', `${fonte}/${chave}: em execução por outra sincronização; pulado`)
    somar(ctx, 'pulados_por_trava')
    return null
  }
  try {
    return await fn(atual)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    ctx.log('erro', `${fonte}/${chave}: ${msg}`)
    ctx.erros.push(`${fonte}/${chave}: ${msg}`)
    await registrarResultado(ctx.db, atual, { status: 'falha', erro: msg }).catch(() => undefined)
    return null
  }
}

/* ---------------------- etapa 1: ligações ---------------------- */

async function obterPlanos(ctx: Contexto): Promise<PlanoResumo[] | null> {
  const chave = PARLAMENTAR_FILTRO
  const salvo = await lerConsulta<PlanoResumo[]>(ctx.db, 'transferegov_planos', chave)
  if (!ctx.forcar && !deveConsultar(salvo, TTL_MS.transferegov_planos) && salvo?.ultimo_completo) {
    return salvo.ultimo_completo
  }
  const novos = await comLock<PlanoResumo[], PlanoResumo[] | null>(ctx, 'transferegov_planos', chave, async (atual) => {
    const r = await listarPlanosParlamentar(ctx.log)
    if (!r.ok) {
      await registrarResultado(ctx.db, atual, { status: 'falha', erro: r.erro })
      ctx.erros.push(`planos do Transferegov: ${r.erro}`)
      return null
    }
    await registrarResultado(ctx.db, atual, { status: 'completo', dados: r.dados })
    somar(ctx, 'planos_listados', r.dados.length)
    return r.dados
  })
  // Falhou agora: usa a última lista completa salva.
  if (!novos && salvo?.ultimo_completo) ctx.log('aviso', 'usando a última lista completa de planos salva')
  return novos ?? salvo?.ultimo_completo ?? null
}

type EmendaDb = EmendaParaLigacao & {
  id: string
  bloco?: string | null
  objeto?: string | null
  funcional?: string | null
  gnd?: string | null
}

async function carregarEmendasPagas(ctx: Contexto): Promise<EmendaDb[]> {
  const { data, error } = await ctx.db
    .from('emendas')
    .select(
      'id, emenda, exercicio, municipio_beneficiario, valor_indicado, valor_empenhado, valor_pago, bloco, objeto, funcional, gnd',
    )
    .gt('valor_pago', 0)
  if (error) throw new Error(`emendas: ${error.message}`)
  return (data ?? []) as EmendaDb[]
}

/**
 * Liga só emendas RP6 TE aos planos do Transferegov Especial.
 * Demais famílias não geram destinacão/ligação TE (evita falso "não encontrada").
 */
async function sincronizarLigacoes(ctx: Contexto): Promise<void> {
  const planos = await obterPlanos(ctx)
  if (!planos) {
    ctx.log('erro', 'sem lista de planos (nem salva); ligações TE não atualizadas')
    return
  }
  const emendas = await carregarEmendasPagas(ctx)
  const agora = new Date().toISOString()

  const destinacoes = new Map<string, Record<string, unknown>>()
  const ligacoes: Array<{ chave: string; dados: Ligacao }> = []
  let foraTe = 0
  for (const e of emendas) {
    const rota = roteamentoFontes({
      bloco: e.bloco,
      emenda: e.emenda,
      objeto: e.objeto,
      funcional: e.funcional,
      gnd: e.gnd,
    })
    if (!familiaUsaTransferegovEspecial(rota.familia)) {
      foraTe++
      continue
    }
    const lig = ligarEmenda(e, planos)
    const escolhidos =
      lig.estado === 'ambigua'
        ? lig.candidatos
        : lig.planoId != null
          ? lig.candidatos.filter((c) => c.idPlanoAcao === lig.planoId)
          : []
    for (const p of escolhidos) {
      destinacoes.set(`${e.id}:${p.idPlanoAcao}`, {
        emenda_id: e.id,
        fonte: 'transferegov_especiais',
        id_plano_acao: p.idPlanoAcao,
        codigo_emenda: p.numeroEmenda,
        beneficiario: p.beneficiario,
        cnpj_beneficiario: p.cnpj,
        valor_plano: p.valor,
        estado_ligacao: lig.estado,
        criterios: lig.criterios,
        motivo: lig.motivo,
        atualizado_em: agora,
      })
    }
    ligacoes.push({ chave: e.id, dados: lig })
  }

  const linhas = Array.from(destinacoes.values())
  for (let i = 0; i < linhas.length; i += 200) {
    const up = await ctx.db
      .from('emendas_destinacoes')
      .upsert(linhas.slice(i, i + 200), { onConflict: 'emenda_id,fonte,id_plano_acao' })
    if (up.error) throw new Error(`emendas_destinacoes: ${up.error.message}`)
  }
  await gravarResultadosCompletos(ctx.db, 'ligacao', ligacoes)
  somar(ctx, 'destinacoes_gravadas', linhas.length)
  somar(ctx, 'emendas_avaliadas_te', ligacoes.length)
  somar(ctx, 'emendas_fora_te_puladas', foraTe)
  ctx.log('info', `ligações TE: ${ligacoes.length} avaliadas · ${foraTe} fora do coletor Especial`)
}

/**
 * Cruza TODAS as emendas pagas do cadastro com as linhas do ZIP do Portal
 * (data/emendas-portal-linhas.json — script sync-emendas-portal-linhas.mjs).
 * Sem API key. Persistência exige migration propose-emendas-portal-transparencia.sql.
 */
async function sincronizarPortal(ctx: Contexto): Promise<void> {
  if (restante(ctx) < 3_000) {
    somar(ctx, 'portal_adiado_por_tempo')
    return
  }

  let payload
  try {
    payload = await loadEmendasPortalLinhas()
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    ctx.log(
      'aviso',
      `portal: dados ausentes ou inválidos (${msg}). Rode: node scripts/sync-emendas-portal-linhas.mjs`,
    )
    somar(ctx, 'portal_zip_ausente')
    return
  }

  const emendas = await carregarEmendasPagas(ctx)
  somar(ctx, 'portal_zip_linhas', payload.qtd)
  ctx.log('info', `portal: ${payload.qtd} linhas (${payload.autorFiltro}), gerado ${payload.geradoEm}`)

  // Detalhe da ficha do Portal (município × valor nos documentos) — só com chave API.
  let linhas = payload.linhas
  if (restante(ctx) > 15_000 && process.env.PORTAL_TRANSPARENCIA_API_KEY?.trim()) {
    const antes = linhas.length
    linhas = await enriquecerComDocumentos(linhas, ctx.log)
    somar(ctx, 'portal_documentos_linhas', Math.max(0, linhas.length - antes))
  }

  const resultados: Array<{ chave: string; dados: ResultadoPortalEmenda }> = []
  for (const e of emendas) {
    const dados = resultadoPortalDoZip(
      {
        ...e,
        textoCodigo: [e.bloco, e.objeto, e.emenda].filter(Boolean).join(' '),
      },
      linhas,
      {
        geradoEm: payload.geradoEm,
        fonte: payload.fonte,
      },
    )
    resultados.push({ chave: e.id, dados })
    if (dados.estado === 'encontrada') somar(ctx, 'portal_encontradas')
    else somar(ctx, 'portal_sem_vinculo')
  }

  try {
    await gravarResultadosCompletos(ctx.db, 'portal_transparencia', resultados)
    somar(ctx, 'portal_emendas_gravadas', resultados.length)
    ctx.log(
      'info',
      `portal: ${ctx.totais.portal_encontradas ?? 0} achou · ${ctx.totais.portal_sem_vinculo ?? 0} sem casamento`,
    )
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/portal_transparencia|check|constraint|23514/i.test(msg)) {
      ctx.log(
        'aviso',
        'portal: migration propose-emendas-portal-transparencia.sql ainda não aplicada; resultados não persistidos',
      )
      somar(ctx, 'portal_migration_pendente', resultados.length)
      // Mesmo sem persistir, o total de match já está nos totais do log da sync.
      return
    }
    ctx.erros.push(`portal gravar: ${msg}`)
    throw e
  }
}

/* ------------------- etapa 2: dados por plano ------------------ */

async function planosParaProcessar(ctx: Contexto, idPlano?: number): Promise<number[]> {
  if (idPlano != null) return [idPlano]
  const { data, error } = await ctx.db
    .from('emendas_destinacoes')
    .select('id_plano_acao, estado_ligacao, decisao')
  if (error) throw new Error(`emendas_destinacoes: ${error.message}`)
  const ids = new Set<number>()
  for (const d of data ?? []) {
    const linha = d as { id_plano_acao: number; estado_ligacao: string; decisao: string }
    if (linha.decisao === 'rejeitada') continue
    if (linha.estado_ligacao === 'ambigua' && linha.decisao !== 'confirmada') continue
    ids.add(Number(linha.id_plano_acao))
  }
  return Array.from(ids)
}

async function referenciaDoPlano(ctx: Contexto, idPlano: number): Promise<ReferenciaEmenda | null> {
  const chave = String(idPlano)
  const salvo = await lerConsulta<FichaBruta>(ctx.db, 'transferegov_plano', chave)
  let bruta: FichaBruta | null = salvo?.ultimo_completo ?? salvo?.ultimo_parcial ?? null

  if (ctx.forcar || deveConsultar(salvo, TTL_MS.transferegov_plano)) {
    const nova = await comLock<FichaBruta, FichaBruta | null>(ctx, 'transferegov_plano', chave, async (atual) => {
      const b = await coletarFichaBruta(idPlano, ctx.log)
      if (!b.plano.ok) {
        await registrarResultado(ctx.db, atual, { status: 'falha', erro: b.plano.erro })
        somar(ctx, 'transferegov_falha')
        return null
      }
      if (fichaCompleta(b)) {
        await registrarResultado(ctx.db, atual, { status: 'completo', dados: b })
        somar(ctx, 'transferegov_completo')
      } else {
        await registrarResultado(ctx.db, atual, { status: 'parcial', dados: b, falhas: falhasDaFicha(b) })
        somar(ctx, 'transferegov_parcial')
      }
      return b
    })
    if (nova) bruta = nova
  }
  return bruta ? referenciaDaFichaBruta(bruta) : null
}

async function sincronizarCandidatos(ctx: Contexto, idPlano: number, fonte: FonteCandidato, ref: ReferenciaEmenda): Promise<void> {
  const chave = chaveConsultaCandidatos(idPlano, fonte)
  const salvo = await lerConsulta(ctx.db, fonte, chave)
  if (!ctx.forcar && !deveConsultar(salvo, TTL_MS[fonte])) return
  const teto = fonte === 'pncp' ? ORCAMENTO_PNCP_MAX_MS : ORCAMENTO_OBRASGOV_MAX_MS
  const orcamento = Math.min(teto, restante(ctx) - 2_000)
  if (orcamento < 8_000) {
    ctx.log('aviso', `${fonte}/${idPlano}: sem tempo nesta execução; fica para a próxima`)
    somar(ctx, 'adiados_por_tempo')
    return
  }
  await comLock(ctx, fonte, chave, async (atual) => {
    const consultar = fonte === 'pncp' ? consultarCandidatosPncp : consultarCandidatosObrasgov
    const r = await consultar(ref, { orcamentoMs: orcamento, log: ctx.log })
    if (r.incompleto && r.examinados === 0 && r.candidatos.length === 0) {
      await registrarResultado(ctx.db, atual, { status: 'falha', erro: r.falhas.join('; ') || 'sem resposta' })
      somar(ctx, `${fonte}_falha`)
      return
    }
    await gravarCandidatos(ctx.db, idPlano, fonte, r, ctx.syncId)
    if (r.incompleto) {
      await registrarResultado(ctx.db, atual, { status: 'parcial', dados: r, falhas: r.falhas })
      somar(ctx, `${fonte}_parcial`)
    } else {
      await registrarResultado(ctx.db, atual, { status: 'completo', dados: r })
      somar(ctx, `${fonte}_completo`)
    }
    somar(ctx, 'candidatos_gravados', r.candidatos.length)
  })
}

async function processarPlano(ctx: Contexto, idPlano: number): Promise<void> {
  if (restante(ctx) < 10_000) {
    somar(ctx, 'adiados_por_tempo')
    return
  }
  const ref = await referenciaDoPlano(ctx, idPlano)
  if (!ref) {
    ctx.log('aviso', `plano ${idPlano}: sem dados do Transferegov; PNCP/Obrasgov não consultados`)
    return
  }
  // Obrasgov é rápido; PNCP é lento e instável, vai por último.
  await sincronizarCandidatos(ctx, idPlano, 'obrasgov', ref)
  await sincronizarCandidatos(ctx, idPlano, 'pncp', ref)
  somar(ctx, 'planos_processados')
}

/** Mantém só os planos com alguma consulta vencida (ou nunca feita); os demais estão em dia. */
async function filtrarPendentes(ctx: Contexto, ids: number[]): Promise<number[]> {
  if (ctx.forcar || ids.length === 0) return ids
  const chaves = ids.flatMap((id) => [String(id), chaveConsultaCandidatos(id, 'obrasgov'), chaveConsultaCandidatos(id, 'pncp')])
  const { data, error } = await ctx.db
    .from('emendas_consultas')
    .select('fonte, chave, ultima_tentativa_em, ultima_tentativa_status, falhas_seguidas')
    .in('fonte', ['transferegov_plano', 'obrasgov', 'pncp'])
    .in('chave', chaves)
  if (error) throw new Error(`emendas_consultas: ${error.message}`)
  type Linha = Pick<ConsultaRow, 'fonte' | 'chave' | 'ultima_tentativa_em' | 'ultima_tentativa_status' | 'falhas_seguidas'>
  const porChave = new Map<string, Linha>()
  for (const r of (data ?? []) as Linha[]) porChave.set(`${r.fonte}|${r.chave}`, r)
  const pendentes = ids.filter(
    (id) =>
      deveConsultar(porChave.get(`transferegov_plano|${id}`) ?? null, TTL_MS.transferegov_plano) ||
      deveConsultar(porChave.get(`obrasgov|${chaveConsultaCandidatos(id, 'obrasgov')}`) ?? null, TTL_MS.obrasgov) ||
      deveConsultar(porChave.get(`pncp|${chaveConsultaCandidatos(id, 'pncp')}`) ?? null, TTL_MS.pncp),
  )
  somar(ctx, 'planos_em_dia', ids.length - pendentes.length)
  return pendentes
}

/** Ordena planos pela consulta mais antiga, para que execuções sucessivas cubram todos. */
async function ordenarPorAtraso(ctx: Contexto, ids: number[]): Promise<number[]> {
  if (ids.length <= 1) return ids
  const { data } = await ctx.db
    .from('emendas_consultas')
    .select('chave, ultima_tentativa_em')
    .eq('fonte', 'pncp')
    .in('chave', ids.map((id) => chaveConsultaCandidatos(id, 'pncp')))
  const quando = new Map<string, string | null>()
  for (const r of (data ?? []) as Array<{ chave: string; ultima_tentativa_em: string | null }>) quando.set(r.chave, r.ultima_tentativa_em)
  return [...ids].sort((a, b) => {
    const qa = quando.get(chaveConsultaCandidatos(a, 'pncp')) ?? ''
    const qb = quando.get(chaveConsultaCandidatos(b, 'pncp')) ?? ''
    return qa.localeCompare(qb)
  })
}

/* --------------------------- entrada --------------------------- */

export async function sincronizarAcompanhamento(db: SupabaseClient, opcoes: OpcoesSincronizacao): Promise<ResultadoSincronizacao> {
  const limiteAbandono = new Date(Date.now() - SYNC_ABANDONADA_MS).toISOString()
  if (opcoes.idPlano == null) {
    const { data: rodando } = await db
      .from('emendas_sincronizacoes')
      .select('id, iniciado_em')
      .eq('status', 'executando')
      .is('escopo->>idPlano', null)
      .gt('iniciado_em', limiteAbandono)
      .limit(1)
    if (rodando && rodando.length > 0) {
      return { ok: false, sincronizacaoId: null, status: 'em_andamento', totais: {}, erros: [], mensagem: 'Já existe uma sincronização em andamento.' }
    }
  }

  const escopo = opcoes.idPlano != null ? { idPlano: opcoes.idPlano } : { lote: true }
  const criado = await db
    .from('emendas_sincronizacoes')
    .insert({ origem: opcoes.origem, escopo, usuario_id: opcoes.usuarioId ?? null })
    .select('id')
    .single()
  if (criado.error || !criado.data) {
    return { ok: false, sincronizacaoId: null, status: 'falha', totais: {}, erros: [criado.error?.message ?? 'falha ao registrar sincronização'] }
  }
  const syncId = (criado.data as { id: string }).id

  const entradas: EntradaLog[] = []
  const log: Logger = (nivel: NivelLog, msg: string) => {
    loggerConsole(nivel, msg)
    if (entradas.length < MAX_LOG) entradas.push({ t: new Date().toISOString(), nivel, msg })
  }
  const ctx: Contexto = {
    db,
    syncId,
    inicio: Date.now(),
    orcamentoMs: opcoes.orcamentoMs,
    forcar: opcoes.forcar ?? false,
    log,
    entradas,
    erros: [],
    totais: {},
  }

  try {
    log('info', `início (${opcoes.origem}${opcoes.idPlano != null ? `, plano ${opcoes.idPlano}` : ', lote'})`)
    if (opcoes.idPlano == null) {
      await sincronizarLigacoes(ctx)
      await sincronizarPortal(ctx)
    }
    const ids = await ordenarPorAtraso(ctx, await filtrarPendentes(ctx, await planosParaProcessar(ctx, opcoes.idPlano)))
    log('info', `${ids.length} plano(s) na fila`)
    const fila = [...ids]
    const trabalhar = async (): Promise<void> => {
      for (let id = fila.shift(); id !== undefined; id = fila.shift()) {
        await processarPlano(ctx, id)
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCORRENCIA_PLANOS, ids.length || 1) }, () => trabalhar()))
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    log('erro', msg)
    ctx.erros.push(msg)
  }

  const adiados = ctx.totais.adiados_por_tempo ?? 0
  const parciais = Object.entries(ctx.totais).filter(([k]) => k.endsWith('_parcial') || k.endsWith('_falha')).reduce((s, [, v]) => s + v, 0)
  const status: ResultadoSincronizacao['status'] =
    ctx.erros.length > 0 &&
    !ctx.totais.planos_processados &&
    !ctx.totais.emendas_avaliadas_te &&
    !ctx.totais.portal_emendas_gravadas
      ? 'falha'
      : adiados > 0 || parciais > 0 || ctx.erros.length > 0
        ? 'parcial'
        : 'completo'
  log('info', `fim: ${status} ${JSON.stringify(ctx.totais)}`)

  await db
    .from('emendas_sincronizacoes')
    .update({ status, concluido_em: new Date().toISOString(), totais: ctx.totais, erros: ctx.erros.slice(0, 100), log: entradas })
    .eq('id', syncId)

  return { ok: status !== 'falha', sincronizacaoId: syncId, status, totais: ctx.totais, erros: ctx.erros }
}
