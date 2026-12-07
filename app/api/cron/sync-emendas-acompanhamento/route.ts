import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { sincronizarAcompanhamento } from '@/lib/services/emendas-acompanhamento-sync'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

/**
 * POST|GET /api/cron/sync-emendas-acompanhamento
 * Authorization: Bearer $CRON_SECRET (o cron da Vercel chama por GET)
 *
 * Atualiza ligações emenda -> plano e, em lote, Transferegov / Obrasgov / PNCP dos planos
 * com consulta mais antiga. Chamadas sucessivas cobrem todos os planos.
 */
export async function POST(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  try {
    const resultado = await sincronizarAcompanhamento(createAdminClient(), { origem: 'cron', orcamentoMs: 105_000 })
    const status = resultado.status === 'em_andamento' ? 409 : resultado.status === 'falha' ? 502 : 200
    return NextResponse.json(resultado, { status })
  } catch (e) {
    console.error('[cron/sync-emendas-acompanhamento]', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erro interno' }, { status: 500 })
  }
}

export async function GET(request: Request) {
  return POST(request)
}
