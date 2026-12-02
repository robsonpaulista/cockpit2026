import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireRouteUser } from '@/lib/supabase/route-auth'

export const dynamic = 'force-dynamic'

export type SlotOverrideRow = {
  data: string
  inicio: string
  lideranca_id: number | null
  nota: string | null
}

const slotSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  inicio: z.string().regex(/^\d{2}:\d{2}$/),
  liderancaId: z.number().int().positive().nullable(),
  nota: z.string().max(240).nullable().optional(),
})

const putSchema = z.object({
  slots: z.array(slotSchema).min(1).max(20),
})

const deleteSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  inicio: z.string().regex(/^\d{2}:\d{2}$/),
})

function ehTabelaAusente(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    String(error.message ?? '').includes('agenda_gabinete_slots')
  )
}

export async function GET() {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('agenda_gabinete_slots')
      .select('data, inicio, lideranca_id, nota')
      .order('data', { ascending: true })

    if (error) {
      if (ehTabelaAusente(error)) {
        return NextResponse.json({ slots: [], tabelaDisponivel: false })
      }
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      slots: (data ?? []) as SlotOverrideRow[],
      tabelaDisponivel: true,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno' },
      { status: 500 },
    )
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const { slots } = putSchema.parse(await request.json())
    const admin = createAdminClient()
    const now = new Date().toISOString()

    const payload = slots.map((s) => ({
      data: s.data,
      inicio: s.inicio,
      lideranca_id: s.liderancaId,
      nota: s.nota?.trim() || null,
      updated_at: now,
    }))

    const { error } = await admin
      .from('agenda_gabinete_slots')
      .upsert(payload, { onConflict: 'data,inicio' })

    if (error) {
      return NextResponse.json(
        {
          error: ehTabelaAusente(error)
            ? 'Tabela agenda_gabinete_slots não existe. Rode database/create-agenda-gabinete-slots.sql no Supabase.'
            : error.message,
        },
        { status: 500 },
      )
    }

    return NextResponse.json({ ok: true, total: payload.length })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dados inválidos', details: error.flatten() }, { status: 400 })
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao salvar horário' },
      { status: 500 },
    )
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const { data, inicio } = deleteSchema.parse(await request.json())
    const admin = createAdminClient()
    const { error } = await admin
      .from('agenda_gabinete_slots')
      .delete()
      .eq('data', data)
      .eq('inicio', inicio)

    if (error) {
      return NextResponse.json(
        {
          error: ehTabelaAusente(error)
            ? 'Tabela agenda_gabinete_slots não existe. Rode database/create-agenda-gabinete-slots.sql no Supabase.'
            : error.message,
        },
        { status: 500 },
      )
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dados inválidos', details: error.flatten() }, { status: 400 })
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao restaurar horário' },
      { status: 500 },
    )
  }
}
