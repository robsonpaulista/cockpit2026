import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTerritorioDesenvolvimentoPI } from '@/lib/piaui-territorio-desenvolvimento'
import { normalizeMunicipioNome } from '@/lib/piaui-regiao'
import {
  isLiderancaAtualSim,
  resolveLiderancaEmDialogo,
} from '@/lib/territorio-lideranca-atual'
import { carregarVotacaoDeputados2026 } from '@/lib/services/votacao-deputados-2026-store'
import {
  calcularNotaPesoRegionalInicial,
  calcularNotaSensibilidadeInicial,
  calcularNotaVotacaoInicial,
  inferirPapelLideranca,
  type LiderancaGabineteBase,
} from '@/lib/agenda-gabinete'

type LiderancaDbRow = {
  id: number
  municipio: string
  lideranca: string
  lideranca_atual: string | null
  cargo_2020: string | null
  cargo_2024: string | null
  votacao_final_2022: number | null
  expectativa_jadyel_2026: number | null
  em_dialogo: boolean | null
  ativo: boolean | null
}

async function carregarVotosJadyel2026PorMunicipio(): Promise<{
  jadyelPorMunicipio: Map<string, number>
  validosFedPorMunicipio: Map<string, number>
}> {
  const jadyelPorMunicipio = new Map<string, number>()
  const validosFedPorMunicipio = new Map<string, number>()

  const linhas = await carregarVotacaoDeputados2026()
  for (const row of linhas) {
    if (row.cargo !== 'Deputado Federal') continue
    const votos = Number(row.quantidadeVotosNominais) || 0
    if (votos <= 0) continue

    const key = normalizeMunicipioNome(row.municipio)
    validosFedPorMunicipio.set(key, (validosFedPorMunicipio.get(key) ?? 0) + votos)

    const nomeBusca = `${row.nomeUrnaCandidato} ${row.nomeCandidato}`.toUpperCase()
    if (nomeBusca.includes('JADYEL')) {
      jadyelPorMunicipio.set(key, (jadyelPorMunicipio.get(key) ?? 0) + votos)
    }
  }

  return { jadyelPorMunicipio, validosFedPorMunicipio }
}

export async function GET() {
  try {
    const supabase = createAdminClient()
    const [{ data, error }, { jadyelPorMunicipio, validosFedPorMunicipio }] = await Promise.all([
      supabase
        .from('territorio_liderancas')
        .select(
          'id, municipio, lideranca, lideranca_atual, cargo_2020, cargo_2024, votacao_final_2022, expectativa_jadyel_2026, em_dialogo, ativo',
        )
        .neq('ativo', false)
        .order('municipio', { ascending: true }),
      carregarVotosJadyel2026PorMunicipio(),
    ])

    if (error) {
      return NextResponse.json(
        { error: 'Erro ao carregar lideranças do gabinete', details: error.message },
        { status: 500 },
      )
    }

    const rows = (data ?? []) as LiderancaDbRow[]

    const liderancas: LiderancaGabineteBase[] = rows
      .filter((r) => {
        const nome = (r.lideranca || '').trim()
        if (!nome) return false
        const atualSim = isLiderancaAtualSim(r.lideranca_atual)
        const emDialogo = resolveLiderancaEmDialogo(r.lideranca_atual, r.em_dialogo)
        return atualSim || emDialogo
      })
      .map((r) => {
        const nome = (r.lideranca || '').trim()
        const municipio = (r.municipio || '').trim()
        const municipioKey = normalizeMunicipioNome(municipio)
        const territorio = getTerritorioDesenvolvimentoPI(municipio) ?? 'Outros'
        const papel = inferirPapelLideranca(r.cargo_2024, r.cargo_2020)

        // Resultado oficial 2026 (Jadyel Deputado Federal no município)
        const votosJadyel2026 = jadyelPorMunicipio.get(municipioKey) ?? 0
        const votosValidosFed2026 = validosFedPorMunicipio.get(municipioKey) ?? 0

        const votos2022 = Number(r.votacao_final_2022 ?? 0) || 0
        const expectativa2026 = Number(r.expectativa_jadyel_2026 ?? 0) || 0
        const votosReferencia = votosJadyel2026

        const pctProporcional =
          votosValidosFed2026 > 0 && votosJadyel2026 > 0
            ? Math.min(100, Number(((votosJadyel2026 / votosValidosFed2026) * 100).toFixed(1)))
            : 0

        const emDialogo = resolveLiderancaEmDialogo(r.lideranca_atual, r.em_dialogo)
        const notaVotacaoInicial = calcularNotaVotacaoInicial(pctProporcional, votosReferencia)
        const notaSensibilidadeInicial = calcularNotaSensibilidadeInicial(papel, emDialogo)
        const notaPesoRegionalInicial = calcularNotaPesoRegionalInicial(papel, votosReferencia)

        return {
          id: r.id,
          nome,
          municipio,
          territorio,
          papel,
          cargoOriginal: r.cargo_2024 || r.cargo_2020 || null,
          votosReferencia,
          votos2022,
          expectativa2026,
          votosValidosEstimados: votosValidosFed2026,
          pctProporcional,
          emDialogo,
          notaVotacaoInicial,
          notaSensibilidadeInicial,
          notaPesoRegionalInicial,
        }
      })

    return NextResponse.json({
      liderancas,
      total: liderancas.length,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
