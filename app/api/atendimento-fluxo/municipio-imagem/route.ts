import { NextRequest, NextResponse } from 'next/server'
import { requireRouteUser } from '@/lib/supabase/route-auth'
import { buscarImagemMunicipio } from '@/lib/municipio-imagem-cidade'

export const dynamic = 'force-dynamic'
export const maxDuration = 45

function proxyUrl(original: string): string {
  return `/api/atendimento-fluxo/municipio-imagem/arquivo?u=${encodeURIComponent(original)}`
}

/** Foto real do município para a etapa Boas-vindas. */
export async function GET(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  const municipio = request.nextUrl.searchParams.get('municipio')?.trim()
  if (!municipio) {
    return NextResponse.json({ error: 'Informe municipio' }, { status: 400 })
  }

  try {
    const imagem = await buscarImagemMunicipio(municipio)
    if (!imagem) {
      return NextResponse.json({
        ok: true,
        encontrada: false,
        municipio,
        url: null,
        urlOriginal: null,
        candidatos: [],
        fonte: 'fallback',
        titulo: null,
        contexto: null,
        semFoto: true,
      })
    }

    const originais = (imagem.candidatos?.length ? imagem.candidatos : imagem.url ? [imagem.url] : []).filter(
      Boolean,
    ) as string[]
    const urlOriginal = originais[0] ?? imagem.url
    // Cliente tenta URL direta primeiro; proxy fica como plano B (hotlink).
    const candidatos = originais.flatMap((original) => [original, proxyUrl(original)])

    return NextResponse.json({
      ok: true,
      encontrada: Boolean(urlOriginal),
      municipio,
      url: urlOriginal,
      urlOriginal,
      candidatos,
      fonte: imagem.fonte,
      titulo: imagem.titulo ?? null,
      contexto: imagem.contexto ?? null,
      semFoto: Boolean(imagem.semFoto) || !urlOriginal,
    })
  } catch (error) {
    console.error('[atendimento-fluxo/municipio-imagem]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao buscar imagem do município' },
      { status: 500 },
    )
  }
}
