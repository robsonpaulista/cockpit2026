import type { FonteCandidato, ResultadoCandidatos } from '@/lib/transferegov-especiais/candidatos'
import type { CandidatoRow, ConsultaRow } from '@/lib/transferegov-especiais/persistencia'
import type { Sinal } from '@/lib/transferegov-especiais/types'

const ROTULO: Record<FonteCandidato, { id: Sinal['id']; rotulo: string; fonte: string }> = {
  pncp: { id: 'contrato', rotulo: 'Contrato / licitação', fonte: 'PNCP' },
  obrasgov: { id: 'obra_fisica', rotulo: 'Obra física', fonte: 'Obrasgov' },
}

/** Consulta travada há menos que isto aparece como "em andamento". */
const EM_ANDAMENTO_MS = 3 * 60 * 1000

/** Instantes de consulta no fuso do Piauí (o mesmo texto no servidor e no navegador). */
const FORMATO_INSTANTE = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Fortaleza',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function formatarData(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : FORMATO_INSTANTE.format(d)
}

/**
 * Sinal de contrato/obra a partir do que está persistido.
 * - `confirmado` só por decisão humana.
 * - `candidatos` = há candidatos forte/média pendentes (não é evidência).
 * - `nao_encontrado` só com consulta COMPLETA sem candidatos pendentes.
 * - `sem_dados` quando só há consulta parcial ou falha.
 * Falha recente nunca apaga a última consulta completa: ela continua valendo, com aviso.
 */
export function sinalDeCandidatos(
  fonte: FonteCandidato,
  consulta: ConsultaRow<ResultadoCandidatos> | undefined,
  candidatos: CandidatoRow[],
  agora = Date.now(),
): Sinal {
  const base = ROTULO[fonte]
  const nome = base.fonte
  const detalhes: string[] = []

  if (consulta?.em_execucao_desde && agora - Date.parse(consulta.em_execucao_desde) < EM_ANDAMENTO_MS) {
    detalhes.push(`Consulta ao ${nome} em andamento.`)
  }
  const tentativaFalhouDepoisDoCompleto =
    consulta?.ultimo_completo_em &&
    consulta.ultima_tentativa_status !== 'completo' &&
    consulta.ultima_tentativa_em &&
    consulta.ultima_tentativa_em > consulta.ultimo_completo_em
  if (tentativaFalhouDepoisDoCompleto && consulta?.ultima_tentativa_em) {
    detalhes.push(
      `A tentativa de ${formatarData(consulta.ultima_tentativa_em)} foi ${consulta.ultima_tentativa_status === 'parcial' ? 'parcial' : 'mal-sucedida'}; mantido o resultado completo de ${formatarData(consulta.ultimo_completo_em)}.`,
    )
  }

  const confirmados = candidatos.filter((c) => c.decisao === 'confirmado')
  const pendentes = candidatos.filter((c) => c.decisao === 'pendente' && c.ativo && c.nivel !== 'fraca')
  const fracas = candidatos.filter((c) => c.decisao === 'pendente' && c.ativo && c.nivel === 'fraca')
  if (fracas.length > 0) detalhes.push(`${fracas.length} candidato(s) fraco(s) oculto(s).`)

  if (confirmados.length > 0) {
    return { ...base, estado: 'confirmado', resumo: `Vínculo confirmado por revisão humana (${confirmados.length}).`, detalhes }
  }
  if (pendentes.length > 0) {
    const fortes = pendentes.filter((c) => c.nivel === 'forte').length
    return {
      ...base,
      estado: 'candidatos',
      resumo: `${pendentes.length} candidato(s) para revisar${fortes ? ` (${fortes} forte${fortes > 1 ? 's' : ''})` : ''}. Candidato não é prova.`,
      detalhes,
    }
  }
  if (!consulta || !consulta.ultima_tentativa_em) {
    return { ...base, estado: 'nao_testado', resumo: `Ainda não sincronizado com o ${nome}.`, detalhes }
  }
  if (consulta.ultimo_completo) {
    const r = consulta.ultimo_completo
    const rejeitados = candidatos.filter((c) => c.decisao === 'rejeitado').length
    return {
      ...base,
      estado: 'nao_encontrado',
      resumo:
        rejeitados > 0
          ? `Candidatos rejeitados na revisão (${rejeitados}); consulta completa em ${formatarData(consulta.ultimo_completo_em)} (${r.examinados} itens).`
          : `Consulta completa em ${formatarData(consulta.ultimo_completo_em)}: ${r.examinados} itens examinados, nenhum compatível.`,
      detalhes: [...detalhes, ...descarteTexto(r)],
    }
  }
  if (consulta.ultimo_parcial) {
    const r = consulta.ultimo_parcial
    return {
      ...base,
      estado: 'sem_dados',
      resumo: `Só há consulta parcial (${formatarData(consulta.ultimo_parcial_em)}): ${r.examinados} itens lidos sem candidatos. Não dá para afirmar que não existe.`,
      detalhes: [...detalhes, ...(consulta.ultimo_parcial_falhas ?? []).map((f) => `Falha: ${f}`)],
    }
  }
  return {
    ...base,
    estado: 'sem_dados',
    resumo: `${nome} não respondeu (${formatarData(consulta.ultima_tentativa_em)}); não dá para afirmar nada.`,
    detalhes: [...detalhes, ...(consulta.ultima_falha ? [consulta.ultima_falha] : [])],
  }
}

function descarteTexto(r: ResultadoCandidatos): string[] {
  const d = r.descartados
  if (!d) return []
  const partes: string[] = []
  if (d.natureza_incompativel) partes.push(`${d.natureza_incompativel} de natureza incompatível (ex.: eventos, consumo)`)
  if (d.objeto_sem_relacao) partes.push(`${d.objeto_sem_relacao} sem relação com o objeto`)
  if (d.pontuacao_baixa) partes.push(`${d.pontuacao_baixa} com pontuação baixa`)
  return partes.length ? [`Descartados: ${partes.join('; ')}.`] : []
}
