import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ensureEmendasAccess } from '@/lib/auth-emendas'
import { carregarPainel, TabelasAusentesError } from '@/lib/services/emendas-acompanhamento-painel'

export const dynamic = 'force-dynamic'

/**
 * GET /api/emendas/acompanhamento
 * Lê só dados persistidos (destinações, fichas, candidatos, revisões, sincronizações).
 * Nenhuma API externa é chamada aqui; atualização é por cron ou POST /sincronizar.
 */
export async function GET() {
  const supabase = createClient()
  const acesso = await ensureEmendasAccess(supabase)
  if (acesso instanceof NextResponse) return acesso

  try {
    let admin = null
    try {
      admin = createAdminClient()
    } catch {
      admin = null
    }
    const painel = await carregarPainel(supabase, admin)
    return NextResponse.json(painel)
  } catch (e) {
    if (e instanceof TabelasAusentesError) {
      return NextResponse.json({ error: e.message, tabelasAusentes: true }, { status: 503 })
    }
    console.error('[emendas/acompanhamento]', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erro interno' }, { status: 500 })
  }
}
