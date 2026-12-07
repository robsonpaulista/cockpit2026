import type { PainelAcompanhamento } from '@/lib/transferegov-especiais/persistencia'

async function lerJson(res: Response): Promise<Record<string, unknown>> {
  const json: unknown = await res.json().catch(() => null)
  return json && typeof json === 'object' ? (json as Record<string, unknown>) : {}
}

export class PainelIndisponivelError extends Error {
  constructor(
    message: string,
    readonly tabelasAusentes: boolean,
  ) {
    super(message)
  }
}

export async function fetchPainelAcompanhamento(): Promise<PainelAcompanhamento> {
  const res = await fetch('/api/emendas/acompanhamento', { cache: 'no-store' })
  const json = await lerJson(res)
  if (!res.ok) {
    throw new PainelIndisponivelError(
      typeof json.error === 'string' ? json.error : 'Erro ao carregar o acompanhamento.',
      json.tabelasAusentes === true,
    )
  }
  return json as unknown as PainelAcompanhamento
}

export type RespostaSincronizacao = {
  ok: boolean
  status: 'completo' | 'parcial' | 'falha' | 'em_andamento'
  totais: Record<string, number>
  erros: string[]
  mensagem?: string
}

export async function sincronizarAcompanhamento(idPlano?: number): Promise<RespostaSincronizacao> {
  const res = await fetch('/api/emendas/acompanhamento/sincronizar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(idPlano != null ? { idPlano } : {}),
  })
  const json = await lerJson(res)
  if (!res.ok && res.status !== 409 && res.status !== 502) {
    throw new Error(typeof json.error === 'string' ? json.error : 'Erro ao sincronizar.')
  }
  return json as unknown as RespostaSincronizacao
}

export type AcaoRevisao = 'confirmar' | 'rejeitar' | 'desfazer'

export async function revisarRegistro(input: {
  alvo: 'candidato' | 'destinacao'
  id: string
  acao: AcaoRevisao
  justificativa: string
  evidencia?: string
}): Promise<void> {
  const res = await fetch('/api/emendas/acompanhamento/revisoes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!res.ok) {
    const json = await lerJson(res)
    throw new Error(typeof json.error === 'string' ? json.error : 'Erro ao registrar a revisão.')
  }
}
