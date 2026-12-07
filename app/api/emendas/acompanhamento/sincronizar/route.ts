import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureEmendasAccess } from '@/lib/auth-emendas'
import { sincronizarAcompanhamento } from '@/lib/services/emendas-acompanhamento-sync'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Folga para responder antes do limite da rota. */
const ORCAMENTO_MS = 50_000

/**
 * POST /api/emendas/acompanhamento/sincronizar
 * Body: { idPlano?: number }. Com `idPlano`, atualiza só aquele plano ignorando o cache;
 * sem, roda um lote (respeitando o cache) dentro do tempo disponível.
 */
export async function POST(request: Request) {
  const supabase = createClient()
  const acesso = await ensureEmendasAccess(supabase)
  if (acesso instanceof NextResponse) return acesso

  const body: unknown = await request.json().catch(() => ({}))
  const idBruto = body && typeof body === 'object' ? (body as Record<string, unknown>).idPlano : undefined
  const idPlano = idBruto == null ? undefined : Number(idBruto)
  if (idPlano !== undefined && (!Number.isInteger(idPlano) || idPlano <= 0)) {
    return NextResponse.json({ error: 'idPlano inválido' }, { status: 400 })
  }

  try {
    const resultado = await sincronizarAcompanhamento(createAdminClient(), {
      origem: 'manual',
      usuarioId: acesso.user.id,
      orcamentoMs: ORCAMENTO_MS,
      idPlano,
      forcar: idPlano !== undefined,
    })
    const status = resultado.status === 'em_andamento' ? 409 : resultado.status === 'falha' ? 502 : 200
    return NextResponse.json(resultado, { status })
  } catch (e) {
    console.error('[emendas/acompanhamento/sincronizar]', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erro interno' }, { status: 500 })
  }
}
