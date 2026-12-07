import type { SupabaseClient } from '@supabase/supabase-js'
import type { Candidato, FonteCandidato, ResultadoCandidatos } from '@/lib/transferegov-especiais/candidatos'
import type { ConsultaRow, FonteConsulta, StatusConsulta } from '@/lib/transferegov-especiais/persistencia'

/**
 * Acesso às tabelas emendas_* para a sincronização (cliente service role).
 * Regra: nada aqui escreve colunas de decisão humana.
 */

/** Uma consulta travada há mais que isto é considerada abandonada (processo morreu). */
export const LOCK_TTL_MS = 3 * 60 * 1000

export async function lerConsulta<T>(db: SupabaseClient, fonte: FonteConsulta, chave: string): Promise<ConsultaRow<T> | null> {
  const { data, error } = await db.from('emendas_consultas').select('*').eq('fonte', fonte).eq('chave', chave).maybeSingle()
  if (error) throw new Error(`emendas_consultas: ${error.message}`)
  return (data as ConsultaRow<T> | null) ?? null
}

/**
 * Trava (fonte, chave) para esta sincronização. Devolve a linha travada ou `null` se outra execução
 * já está consultando a mesma fonte/chave.
 */
export async function adquirirLock<T>(
  db: SupabaseClient,
  fonte: FonteConsulta,
  chave: string,
  sincronizacaoId: string,
): Promise<ConsultaRow<T> | null> {
  const ins = await db
    .from('emendas_consultas')
    .upsert({ fonte, chave }, { onConflict: 'fonte,chave', ignoreDuplicates: true })
  if (ins.error) throw new Error(`emendas_consultas (criar): ${ins.error.message}`)

  const limite = new Date(Date.now() - LOCK_TTL_MS).toISOString()
  const { data, error } = await db
    .from('emendas_consultas')
    .update({ em_execucao_desde: new Date().toISOString(), em_execucao_por: sincronizacaoId })
    .eq('fonte', fonte)
    .eq('chave', chave)
    .or(`em_execucao_desde.is.null,em_execucao_desde.lt.${limite}`)
    .select('*')
  if (error) throw new Error(`emendas_consultas (travar): ${error.message}`)
  return data && data.length > 0 ? (data[0] as ConsultaRow<T>) : null
}

/**
 * Grava o resultado e libera a trava.
 * - completo: substitui a última completa.
 * - parcial: guarda à parte; a última completa é preservada.
 * - falha: só registra a falha; completa e parcial anteriores são preservadas.
 */
export async function registrarResultado<T>(
  db: SupabaseClient,
  atual: ConsultaRow<T>,
  resultado: { status: 'completo'; dados: T } | { status: 'parcial'; dados: T; falhas: string[] } | { status: 'falha'; erro: string },
): Promise<void> {
  const agora = new Date().toISOString()
  const base = {
    ultima_tentativa_em: agora,
    ultima_tentativa_status: resultado.status as StatusConsulta,
    em_execucao_desde: null,
    em_execucao_por: null,
    atualizado_em: agora,
  }
  const patch =
    resultado.status === 'completo'
      ? { ...base, ultimo_completo: resultado.dados, ultimo_completo_em: agora, ultima_falha: null, falhas_seguidas: 0 }
      : resultado.status === 'parcial'
        ? {
            ...base,
            ultimo_parcial: resultado.dados,
            ultimo_parcial_em: agora,
            ultimo_parcial_falhas: resultado.falhas,
            ultima_falha: resultado.falhas.join('; ').slice(0, 2000),
            falhas_seguidas: atual.falhas_seguidas + 1,
          }
        : { ...base, ultima_falha: resultado.erro.slice(0, 2000), falhas_seguidas: atual.falhas_seguidas + 1 }

  const { error } = await db.from('emendas_consultas').update(patch).eq('fonte', atual.fonte).eq('chave', atual.chave)
  if (error) throw new Error(`emendas_consultas (gravar): ${error.message}`)
}

const LOTE_UPSERT = 200

/**
 * Grava em lote resultados completos de uma fonte calculada localmente (sem chamada externa),
 * como a ligação emenda -> plano. Não usa trava: só a sincronização em lote escreve essas chaves.
 */
export async function gravarResultadosCompletos<T>(
  db: SupabaseClient,
  fonte: FonteConsulta,
  itens: Array<{ chave: string; dados: T }>,
): Promise<void> {
  const agora = new Date().toISOString()
  const linhas = itens.map((i) => ({
    fonte,
    chave: i.chave,
    ultimo_completo: i.dados,
    ultimo_completo_em: agora,
    ultima_tentativa_em: agora,
    ultima_tentativa_status: 'completo' as StatusConsulta,
    ultima_falha: null,
    falhas_seguidas: 0,
    atualizado_em: agora,
  }))
  for (let i = 0; i < linhas.length; i += LOTE_UPSERT) {
    const { error } = await db.from('emendas_consultas').upsert(linhas.slice(i, i + LOTE_UPSERT), { onConflict: 'fonte,chave' })
    if (error) throw new Error(`emendas_consultas (lote ${fonte}): ${error.message}`)
  }
}

/**
 * Grava candidatos sem tocar nas colunas de decisão. Em consulta completa, os que não apareceram
 * ficam `ativo = false` (a decisão humana continua guardada).
 */
export async function gravarCandidatos(
  db: SupabaseClient,
  idPlano: number,
  fonte: FonteCandidato,
  resultado: ResultadoCandidatos,
  sincronizacaoId: string,
): Promise<number> {
  const agora = new Date().toISOString()
  const status: StatusConsulta = resultado.incompleto ? 'parcial' : 'completo'
  const linhas = resultado.candidatos.map((c: Candidato) => ({
    id_plano_acao: idPlano,
    fonte,
    id_externo: c.id,
    tipo: c.tipo,
    titulo: c.titulo,
    descricao: c.descricao,
    valor: c.valor,
    data_referencia: c.data,
    situacao: c.situacao,
    url: c.url,
    nivel: c.nivel,
    pontuacao: c.pontuacao,
    criterios: c.criterios,
    dados: { consulta: status },
    ativo: true,
    ultima_deteccao_em: agora,
    sincronizacao_id: sincronizacaoId,
  }))
  if (linhas.length > 0) {
    const { error } = await db.from('emendas_candidatos').upsert(linhas, { onConflict: 'id_plano_acao,fonte,id_externo' })
    if (error) throw new Error(`emendas_candidatos: ${error.message}`)
  }
  if (!resultado.incompleto) {
    let q = db.from('emendas_candidatos').update({ ativo: false }).eq('id_plano_acao', idPlano).eq('fonte', fonte).eq('ativo', true)
    if (linhas.length > 0) {
      const lista = linhas.map((l) => `"${l.id_externo.replace(/"/g, '\\"')}"`).join(',')
      q = q.not('id_externo', 'in', `(${lista})`)
    }
    const { error } = await q
    if (error) throw new Error(`emendas_candidatos (desativar): ${error.message}`)
  }
  return linhas.length
}
