'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, FileText, Search, Users } from 'lucide-react'
import { FichaDaLideranca } from '@/components/atendimento-fluxo/ficha-da-lideranca'
import { cn } from '@/lib/utils'
import { TseVazio } from '@/components/tse/tse-ui'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { EtapaCabecalho } from '@/components/atendimento-fluxo/etapa-cabecalho'
import { fetchResultadosEleicaoCidade } from '@/lib/services/ficha-atendimento-client'
import {
  filtrarPrefeito2024,
  isSituacaoEleito,
} from '@/lib/resumo-eleicoes-dados'

function idDe(nome: string, cargo: string): string {
  return `${nome}::${cargo}`.toLowerCase()
}

function normNome(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function cargoEhPrefeito(cargo: string): boolean {
  const c = normNome(cargo)
  return c.includes('prefeito') && !c.includes('vice')
}

function nomesParecidos(a: string, b: string): boolean {
  const na = normNome(a)
  const nb = normNome(b)
  if (!na || !nb) return false
  return na === nb || na.includes(nb) || nb.includes(na)
}

function obterPrefeitoEleito(
  resultados: Awaited<ReturnType<typeof fetchResultadosEleicaoCidade>>['resultados'],
): { nome: string; partido: string } | null {
  const eleitos = filtrarPrefeito2024(resultados).filter((item) => isSituacaoEleito(item.situacao))
  const escolhido = eleitos[0] ?? null
  if (!escolhido) return null
  const nome = (escolhido.nomeUrnaCandidato || escolhido.nomeCandidato || '').trim()
  if (!nome) return null
  return { nome, partido: (escolhido.partido || '').trim() }
}

function mesclarPrefeito(base: LiderancaFluxo[], prefeito: { nome: string; partido: string } | null): LiderancaFluxo[] {
  if (!prefeito) return base

  const idx = base.findIndex(
    (l) => cargoEhPrefeito(l.cargo) || nomesParecidos(l.nome, prefeito.nome),
  )

  if (idx >= 0) {
    const existente = base[idx]
    const atualizado: LiderancaFluxo = {
      ...existente,
      cargo: cargoEhPrefeito(existente.cargo) ? existente.cargo : 'Prefeito',
      institucional: true,
      ...(prefeito.partido && !existente.depEstadual ? { depEstadual: prefeito.partido } : {}),
    }
    const resto = base.filter((_, i) => i !== idx)
    return [atualizado, ...resto]
  }

  const cargo = 'Prefeito'
  return [
    {
      id: idDe(prefeito.nome, cargo),
      nome: prefeito.nome,
      cargo,
      institucional: true,
      ...(prefeito.partido ? { depEstadual: prefeito.partido } : {}),
    },
    ...base,
  ]
}

export function EtapaLiderancas({
  municipio,
  selecionadasIds,
  selecionadas,
  onChange,
}: {
  municipio: string
  selecionadasIds: string[]
  selecionadas: LiderancaFluxo[]
  onChange: (liderancas: LiderancaFluxo[], ids: string[]) => void
}) {
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState<LiderancaFluxo[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [fichaDe, setFichaDe] = useState<LiderancaFluxo | null>(null)

  useEffect(() => {
    let cancelado = false
    setLoading(true)
    setErro(null)
    void (async () => {
      try {
        const [resBase, resultados] = await Promise.all([
          fetch('/api/territorio/expectativa-por-cidade', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cidade: municipio }),
          }),
          fetchResultadosEleicaoCidade(municipio).catch(() => ({ cidade: municipio, resultados: [] })),
        ])
        if (!resBase.ok) throw new Error(`HTTP ${resBase.status}`)
        const json = (await resBase.json()) as {
          liderancasDetalhe?: Array<{ nome?: string; cargo?: string; depEstadual?: string }>
        }
        if (cancelado) return

        const mapped: LiderancaFluxo[] = []
        for (const l of json.liderancasDetalhe ?? []) {
          const nome = (l.nome ?? '').trim()
          const cargo = (l.cargo ?? '').trim() || 'Liderança'
          if (!nome) continue
          const dep = l.depEstadual?.trim()
          mapped.push({
            id: idDe(nome, cargo),
            nome,
            cargo,
            ...(dep ? { depEstadual: dep } : {}),
          })
        }
        mapped.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

        const prefeito = obterPrefeitoEleito(resultados.resultados)
        setLista(mesclarPrefeito(mapped, prefeito))
      } catch (e) {
        if (!cancelado) setErro(e instanceof Error ? e.message : 'Falha ao carregar lideranças')
      } finally {
        if (!cancelado) setLoading(false)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [municipio])

  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t) return lista
    return lista.filter(
      (l) =>
        l.nome.toLowerCase().includes(t) ||
        l.cargo.toLowerCase().includes(t) ||
        (l.depEstadual ?? '').toLowerCase().includes(t),
    )
  }, [lista, busca])

  const idsSet = useMemo(() => new Set(selecionadasIds), [selecionadasIds])

  const toggle = (item: LiderancaFluxo) => {
    const ja = idsSet.has(item.id)
    if (ja) {
      const ids = selecionadasIds.filter((id) => id !== item.id)
      onChange(
        selecionadas.filter((l) => l.id !== item.id),
        ids,
      )
      return
    }
    onChange([...selecionadas, item], [...selecionadasIds, item.id])
  }

  return (
    <div className="space-y-4">
        <EtapaCabecalho
          etapa={2}
          total={ATENDIMENTO_FLUXO_ETAPAS.length}
          titulo={`Lideranças de ${municipio}`}
          subtitulo="Selecione quem participa. O prefeito aparece sempre, mesmo fora da base."
        />

        <label className="relative block">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a9a94]"
            aria-hidden
          />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar liderança…"
            className="h-12 w-full rounded-xl border border-[#E8E8E2] bg-white pl-10 pr-3 text-[14px] outline-none focus:border-[#E8B923]"
          />
        </label>

        {loading ? <AvisoCarregando texto={`Carregando lideranças de ${municipio}…`} /> : null}
        {erro ? <p className="text-[13px] text-[#B3261E]">{erro}</p> : null}
        {!loading && !erro && filtradas.length === 0 ? (
          <TseVazio>Nenhuma liderança cadastrada para este município.</TseVazio>
        ) : null}

        <div className="overflow-hidden rounded-[16px] border border-[#ECECE6] bg-white">
          <div className="border-b border-[#F2F2EE] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#8A7010]" aria-hidden />
              <h3 className="text-[13px] font-bold text-[#1a1a1a]">Selecionadas ({selecionadas.length})</h3>
            </div>
            {selecionadas.length === 0 ? (
              <p className="mt-1 text-[12px] text-[var(--tse-muted)]">Nenhuma liderança ainda.</p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {selecionadas.map((l) => (
                  <li key={l.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#FFF8D6] py-1 pl-2 pr-1">
                    <button
                      type="button"
                      onClick={() => toggle(l)}
                      className="inline-flex min-w-0 items-center gap-1.5 text-left"
                      aria-label={`Remover ${l.nome}`}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF4C4] text-[10px] font-extrabold text-[#8A7010]">
                        {l.nome.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate text-[12px] font-semibold text-[#1a1a1a]">{l.nome}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wide text-[#8a8a8a]">
                        {l.institucional ? 'Prefeito' : l.cargo}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFichaDe(l)}
                      className="inline-flex h-6 items-center gap-1 rounded-full bg-white px-2 text-[10px] font-bold uppercase tracking-wide text-[#8A7010] hover:bg-[#FFF4C4]"
                      aria-label={`Gerar ficha de atendimento de ${l.nome}`}
                    >
                      <FileText className="h-3 w-3" aria-hidden />
                      Ficha
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        <ul className="divide-y divide-[#F2F2EE]">
          {filtradas.map((l) => {
            const ativo = idsSet.has(l.id)
            return (
              <li key={l.id}>
                <div
                  className={cn(
                    'flex w-full items-center gap-3 border-l-[3px] px-3 py-2.5 text-left transition hover:bg-[#F7F7F5]',
                    ativo
                      ? 'border-l-[#EBB402] bg-[#FFF8D6]'
                      : 'border-l-transparent',
                  )}
                >
                <button
                  type="button"
                  onClick={() => toggle(l)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold',
                      ativo ? 'bg-[#FFF4C4] text-[#8A7010]' : 'bg-[var(--tse-bar)] text-[var(--tse-muted)]',
                    )}
                  >
                    {l.nome.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-[13.5px] font-bold">{l.nome}</span>
                      {l.institucional ? (
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#8A7010]">
                          Prefeito
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-[11.5px] text-[var(--tse-muted)]">
                      {[l.cargo, l.depEstadual, l.institucional ? 'município (sempre listado)' : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-md border',
                      ativo
                        ? 'border-[var(--tse-yellow)] bg-[var(--tse-yellow)] text-[var(--tse-text)]'
                        : 'border-[#D5D5CD] bg-white',
                    )}
                  >
                    {ativo ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden /> : null}
                  </span>
                </button>
                  {ativo ? (
                    <button
                      type="button"
                      onClick={() => setFichaDe(l)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6E6E1] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1a1a1a] hover:border-[#EBB402]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden />
                      Gerar ficha
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
        </div>
        {fichaDe ? (
          <FichaDaLideranca municipio={municipio} lideranca={fichaDe} onClose={() => setFichaDe(null)} />
        ) : null}
    </div>
  )
}
