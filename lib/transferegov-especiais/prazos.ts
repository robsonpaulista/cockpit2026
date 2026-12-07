import type {
  FichaBruta,
  NormaRef,
  PrazoDeclarado,
  PrazoLegal,
  PrazosAdministrativos,
  ProgramacaoPrazo,
  RelatorioFinal,
  RelatorioGestaoEspecial,
  RelatoriosPrazos,
  CicloRelatorio,
} from '@/lib/transferegov-especiais/types'

/**
 * Prazos administrativos das transferências especiais (art. 166-A, I, da Constituição).
 *
 * Fontes oficiais (consultadas em 06/12/2026):
 * - IN TCU 93/2024 (publicada em 18/01/2024, vigente na publicação — art. 10):
 *   art. 2º §6º (programação em 60 dias), art. 3º §1º (relatório anual até 30/06), art. 4º (36/48/60 meses
 *   a partir de 1º/01 do ano seguinte ao recebimento), art. 5º (prorrogação), art. 8º (transição).
 * - Portaria Conjunta MF/MGI 15/2025, arts. 22 e 23 (remetem à IN TCU 93/2024).
 * - Portaria MGI 7.562, de 14/09/2026 (publicada no DOU de 27/10/2026, vigente na publicação — art. 21;
 *   aplica-se a transferências de qualquer ano — art. 20): art. 3º §1º (relatório final em 60 dias da
 *   conclusão ou do fim do prazo do plano de trabalho, o que ocorrer primeiro).
 */

const URL_IN_TCU_93 =
  'https://www.gov.br/transferegov/pt-br/legislacao/instrucoes-normativas/instrucao-normativa-tcu-no-93-de-17-de-janeiro-de-2024'
const URL_PORTARIA_7562 =
  'https://www.gov.br/transferegov/pt-br/legislacao/portarias/portaria-mgi-no-7-562-de-14-de-setembro-de-2026'

export const NORMAS = {
  prazoExecucao: { norma: 'IN TCU 93/2024', dispositivo: 'art. 4º e parágrafo único', url: URL_IN_TCU_93 },
  prorrogacao: { norma: 'IN TCU 93/2024', dispositivo: 'art. 5º', url: URL_IN_TCU_93 },
  transicao: { norma: 'IN TCU 93/2024', dispositivo: 'art. 8º, parágrafo único', url: URL_IN_TCU_93 },
  programacao: { norma: 'IN TCU 93/2024', dispositivo: 'art. 2º, §6º (programação finalística em 60 dias)', url: URL_IN_TCU_93 },
  relatorioAnual: { norma: 'IN TCU 93/2024', dispositivo: 'art. 3º, §1º', url: URL_IN_TCU_93 },
  relatorioFinal: { norma: 'Portaria MGI 7.562/2026', dispositivo: 'art. 3º, §1º', url: URL_PORTARIA_7562 },
} satisfies Record<string, NormaRef>

/** Publicação da IN TCU 93/2024; recebimentos anteriores seguem a regra de transição do art. 8º. */
const PUBLICACAO_IN_93 = '2024-01-18'
/** Primeiro dia útil de 2025 (art. 8º, parágrafo único). */
const INICIO_TRANSICAO = '2025-01-02'
/** Publicação da Portaria MGI 7.562/2026; prazos de relatório final vencidos antes dela têm aplicabilidade a confirmar. */
export const VIGENCIA_PORTARIA_7562 = '2026-10-27'
const DIAS_PROGRAMACAO = 60
const DIAS_RELATORIO_FINAL = 60

const FAIXAS: ReadonlyArray<{ ate: number; meses: 36 | 48 | 60; rotulo: string }> = [
  { ate: 2_500_000, meses: 36, rotulo: 'até R$ 2,5 milhões' },
  { ate: 5_000_000, meses: 48, rotulo: 'acima de R$ 2,5 milhões até R$ 5 milhões' },
  { ate: Number.POSITIVE_INFINITY, meses: 60, rotulo: 'acima de R$ 5 milhões' },
]

