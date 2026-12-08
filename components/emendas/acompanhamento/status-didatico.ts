import type { Emenda } from '@/lib/services/emendas-client'
import type { EstadoPortalUi, EscopoModalidade } from '@/lib/transferegov-especiais/classificacao-modalidade'
import type { EstadoSinal, FichaEmenda, SinalId } from '@/lib/transferegov-especiais/types'
import { ROTULO_SINAL_CURTO, type EstadoLinha } from '@/components/emendas/acompanhamento/rotulos'
import type { NoTrilha } from '@/components/emendas/acompanhamento/trilha-sinais'

/** Colunas da trilha de evidências (após Valor). */
export const COLUNAS_TRILHA = [
  { id: 'pagamento' as const, rotulo: 'Pagamento' },
  { id: 'plano_trabalho' as const, rotulo: 'Plano' },
  { id: 'relatorio_gestao' as const, rotulo: 'Relatório' },
  { id: 'contrato' as const, rotulo: 'Contrato' },
  { id: 'obra_fisica' as const, rotulo: 'Obra' },
]

export type EtapaTrilhaId = (typeof COLUNAS_TRILHA)[number]['id']

/** Identificadores curtos extraídos do nome da emenda (cadastro). */
const TIPO_IDENTIFICADORES: ReadonlyArray<{ id: string; re: RegExp }> = [
  { id: 'RP1', re: /\brp\s*1\b/i },
  { id: 'RP2', re: /\brp\s*2\b/i },
  { id: 'RP6', re: /\brp\s*6\b/i },
  { id: 'RP7', re: /\brp\s*7\b/i },
  { id: 'RP8', re: /\brp\s*8\b/i },
  { id: 'Extra', re: /\bextra\b/i },
  { id: 'Indicacoes', re: /\bindica(?:c|ç)(?:o|õ)e?s?\b/i },
]

/** Tipo = RP1/RP2/RP6/RP7/RP8/Extra/Indicacoes, lido do nome da emenda. */
export function rotuloTipoCadastro(emenda: Pick<Emenda, 'emenda' | 'bloco'>): string {
  const nome = (emenda.emenda ?? '').trim()
  const bloco = (emenda.bloco ?? '').trim()
  for (const fonte of [nome, bloco]) {
    if (!fonte) continue
    for (const t of TIPO_IDENTIFICADORES) {
      if (t.re.test(fonte)) return t.id
    }
  }
  return '—'
}

/** Check simples: pagamento localizado em fontes externas (hint lista quais). */
export type CheckPagamento = {
  ok: boolean
  fontes: string[]
  hint: string
}

export function checkPagamentoLocalizado(input: {
  estadoPortal: EstadoPortalUi
  ficha: FichaEmenda | null
}): CheckPagamento {
  const fontes: string[] = []

  const sinal = input.ficha?.sinais.find((s) => s.id === 'pagamento')
  if (sinal?.estado === 'confirmado') fontes.push('Transferegov')

  if (input.estadoPortal === 'encontrada') fontes.push('Portal da Transparência')

  if (fontes.length === 0) {
    return {
      ok: false,
      fontes,
      hint: 'Pagamento ainda não localizado no Transferegov nem no Portal da Transparência.',
    }
  }

  return {
    ok: true,
    fontes,
    hint: `Pagamento localizado no ${fontes.join(' e no ')}.`,
  }
}

/** Check simples: plano de trabalho no Transferegov (só RP6 TE). */
export function checkPlanoTrabalho(input: {
  escopo: EscopoModalidade
  estado: EstadoLinha
  idPlano: number | string | null | undefined
  motivoLigacao?: string | null
}): CheckPagamento {
  if (input.escopo !== 'contemplada') {
    return {
      ok: false,
      fontes: [],
      hint: 'Plano de trabalho no Transferegov Especial só se aplica a RP6 Transferência Especial.',
    }
  }

  const id = input.idPlano != null && String(input.idPlano).trim() !== '' ? String(input.idPlano) : null
  const temPlano =
    Boolean(id) ||
    input.estado === 'ligada' ||
    input.estado === 'confirmada' ||
    input.estado === 'provavel' ||
    input.estado === 'ambigua'

  if (!temPlano) {
    if (input.estado === 'nao_sincronizada') {
      return { ok: false, fontes: [], hint: 'Plano de trabalho ainda não sincronizado no Transferegov.' }
    }
    return { ok: false, fontes: [], hint: 'Plano de trabalho ainda não localizado no Transferegov.' }
  }

  const partes = [
    id ? `Plano de trabalho localizado no Transferegov (${id}).` : 'Plano de trabalho localizado no Transferegov.',
  ]
  if (input.estado === 'provavel' || input.estado === 'ambigua') {
    partes.push(input.motivoLigacao?.trim() || 'Vale revisar a ligação.')
  } else if (input.motivoLigacao?.trim()) {
    partes.push(input.motivoLigacao.trim())
  }

  return { ok: true, fontes: ['Transferegov'], hint: partes.join(' ') }
}

/** Check de uma etapa da trilha (✓ = confirmado / localizado). */
export function checkEtapaTrilha(
  id: EtapaTrilhaId,
  input: {
    estadoPortal: EstadoPortalUi
    escopo: EscopoModalidade
    estado: EstadoLinha
    ficha: FichaEmenda | null
    idPlano?: number | string | null
    motivoLigacao?: string | null
  },
): CheckPagamento {
  if (id === 'pagamento') return checkPagamentoLocalizado(input)
  if (id === 'plano_trabalho') return checkPlanoTrabalho(input)

  const sinal = input.ficha?.sinais.find((s) => s.id === (id as SinalId))
  const estado = sinal?.estado ?? 'nao_testado'
  const rotulo = ROTULO_SINAL_CURTO[estado]
  if (estado === 'confirmado') {
    return {
      ok: true,
      fontes: [sinal?.fonte || 'Transferegov'].filter(Boolean),
      hint: sinal?.resumo?.trim() || `${rotulo}.`,
    }
  }
  return {
    ok: false,
    fontes: [],
    hint: sinal?.resumo?.trim() || rotulo,
  }
}

type InputEtapa = Parameters<typeof checkEtapaTrilha>[1]

/** Nós da trilha (círculos) alinhados aos checks Portal/TE + sinais da ficha. */
export function nosTrilhaDaLinha(input: InputEtapa): NoTrilha[] {
  return COLUNAS_TRILHA.map(({ id, rotulo }) => {
    const check = checkEtapaTrilha(id, input)
    if (check.ok) {
      return { id, rotulo, estado: 'confirmado' as const, badge: null }
    }

    const sinal = input.ficha?.sinais.find((s) => s.id === id)
    if (sinal && sinal.estado !== 'confirmado') {
      return { id, rotulo, estado: sinal.estado, badge: null }
    }

    let estado: EstadoSinal = 'nao_testado'
    if (id === 'pagamento') {
      if (input.estadoPortal === 'nao_encontrada') estado = 'nao_encontrado'
      else if (input.estadoPortal === 'indisponivel') estado = 'sem_dados'
    } else if (id === 'plano_trabalho' && input.escopo === 'contemplada') {
      if (input.estado === 'nao_encontrada' || input.estado === 'rejeitada') estado = 'nao_encontrado'
    }

    return { id, rotulo, estado, badge: null }
  })
}
