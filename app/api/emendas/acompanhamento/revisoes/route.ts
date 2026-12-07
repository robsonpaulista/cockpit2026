import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ensureEmendasAccess } from '@/lib/auth-emendas'

export const dynamic = 'force-dynamic'

const ACOES = new Set(['confirmar', 'rejeitar', 'desfazer'])

/**
 * POST /api/emendas/acompanhamento/revisoes
 * Body: { alvo: 'candidato' | 'destinacao', id, acao, justificativa, evidencia? }
 * Executa com a sessão do usuário: a função SQL registra responsável e data, valida a
 * justificativa e grava o histórico. Nunca há confirmação automática.
 */
export async function POST(request: Request) {
  const supabase = createClient()
  const acesso = await ensureEmendasAccess(supabase)
  if (acesso instanceof NextResponse) return acesso

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Corpo inválido' }, { status: 400 })
  const b = body as Record<string, unknown>
  const alvo = b.alvo
  const id = typeof b.id === 'string' ? b.id : ''
  const acao = typeof b.acao === 'string' ? b.acao : ''
  const justificativa = typeof b.justificativa === 'string' ? b.justificativa.trim() : ''
  const evidencia = typeof b.evidencia === 'string' ? b.evidencia.trim() : ''

  if (alvo !== 'candidato' && alvo !== 'destinacao') return NextResponse.json({ error: 'alvo inválido' }, { status: 400 })
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'id inválido' }, { status: 400 })
  if (!ACOES.has(acao)) return NextResponse.json({ error: 'acao inválida' }, { status: 400 })
  if (justificativa.length < 5) return NextResponse.json({ error: 'Justificativa obrigatória (mínimo 5 caracteres).' }, { status: 400 })

  const funcao = alvo === 'candidato' ? 'emendas_revisar_candidato' : 'emendas_revisar_destinacao'
  const params =
    alvo === 'candidato'
      ? { p_candidato_id: id, p_acao: acao, p_justificativa: justificativa, p_evidencia: evidencia || null }
      : { p_destinacao_id: id, p_acao: acao, p_justificativa: justificativa, p_evidencia: evidencia || null }

  const { data, error } = await supabase.rpc(funcao, params)
  if (error) {
    const status = error.code === '42501' ? 403 : error.code === 'P0002' ? 404 : error.code === '22023' ? 409 : 500
    return NextResponse.json({ error: error.message }, { status })
  }
  return NextResponse.json({ registro: data })
}
