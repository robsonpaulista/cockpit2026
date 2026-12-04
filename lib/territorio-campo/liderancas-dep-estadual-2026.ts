/**
 * Cruza lideranças (dep. estadual do cadastro) com votos nominais 2026
 * do deputado estadual no município da liderança, e anexa a votação do Jadyel
 * (Dep. Federal 2026) na mesma cidade.
 */

import {
  scoreCorrespondenciaNomeCandidato,
} from '@/lib/candidato-nome-correspondencia'
import { JADYEL_URNA_DEP_FEDERAL_2026 } from '@/lib/jadyel-federal-2022-pi-votos'
import { extrairDepEstadualDeLideranca } from '@/lib/planilha-dep-estadual-lideranca'
import {
  CANDIDATO_FEDERAL_NUMERO_2026,
  parseVotosEleicao,
  type ResultadoEleicao,
} from '@/lib/resumo-eleicoes-dados'
import { normalizeMunicipioChaveVotacao } from '@/lib/votacao-secao'

export type LiderancaDepEstadual2026Fonte = {
  id: number
  municipio: string
  nome: string
  cargo: string
  depEstadual?: string | null
  liderancaAtual?: string | null
  emDialogo?: boolean
}

export type LiderancaDepEstadual2026Row = {
  id: number
  municipio: string
  nome: string
  cargo: string
  liderancaAtual: string
  emDialogo: boolean
  /** Nome do dep. estadual no cadastro (coluna ou cargo). */
  depEstadual: string
  /** Nome de urna casado no resultado 2026, se houver. */
  urnaMatch: string | null
  nomeCandidato: string | null
  numeroUrna: string | null
  partido: string | null
  situacao: string | null
  votos2026: number | null
  /** Votos nominais do Jadyel (Dep. Federal 2026) no município da liderança. */
  votosJadyel2026: number | null
  matchScore: number | null
}

const SCORE_MINIMO = 75

function melhorCandidatoNaCidade(
  candidatos: readonly ResultadoEleicao[],
  alvo: string,
): { candidato: ResultadoEleicao; score: number } | null {
  let melhor: ResultadoEleicao | null = null
  let melhorScore = 0

  for (const item of candidatos) {
    const score = Math.max(
      scoreCorrespondenciaNomeCandidato(item.nomeUrnaCandidato, alvo),
      scoreCorrespondenciaNomeCandidato(item.nomeCandidato, alvo),
    )
    if (score > melhorScore) {
      melhorScore = score
      melhor = item
    }
  }

  if (!melhor || melhorScore < SCORE_MINIMO) return null
  return { candidato: melhor, score: melhorScore }
}

function indexarEstaduaisPorMunicipio(
  linhas: readonly ResultadoEleicao[],
): Map<string, ResultadoEleicao[]> {
  const mapa = new Map<string, ResultadoEleicao[]>()
  for (const item of linhas) {
    if (item.anoEleicao !== '2026') continue
    if (!/estadual/i.test(item.cargo || '')) continue
    const chave = normalizeMunicipioChaveVotacao(item.municipio)
    if (!chave) continue
    const lista = mapa.get(chave) ?? []
    lista.push(item)
    mapa.set(chave, lista)
  }
  return mapa
}

function ehJadyelFederal2026(item: ResultadoEleicao): boolean {
  if (item.anoEleicao !== '2026') return false
  if (!/federal/i.test(item.cargo || '')) return false
  const numero = String(item.numeroUrna || '').trim()
  if (numero === CANDIDATO_FEDERAL_NUMERO_2026) return true
  const urna = String(item.nomeUrnaCandidato || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .trim()
  const alvo = JADYEL_URNA_DEP_FEDERAL_2026.toUpperCase()
  return urna === alvo || urna.startsWith(`${alvo} `) || urna.includes('JADYEL')
}

/** Votos nominais do Jadyel (Dep. Federal 2026) indexados por município. */
export function indexarVotosJadyelFederalPorMunicipio(
  linhas: readonly ResultadoEleicao[],
): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const item of linhas) {
    if (!ehJadyelFederal2026(item)) continue
    const chave = normalizeMunicipioChaveVotacao(item.municipio)
    if (!chave) continue
    mapa.set(chave, parseVotosEleicao(item.quantidadeVotosNominais))
  }
  return mapa
}

/** Monta a lista flat: liderança × dep. estadual × votos 2026 × Jadyel na cidade. */
export function buildLiderancasDepEstadual2026Rows(
  liderancas: readonly LiderancaDepEstadual2026Fonte[],
  votacao2026: readonly ResultadoEleicao[],
): LiderancaDepEstadual2026Row[] {
  const porMunicipio = indexarEstaduaisPorMunicipio(votacao2026)
  const votosJadyelPorMunicipio = indexarVotosJadyelFederalPorMunicipio(votacao2026)

  return liderancas.map((lider) => {
    const depEstadual = extrairDepEstadualDeLideranca({
      nome: lider.nome,
      cargo: lider.cargo,
      depEstadual: lider.depEstadual,
    })
    const chave = normalizeMunicipioChaveVotacao(lider.municipio)
    const votosJadyel =
      chave && votosJadyelPorMunicipio.has(chave)
        ? (votosJadyelPorMunicipio.get(chave) ?? null)
        : null

    const base: LiderancaDepEstadual2026Row = {
      id: lider.id,
      municipio: lider.municipio,
      nome: lider.nome,
      cargo: lider.cargo,
      liderancaAtual: String(lider.liderancaAtual || ''),
      emDialogo: Boolean(lider.emDialogo),
      depEstadual,
      urnaMatch: null,
      nomeCandidato: null,
      numeroUrna: null,
      partido: null,
      situacao: null,
      votos2026: null,
      votosJadyel2026: votosJadyel,
      matchScore: null,
    }

    if (!depEstadual) return base

    const candidatos = chave ? porMunicipio.get(chave) : undefined
    if (!candidatos?.length) return base

    const match = melhorCandidatoNaCidade(candidatos, depEstadual)
    if (!match) return base

    return {
      ...base,
      urnaMatch: match.candidato.nomeUrnaCandidato || null,
      nomeCandidato: match.candidato.nomeCandidato || null,
      numeroUrna: match.candidato.numeroUrna || null,
      partido: match.candidato.partido || null,
      situacao: match.candidato.situacao || null,
      votos2026: parseVotosEleicao(match.candidato.quantidadeVotosNominais),
      matchScore: match.score,
    }
  })
}
