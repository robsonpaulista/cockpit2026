import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireRouteUser } from '@/lib/supabase/route-auth'
import { getTerritorioDesenvolvimentoPI } from '@/lib/piaui-territorio-desenvolvimento'
import { normalizeMunicipioNome } from '@/lib/piaui-regiao'
import { getEleitoradoByCity } from '@/lib/eleitores'
import { isLiderancaAtualSim, resolveLiderancaEmDialogo } from '@/lib/territorio-lideranca-atual'
import { carregarVotacaoDeputados2026 } from '@/lib/services/votacao-deputados-2026-store'
import {
  montarLideranca,
  type LiderancaBase,
  type NivelGabinete,
  type PapelLideranca,
} from '@/lib/agenda-gabinete'

export const dynamic = 'force-dynamic'

type LiderancaDbRow = {
  id: number
  municipio: string
  lideranca: string
  lideranca_atual: string | null
  cargo_2020: string | null
  cargo_2024: string | null
  em_dialogo: boolean | null
  ativo: boolean | null
  nivel_gabinete?: string | null
}

const COLUNAS_BASE =
  'id, municipio, lideranca, lideranca_atual, cargo_2020, cargo_2024, em_dialogo, ativo'
const COLUNA_NIVEL = 'nivel_gabinete'

/** Registros que são grupos de votos, e não lideranças pessoais. */
const NOMES_NAO_LIDERANCA = ['VOTOS ESPONTANEOS', 'JADYEL, FAMILIA, AMIGOS E COLABORADORES']

function normalizarNome(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
}

function ehLiderancaPessoal(nome: string): boolean {
  return !NOMES_NAO_LIDERANCA.includes(normalizarNome(nome))
}

function nivelValido(valor: string | null | undefined): NivelGabinete | null {
  return valor === 'A' || valor === 'B' || valor === 'C' ? valor : null
}

function inferirPapel(cargo2024: string | null, cargo2020: string | null): PapelLideranca {
  const texto = `${cargo2024 ?? ''} ${cargo2020 ?? ''}`.toUpperCase()
  if (/\bEX[\s-]*PREFEIT/.test(texto)) return 'Ex-prefeito'
  if (/\bVICE[\s-]*PREFEIT/.test(texto)) return 'Vice-prefeito'
  if (/\bPREFEIT/.test(texto)) return 'Prefeito'
  if (/DEP(\.|UTADO)?\s*ESTADUAL|DEPUTADO\s+ESTADUAL/.test(texto)) return 'Deputado estadual'
  if (/\bVEREADOR/.test(texto)) return 'Vereador'
  return 'Liderança'
}

/** Votos nominais de Jadyel (Deputado Federal 2026) e total de válidos federais por município. */
async function carregarVotosFederal2026(): Promise<{
  jadyel: Map<string, number>
  validos: Map<string, number>
}> {
  const jadyel = new Map<string, number>()
  const validos = new Map<string, number>()

  const linhas = await carregarVotacaoDeputados2026()
  for (const row of linhas) {
    if (row.cargo !== 'Deputado Federal') continue
    const votos = Number(row.quantidadeVotosNominais) || 0
    if (votos <= 0) continue

    const key = normalizeMunicipioNome(row.municipio)
    validos.set(key, (validos.get(key) ?? 0) + votos)

    const nome = `${row.nomeUrnaCandidato} ${row.nomeCandidato}`.toUpperCase()
    if (nome.includes('JADYEL')) {
      jadyel.set(key, (jadyel.get(key) ?? 0) + votos)
    }
  }
  return { jadyel, validos }
}

/** Busca as lideranças; se a coluna de nível ainda não existir, segue sem ajustes salvos. */
async function buscarLiderancas(): Promise<{
  rows: LiderancaDbRow[]
  colunaNivelDisponivel: boolean
  error: string | null
}> {
  const admin = createAdminClient()
  const comNivel = await admin
    .from('territorio_liderancas')
    .select(`${COLUNAS_BASE}, ${COLUNA_NIVEL}`)
    .neq('ativo', false)
    .order('municipio', { ascending: true })

  if (!comNivel.error) {
    return { rows: (comNivel.data ?? []) as LiderancaDbRow[], colunaNivelDisponivel: true, error: null }
  }

  const semNivel = await admin
    .from('territorio_liderancas')
    .select(COLUNAS_BASE)
    .neq('ativo', false)
    .order('municipio', { ascending: true })

  if (semNivel.error) {
    return { rows: [], colunaNivelDisponivel: false, error: semNivel.error.message }
  }
  return {
    rows: (semNivel.data ?? []) as LiderancaDbRow[],
    colunaNivelDisponivel: false,
    error: null,
  }
}

export async function GET() {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  try {
    const [{ rows, colunaNivelDisponivel, error }, votos] = await Promise.all([
      buscarLiderancas(),
      carregarVotosFederal2026(),
    ])

    if (error) {
      return NextResponse.json(
        { error: 'Erro ao carregar lideranças da agenda', details: error },
        { status: 500 },
      )
    }

    const liderancas = rows
      .filter((r) => {
        if (!(r.lideranca || '').trim()) return false
        if (!ehLiderancaPessoal(r.lideranca)) return false
        return (
          isLiderancaAtualSim(r.lideranca_atual) ||
          resolveLiderancaEmDialogo(r.lideranca_atual, r.em_dialogo)
        )
      })
      .map((r) => {
        const municipio = (r.municipio || '').trim()
        const key = normalizeMunicipioNome(municipio)
        const votosJadyel2026 = votos.jadyel.get(key) ?? 0
        const validos = votos.validos.get(key) ?? 0

        const base: LiderancaBase = {
          id: r.id,
          nome: (r.lideranca || '').trim(),
          municipio,
          territorio: getTerritorioDesenvolvimentoPI(municipio) ?? 'Outros',
          papel: inferirPapel(r.cargo_2024, r.cargo_2020),
          cargoOriginal: r.cargo_2024 || r.cargo_2020 || null,
          votosJadyel2026,
          eleitorado: getEleitoradoByCity(municipio) ?? 0,
          pctProporcional:
            validos > 0 && votosJadyel2026 > 0
              ? Number(((votosJadyel2026 / validos) * 100).toFixed(1))
              : 0,
          emDialogo: resolveLiderancaEmDialogo(r.lideranca_atual, r.em_dialogo),
        }
        const ajuste = colunaNivelDisponivel ? nivelValido(r.nivel_gabinete) : null
        return montarLideranca(base, ajuste)
      })

    return NextResponse.json({ liderancas, colunaNivelDisponivel })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
