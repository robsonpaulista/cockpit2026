/**
 * Linhas do ZIP EmendasParlamentares (dados abertos CGU) — sem API key.
 * Geradas por scripts/sync-emendas-portal-linhas.mjs → data/emendas-portal-linhas.json
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  casarEmendaComPortal,
  type EmendaParaPortal,
  type EmendaPortalCgu,
  type ResultadoPortalEmenda,
} from '@/lib/services/portal-transparencia-emendas'

const DATA_FILE = path.join(process.cwd(), 'data', 'emendas-portal-linhas.json')

export type EmendasPortalLinhasPayload = {
  geradoEm: string
  fonte: string
  fonteUrl: string
  autorFiltro: string
  anos: string[]
  qtd: number
  qtdPorFavorecido?: number
  qtdResumo?: number
  qtdPlanosTe?: number
  qtdParcerias?: number
  linhas: EmendaPortalCgu[]
}

let memoryCache: { payload: EmendasPortalLinhasPayload; loadedAt: number } | null = null
const MEMORY_TTL_MS = 5 * 60 * 1000

export async function loadEmendasPortalLinhas(): Promise<EmendasPortalLinhasPayload> {
  const now = Date.now()
  if (memoryCache && now - memoryCache.loadedAt < MEMORY_TTL_MS) {
    return memoryCache.payload
  }
  const raw = await readFile(DATA_FILE, 'utf8')
  const parsed = JSON.parse(raw) as EmendasPortalLinhasPayload
  const payload: EmendasPortalLinhasPayload = {
    ...parsed,
    linhas: (parsed.linhas ?? []).map((l) => {
      const bruto = (l as EmendaPortalCgu).bruto ?? (l as unknown as Record<string, unknown>)
      const origem =
        (typeof (l as { origem?: string }).origem === 'string' ? (l as { origem?: string }).origem : null) ??
        (typeof bruto.origem === 'string' ? bruto.origem : null)
      return {
        codigoEmenda: l.codigoEmenda ?? '',
        ano: l.ano ?? null,
        autor: l.autor ?? null,
        nomeAutor: l.autor ?? l.nomeAutor ?? null,
        tipoEmenda: l.tipoEmenda ?? null,
        localidadeDoGasto: l.municipio ?? l.localidadeDoGasto ?? null,
        municipio: l.municipio ?? null,
        uf: l.uf ?? null,
        funcao: l.funcao ?? null,
        valorEmpenhado: l.valorEmpenhado ?? null,
        valorLiquidado: l.valorLiquidado ?? null,
        valorPago: l.valorPago ?? null,
        origem,
        bruto,
      }
    }),
  }
  memoryCache = { payload, loadedAt: now }
  return payload
}

export function invalidateEmendasPortalLinhasCache(): void {
  memoryCache = null
}

/** Cruza uma emenda do cadastro com os dados coletados do Portal da Transparência. */
export function resultadoPortalDoZip(
  emenda: EmendaParaPortal,
  linhas: EmendaPortalCgu[],
  meta: { geradoEm: string; fonte: string },
): ResultadoPortalEmenda {
  const consultas = casarEmendaComPortal(emenda, linhas)
  const codigos = [...new Set(consultas.map((c) => c.codigoEmenda).filter(Boolean))]
  return {
    estado: consultas.length > 0 ? 'encontrada' : 'nao_encontrada',
    motivo:
      consultas.length > 0
        ? `Achou no Portal da Transparência: ${codigos.join(', ') || `${consultas.length} linha(s)`}.`
        : 'Sem casamento 1:1 no Portal para esta linha do cadastro. No site a emenda do autor aparece por código; aqui o recorte pode ser só município/órgão com outro valor.',
    consultas,
    consultadoEm: meta.geradoEm || new Date().toISOString(),
  }
}