/* ----------------------------- datas (AAAA-MM-DD, UTC) ----------------------------- */

function soData(iso: string | null | undefined): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

function paraUtc(data: string): Date {
  return new Date(`${data}T00:00:00Z`)
}

function somarDias(data: string, dias: number): string {
  const d = paraUtc(data)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

/** Último dia do período de `meses` contado a partir de `inicio` (ex.: 01/01/2025 + 36 meses => 31/12/2027). */
function fimDoPeriodo(inicio: string, meses: number): string {
  const d = paraUtc(inicio)
  d.setUTCMonth(d.getUTCMonth() + meses)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export function diasAte(de: string, ate: string): number {
  return Math.round((paraUtc(ate).getTime() - paraUtc(de).getTime()) / 86_400_000)
}

/* ----------------------------- regras ----------------------------- */

/**
 * Situação dos planos de trabalho de 2020–2024 dispensados de análise prévia (ADPF 854). Não indica objeto
 * concluído: o ente segue obrigado a registrar a execução (Transferegov, Comunicado nº 33/2025).
 */
export const SITUACAO_LEGADO_ADPF_854 = 'CONCLUIDO_NT_TCU'

export const NORMA_LEGADO_ADPF_854: NormaRef = {
  norma: 'Transferegov, Comunicado nº 33/2025',
  dispositivo: 'situação "Legado ADPF 854 STF / NT - TCU"',
  url: 'https://www.gov.br/transferegov/pt-br/comunicados/comunicados-gerais/2025/comunicado-no-33-planos-de-trabalho-das-transferencias-especiais-202020132024',
}

function relatorioEnviado(situacao: string | null | undefined): boolean {
  return (situacao ?? '').toUpperCase() !== 'EM_ELABORACAO'
}

/** A fonte não tem situação de "objeto concluído": usa-se o relatório de gestão final disponibilizado pelo ente. */
export function objetoConcluido(bruta: FichaBruta): boolean {
  return (
    bruta.relatoriosGestao.ok &&
    bruta.relatoriosGestao.dados.some(
      (r) => (r.tipo_relatorio_gestao_novo ?? '').toLowerCase() === 'final' && relatorioEnviado(r.situacao_relatorio_gestao_novo),
    )
  )
}

export function faixaDePrazo(valor: number): (typeof FAIXAS)[number] {
  return FAIXAS.find((f) => valor <= f.ate) ?? FAIXAS[FAIXAS.length - 1]
}

/** Recebimento = OB mais antiga; valor recebido = soma dos documentos hábeis com OB. */
function recebimento(bruta: FichaBruta): { data: string; anos: Set<number>; valor: number } | null {
  if (!bruta.ordensBancarias.ok || !bruta.documentosHabeis.ok) return null
  const obs = bruta.ordensBancarias.dados
  const datas = obs.map((o) => soData(o.data_emissao_ob)).filter((d): d is string => d != null).sort()
  if (datas.length === 0) return null
  const pagos = bruta.documentosHabeis.dados.filter((dh) => obs.some((o) => o.id_dh === dh.id_dh))
  return {
    data: datas[0],
    anos: new Set(datas.map((d) => Number(d.slice(0, 4)))),
    valor: pagos.reduce((s, dh) => s + (dh.valor_dh ?? 0), 0),
  }
}

export function calcularPrazoLegal(bruta: FichaBruta): PrazoLegal {
  const normas = [NORMAS.prazoExecucao, NORMAS.prorrogacao]
  if (!bruta.ordensBancarias.ok || !bruta.documentosHabeis.ok) {
    return { estado: 'sem_dados', motivo: 'Pagamentos não consultados (fonte falhou); sem data de recebimento.', normas }
  }
  const r = recebimento(bruta)
  if (!r) return { estado: 'nao_calculavel', motivo: 'Nenhuma ordem bancária localizada: sem data de recebimento.', normas }
  const plano = bruta.plano.ok ? bruta.plano.dados[0] : null
  const valorPlano = plano ? (plano.valor_custeio_plano_acao ?? 0) + (plano.valor_investimento_plano_acao ?? 0) : 0
  const baseValor = r.valor > 0 ? 'recebido' : 'plano'
  const valorBase = r.valor > 0 ? r.valor : valorPlano
  if (!(valorBase > 0)) return { estado: 'nao_calculavel', motivo: 'Valor da transferência não informado.', normas }

  const faixa = faixaDePrazo(valorBase)
  const transicao = r.data < PUBLICACAO_IN_93
  const pt = bruta.planosTrabalho.ok ? bruta.planosTrabalho.dados[0] : undefined
  const justificativa = pt?.justificativa_prorrogacao_pt?.trim() || null
  const atraso = pt?.ind_justificativa_prorrogacao_atraso_pt === true
  const paralisacao = pt?.ind_justificativa_prorrogacao_paralizacao_pt === true
  const inicioContagem = transicao ? INICIO_TRANSICAO : `${Number(r.data.slice(0, 4)) + 1}-01-01`
  return {
    estado: 'calculado',
    meses: faixa.meses,
    faixa: faixa.rotulo,
    valorBase,
    baseValor,
    recebimentoEm: r.data,
    inicioContagem,
    fim: fimDoPeriodo(inicioContagem, faixa.meses),
    transicao,
    recebimentoEmAnosDiferentes: r.anos.size > 1,
    prorrogacao: atraso || paralisacao || justificativa ? { atraso, paralisacao, justificativa } : null,
    normas: transicao ? [...normas, NORMAS.transicao] : normas,
  }
}

function declarado(bruta: FichaBruta): PrazoDeclarado {
  if (!bruta.planosTrabalho.ok) return { estado: 'sem_dados', motivo: 'Plano de trabalho não consultado (fonte falhou).' }
  const pt = bruta.planosTrabalho.dados[0]
  if (!pt) return { estado: 'nao_informado', motivo: 'Nenhum plano de trabalho registrado.' }
  return {
    estado: 'informado',
    inicio: soData(pt.data_inicio_execucao_plano_trabalho),
    fim: soData(pt.data_fim_execucao_plano_trabalho),
    meses: pt.prazo_execucao_meses_plano_trabalho ?? null,
    situacao: pt.situacao_plano_trabalho ?? null,
  }
}

function programacao(bruta: FichaBruta, hoje: string): ProgramacaoPrazo {
  if (!bruta.planosTrabalho.ok) return { estado: 'sem_dados', motivo: 'Plano de trabalho não consultado (fonte falhou).' }
  if (bruta.planosTrabalho.dados.length > 0) return { estado: 'informada' }
  const r = recebimento(bruta)
  if (!r) return { estado: 'nao_calculavel', motivo: 'Sem data de recebimento.' }
  const devidaAte = somarDias(r.data, DIAS_PROGRAMACAO)
  return { estado: 'nao_localizada', devidaAte, vencida: devidaAte < hoje }
}

function dataRelatorio(r: RelatorioGestaoEspecial): string | null {
  return soData(r.data_e_hora_relatorio_gestao_novo)
}

/** Marcos de 30/06 já vencidos desde o primeiro ciclo (art. 3º §1º; transição do art. 8º para recebimentos antigos). */
function marcosAnuais(recebimentoEm: string, hoje: string): string[] {
  const primeiroAno = recebimentoEm < PUBLICACAO_IN_93 ? 2025 : Number(recebimentoEm.slice(0, 4)) + 1
  const marcos: string[] = []
  for (let ano = primeiroAno; `${ano}-06-30` <= hoje; ano++) marcos.push(`${ano}-06-30`)
  return marcos
}

export function avaliarRelatorios(bruta: FichaBruta, hoje: string): RelatoriosPrazos {
  const normas = [NORMAS.relatorioAnual, NORMAS.relatorioFinal]
  if (!bruta.relatoriosGestao.ok) return { estado: 'sem_dados', motivo: 'Relatórios de gestão não consultados (fonte falhou).', normas }
  const antigosFonte = bruta.relatoriosGestaoAntigos
  if (antigosFonte && !antigosFonte.ok) {
    return { estado: 'sem_dados', motivo: 'Relatórios do modelo antigo não consultados (fonte falhou).', normas }
  }
  const r = recebimento(bruta)
  if (!r) return { estado: 'nao_calculavel', motivo: 'Sem data de recebimento: marcos de 30/06 não calculáveis.', normas }

  const todos = bruta.relatoriosGestao.dados
    .map((x) => ({
      data: dataRelatorio(x),
      final: (x.tipo_relatorio_gestao_novo ?? '').toLowerCase() === 'final',
      enviado: relatorioEnviado(x.situacao_relatorio_gestao_novo),
    }))
    .filter((x): x is { data: string; final: boolean; enviado: boolean } => x.data != null)
    .sort((a, b) => a.data.localeCompare(b.data))
  const enviados = todos.filter((x) => x.enviado)
  const emElaboracao = todos.filter((x) => !x.enviado)
  const antigos = antigosFonte?.ok ? antigosFonte.dados : []
  const temAntigo = antigos.length > 0

  const ciclos: CicloRelatorio[] = marcosAnuais(r.data, hoje).map((marco) => {
    const inicioJanela = `${Number(marco.slice(0, 4)) - 1}-06-30`
    const noCiclo = enviados.filter((x) => x.data > inicioJanela && x.data <= marco)
    if (noCiclo.length > 0) return { marco, situacao: 'localizado', relatorioEm: noCiclo[noCiclo.length - 1].data }
    const depois = enviados.find((x) => x.data > marco)
    if (depois) return { marco, situacao: 'localizado_apos_marco', relatorioEm: depois.data }
    const rascunho = emElaboracao.find((x) => x.data > inicioJanela)
    if (rascunho) return { marco, situacao: 'em_elaboracao', relatorioEm: rascunho.data }
    return { marco, situacao: temAntigo ? 'modelo_antigo_sem_data' : 'nao_localizado', relatorioEm: null }
  })

  const pt = bruta.planosTrabalho.ok ? bruta.planosTrabalho.dados[0] : undefined
  const concluido = objetoConcluido(bruta)
  const fim = soData(pt?.data_fim_execucao_plano_trabalho)
  const devidoAte = fim ? somarDias(fim, DIAS_RELATORIO_FINAL) : null
  const finalEnviado = enviados.filter((x) => x.final).pop()
  const finalRascunho = emElaboracao.filter((x) => x.final).pop()
  let final: RelatorioFinal | null = null
  if (concluido || (devidoAte != null && devidoAte < hoje)) {
    final = {
      devidoAte,
      situacao: finalEnviado
        ? 'localizado'
        : finalRascunho
          ? 'em_elaboracao'
          : temAntigo
            ? 'modelo_antigo_sem_data'
            : 'nao_localizado',
      relatorioEm: (finalEnviado ?? finalRascunho)?.data ?? null,
      aplicabilidadeAConfirmar: !finalEnviado && (devidoAte == null || devidoAte < VIGENCIA_PORTARIA_7562),
    }
  } else if (devidoAte) {
    final = { devidoAte, situacao: 'ainda_nao_devido', relatorioEm: null, aplicabilidadeAConfirmar: false }
  }

  return {
    estado: 'avaliado',
    ciclos,
    final,
    antigos: {
      consultado: antigosFonte != null,
      quantidade: antigos.length,
      situacoes: antigos.map((a) => a.situacao_relatorio_gestao ?? 'sem situação'),
    },
    normas,
  }
}

export function calcularPrazos(bruta: FichaBruta, hoje: Date = new Date()): PrazosAdministrativos {
  const dia = hoje.toISOString().slice(0, 10)
  return {
    concluido: objetoConcluido(bruta),
    declarado: declarado(bruta),
    legal: calcularPrazoLegal(bruta),
    programacao: programacao(bruta, dia),
    relatorios: avaliarRelatorios(bruta, dia),
  }
}
