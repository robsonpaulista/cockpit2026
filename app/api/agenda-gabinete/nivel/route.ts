import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireRouteUser } from '@/lib/supabase/route-auth'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  updates: z
    .array(
      z.object({
        id: z.coerce.number().int().positive(),
        nivel: z.enum(['A', 'B', 'C']).nullable(),
      }),
    )
    .min(1)
    .max(500),
})

/**
 * Grava o nível ajustado manualmente (A/B/C) por liderança.
 * `nivel: null` remove o ajuste e volta ao nível automático.
 */
export async function PATCH(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const { updates } = bodySchema.parse(await request.json())
    const admin = createAdminClient()

    const resultados = await Promise.all(
      updates.map((u) =>
        admin
          .from('territorio_liderancas')
          .update({ nivel_gabinete: u.nivel, updated_at: new Date().toISOString() })
          .eq('id', u.id),
      ),
    )

    const falha = resultados.find((r) => r.error)
    if (falha?.error) {
      const coluna = falha.error.code === '42703' || falha.error.message.includes('nivel_gabinete')
      return NextResponse.json(
        {
          error: coluna
            ? 'Coluna nivel_gabinete não existe. Rode database/add-territorio-liderancas-nivel-gabinete.sql no Supabase.'
            : falha.error.message,
        },
        { status: 500 },
      )
    }

    return NextResponse.json({ ok: true, total: updates.length })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dados inválidos', details: error.flatten() }, { status: 400 })
    }
    console.error('[agenda-gabinete/nivel PATCH]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao salvar nível' },
      { status: 500 },
    )
  }
}
