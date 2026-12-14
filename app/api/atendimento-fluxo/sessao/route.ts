import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireRouteUser } from '@/lib/supabase/route-auth'

export const dynamic = 'force-dynamic'

const TABLE = 'atendimento_fluxo_sessao'
const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000
/** Índice da etapa boas-vindas em ATENDIMENTO_FLUXO_ETAPAS (município+lideranças unificados). */
const ETAPA_BOAS_VINDAS = 1

const liderancaSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1),
  cargo: z.string().min(1),
  depEstadual: z.string().optional(),
  institucional: z.boolean().optional(),
})

const postSchema = z.object({
  municipio: z.string().trim().min(1),
  liderancas: z.array(liderancaSchema).default([]),
  etapa: z.coerce.number().int().min(0).max(20).optional(),
  origem: z.string().trim().max(40).optional(),
})

type SessaoRow = {
  id: number
  municipio: string
  liderancas: unknown
  etapa: number
  iniciado_por: string | null
  iniciado_por_nome: string | null
  origem: string | null
  updated_at: string
}

function isMissingTableError(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /atendimento_fluxo_sessao/i.test(String(error.message || ''))
  )
}

function mapLiderancas(value: unknown) {
  if (!Array.isArray(value)) return [] as Array<{
    id: string
    nome: string
    cargo: string
    depEstadual?: string
    institucional?: boolean
  }>
  const out: Array<{
    id: string
    nome: string
    cargo: string
    depEstadual?: string
    institucional?: boolean
  }> = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const nome = String(row.nome || '').trim()
    const cargo = String(row.cargo || '').trim() || 'Liderança'
    const id = String(row.id || '').trim() || `${nome}::${cargo}`.toLowerCase()
    if (!nome) continue
    const depEstadual = String(row.depEstadual || '').trim()
    out.push({
      id,
      nome,
      cargo,
      ...(depEstadual ? { depEstadual } : {}),
      ...(row.institucional === true ? { institucional: true } : {}),
    })
  }
  return out
}

function mapSessao(row: SessaoRow) {
  return {
    municipio: String(row.municipio || '').trim(),
    liderancas: mapLiderancas(row.liderancas),
    etapa: Number.isFinite(row.etapa) ? row.etapa : ETAPA_BOAS_VINDAS,
    iniciadoPor: row.iniciado_por,
    iniciadoPorNome: row.iniciado_por_nome,
    origem: row.origem || 'agenda',
    updatedAt: row.updated_at,
  }
}

function sessaoAindaAtiva(updatedAt: string): boolean {
  const ts = new Date(updatedAt).getTime()
  if (!Number.isFinite(ts)) return false
  return Date.now() - ts <= SESSION_MAX_AGE_MS
}

export async function GET() {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const admin = createAdminClient()
    const { data, error } = await admin.from(TABLE).select('*').eq('id', 1).maybeSingle()

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({
          sessao: null,
          warning:
            'Tabela de sessão compartilhada ainda não existe. Rode database/create-atendimento-fluxo-sessao.sql no Supabase.',
        })
      }
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!data) return NextResponse.json({ sessao: null })
    const row = data as SessaoRow
    if (!sessaoAindaAtiva(row.updated_at)) {
      return NextResponse.json({ sessao: null })
    }

    return NextResponse.json({ sessao: mapSessao(row) })
  } catch (error) {
    console.error('[atendimento-fluxo/sessao GET]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao ler sessão' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const body = postSchema.parse(await request.json())
    const admin = createAdminClient()
    const agora = new Date().toISOString()
    const etapa = body.etapa ?? ETAPA_BOAS_VINDAS

    const { data: profile } = await admin
      .from('profiles')
      .select('full_name, email')
      .eq('id', auth.user.id)
      .maybeSingle()

    const nome =
      (profile as { full_name?: string | null; email?: string | null } | null)?.full_name?.trim() ||
      (profile as { email?: string | null } | null)?.email?.trim() ||
      auth.user.email ||
      null

    const payload = {
      id: 1,
      municipio: body.municipio.trim(),
      liderancas: body.liderancas,
      etapa,
      iniciado_por: auth.user.id,
      iniciado_por_nome: nome,
      origem: body.origem?.trim() || 'agenda',
      updated_at: agora,
    }

    const { data, error } = await admin.from(TABLE).upsert(payload, { onConflict: 'id' }).select('*').single()

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          {
            error:
              'Tabela de sessão compartilhada ainda não existe. Rode database/create-atendimento-fluxo-sessao.sql no Supabase.',
          },
          { status: 503 },
        )
      }
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true, sessao: mapSessao(data as SessaoRow) })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Dados inválidos', details: error.flatten() }, { status: 400 })
    }
    console.error('[atendimento-fluxo/sessao POST]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao gravar sessão' },
      { status: 500 },
    )
  }
}
