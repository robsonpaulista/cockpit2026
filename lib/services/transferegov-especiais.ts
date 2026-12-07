import {
  PARLAMENTAR_FILTRO,
  type DocumentoHabilEspecial,
  type EmpenhoEspecial,
  type ExecutorEspecial,
  type FichaBruta,
  type Fonte,
  type MetaEspecial,
  type OrdemBancariaEspecial,
  type PlanoAcaoEspecial,
  type PlanoResumo,
  type PlanoTrabalhoEspecial,
  type RelatorioGestaoAntigoEspecial,
  type RelatorioGestaoEspecial,
} from '@/lib/transferegov-especiais/types'
import { getJsonComRetry, loggerConsole, type Logger } from '@/lib/services/http-retry'

const BASE = 'https://api.transferegov.gestao.gov.br/transferenciasespeciais'

/** Consulta uma tabela da API (PostgREST). Falha de rede/HTTP devolve `ok: false`, nunca lista vazia. */
async function consultar<T>(tabela: string, params: Record<string, string>, log: Logger): Promise<Fonte<T>> {
  const query = new URLSearchParams(params).toString()
  const r = await getJsonComRetry(`${BASE}/${tabela}?${query}`, { rotulo: `transferegov ${tabela}`, log, tentativas: 3 })
  if (!r.ok) return { ok: false, erro: `${tabela}: ${r.erro}` }
  return { ok: true, dados: Array.isArray(r.json) ? (r.json as T[]) : [] }
}

function dependenteFalhou<T>(origem: Fonte<unknown>, nome: string): Fonte<T> | null {
  return origem.ok ? null : { ok: false, erro: `${nome}: depende de consulta que falhou (${origem.erro})` }
}

function listaIn(ids: number[]): string {
  return `in.(${ids.join(',')})`
}

/** Lista os planos de ação do parlamentar (consulta leve, sem detalhes). */
export async function listarPlanosParlamentar(log: Logger = loggerConsole): Promise<Fonte<PlanoResumo>> {
  const r = await consultar<PlanoAcaoEspecial>(
    'plano_acao_especial',
    {
      codigo_emenda_parlamentar_formatado_plano_acao: `ilike.*${PARLAMENTAR_FILTRO}*`,
      order: 'id_plano_acao.desc',
      limit: '500',
    },
    log,
  )
  if (!r.ok) return r
  return {
    ok: true,
    dados: r.dados.map((p) => ({
      idPlanoAcao: p.id_plano_acao,
      anoEmenda: p.ano_emenda_parlamentar_plano_acao ? Number(p.ano_emenda_parlamentar_plano_acao) || null : null,
      numeroEmenda: p.numero_emenda_parlamentar_plano_acao,
      codigoParlamentar: p.codigo_parlamentar_emenda_plano_acao,
      sequencial: p.sequencial_emenda_parlamentar_plano_acao,
      beneficiario: p.nome_beneficiario_plano_acao,
      cnpj: p.cnpj_beneficiario_plano_acao,
      situacao: p.situacao_plano_acao,
      valor: (p.valor_investimento_plano_acao ?? 0) + (p.valor_custeio_plano_acao ?? 0),
    })),
  }
}

/** Coleta, por ID do plano, toda a cadeia: executor, metas, plano de trabalho, empenho, DH, OB e relatórios. */
export async function coletarFichaBruta(idPlano: number, log: Logger = loggerConsole): Promise<FichaBruta> {
  const idFiltro = { id_plano_acao: `eq.${idPlano}` }
  const [plano, executores, planosTrabalho, empenhos, relatoriosGestao, relatoriosGestaoAntigos] = await Promise.all([
    consultar<PlanoAcaoEspecial>('plano_acao_especial', idFiltro, log),
    consultar<ExecutorEspecial>('executor_especial', idFiltro, log),
    consultar<PlanoTrabalhoEspecial>('plano_trabalho_especial', idFiltro, log),
    consultar<EmpenhoEspecial>('empenho_especial', idFiltro, log),
    consultar<RelatorioGestaoEspecial>('relatorio_gestao_novo_especial', idFiltro, log),
    consultar<RelatorioGestaoAntigoEspecial>('relatorio_gestao_especial', idFiltro, log),
  ])

  const metasPromessa: Promise<Fonte<MetaEspecial>> = executores.ok
    ? executores.dados.length
      ? consultar<MetaEspecial>('meta_especial', { id_executor: listaIn(executores.dados.map((e) => e.id_executor)) }, log)
      : Promise.resolve({ ok: true, dados: [] })
    : Promise.resolve(dependenteFalhou<MetaEspecial>(executores, 'meta_especial') as Fonte<MetaEspecial>)

  const dhPromessa: Promise<Fonte<DocumentoHabilEspecial>> = empenhos.ok
    ? empenhos.dados.length
      ? consultar<DocumentoHabilEspecial>('documento_habil_especial', {
          id_empenho: listaIn(empenhos.dados.map((e) => e.id_empenho)),
        }, log)
      : Promise.resolve({ ok: true, dados: [] })
    : Promise.resolve(dependenteFalhou<DocumentoHabilEspecial>(empenhos, 'documento_habil_especial') as Fonte<DocumentoHabilEspecial>)

  const [metas, documentosHabeis] = await Promise.all([metasPromessa, dhPromessa])

  const ordensBancarias: Fonte<OrdemBancariaEspecial> = documentosHabeis.ok
    ? documentosHabeis.dados.length
      ? await consultar<OrdemBancariaEspecial>('ordem_pagamento_ordem_bancaria_especial', {
          id_dh: listaIn(documentosHabeis.dados.map((d) => d.id_dh)),
        }, log)
      : { ok: true, dados: [] }
    : (dependenteFalhou<OrdemBancariaEspecial>(documentosHabeis, 'ordem_bancaria') as Fonte<OrdemBancariaEspecial>)

  return {
    plano,
    executores,
    metas,
    planosTrabalho,
    empenhos,
    documentosHabeis,
    ordensBancarias,
    relatoriosGestao,
    relatoriosGestaoAntigos,
  }
}
