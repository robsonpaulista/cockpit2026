'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, FileText, Pencil, Plus, Search, Users } from 'lucide-react'
import { FichaDaLideranca } from '@/components/atendimento-fluxo/ficha-da-lideranca'
import { cn } from '@/lib/utils'
import { TseVazio, tseBotaoAmareloClass, tseBotaoCinzaClass } from '@/components/tse/tse-ui'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { EtapaCabecalho } from '@/components/atendimento-fluxo/etapa-cabecalho'
import { fetchResultadosEleicaoCidade } from '@/lib/services/ficha-atendimento-client'
import {
  filtrarPrefeito2024,
  isSituacaoEleito,
} from '@/lib/resumo-eleicoes-dados'
import { ResumoLiderancasCrudModal } from '@/components/resumo-eleicoes/resumo-liderancas-crud-modal'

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

type CrudModalEstado =
  | { aberto: false }
  | { aberto: true; startCreating: boolean; editingId: number | null }

export function EtapaLiderancas({
  municipio,
  selecionadasIds,
  selecionadas,
  onChange,
  embutida = false,
}: {
  municipio: string
  selecionadasIds: string[]
  selecionadas: LiderancaFluxo[]
  onChange: (liderancas: LiderancaFluxo[], ids: string[]) => void
  /** Quando true, omite o cabeçalho de etapa (já coberto pelo header do fluxo unificado). */
  embutida?: boolean
}) {
  const [busca, setBusca] = useState('')
  const [lista, setLista] = useState<LiderancaFluxo[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [fichaDe, setFichaDe] = useState<LiderancaFluxo | null>(null)
  const [crudModal, setCrudModal] = useState<CrudModalEstado>({ aberto: false })
  const [idsPorNomeCargo, setIdsPorNomeCargo] = useState<Record<string, number>>({})

  const carregarLista = useCallback(async (opts?: { sinal?: { cancelado: boolean } }) => {
    const cidade = municipio.trim()
    setLoading(true)
    setErro(null)
    try {
      const [resBase, resultados, resCrud] = await Promise.all([
        fetch('/api/territorio/expectativa-por-cidade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cidade }),
        }),
        fetchResultadosEleicaoCidade(cidade).catch(() => ({ cidade, resultados: [] })),
        fetch(`/api/territorio/liderancas?cidade=${encodeURIComponent(cidade)}`).catch(() => null),
      ])
      if (opts?.sinal?.cancelado) return [] as LiderancaFluxo[]
      if (!resBase.ok) throw new Error(`HTTP ${resBase.status}`)
      const json = (await resBase.json()) as {
        liderancasDetalhe?: Array<{ nome?: string; cargo?: string; depEstadual?: string }>
      }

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
      const proximaLista = mesclarPrefeito(mapped, prefeito)
      if (opts?.sinal?.cancelado) return [] as LiderancaFluxo[]
      setLista(proximaLista)

      const mapaIds: Record<string, number> = {}
      if (resCrud?.ok) {
        const crudJson = (await resCrud.json()) as {
          rows?: Array<{ id: number; nome?: string; cargo?: string }>
        }
        for (const row of crudJson.rows ?? []) {
          const nome = (row.nome ?? '').trim()
          const cargo = (row.cargo ?? '').trim() || 'Liderança'
          if (!nome || !Number.isFinite(row.id)) continue
          mapaIds[idDe(nome, cargo)] = row.id
        }
      }
      if (opts?.sinal?.cancelado) return [] as LiderancaFluxo[]
      setIdsPorNomeCargo(mapaIds)

      return proximaLista
    } catch (e) {
      if (opts?.sinal?.cancelado) return [] as LiderancaFluxo[]
      setErro(e instanceof Error ? e.message : 'Falha ao carregar lideranças')
      setLista([])
      setIdsPorNomeCargo({})
      return [] as LiderancaFluxo[]
    } finally {
      if (!opts?.sinal?.cancelado) setLoading(false)
    }
  }, [municipio])

  // Troca de município: zera lista/seleção imediatamente e ignora respostas atrasadas da cidade anterior.
  useEffect(() => {
    const sinal = { cancelado: false }
    setLista([])
    setIdsPorNomeCargo({})
    setFichaDe(null)
    setBusca('')
    setErro(null)
    setLoading(true)
    if (selecionadasIds.length > 0 || selecionadas.length > 0) {
      onChange([], [])
    }
    void carregarLista({ sinal })
    return () => {
      sinal.cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage à troca de município; onChange/seleção não devem re-disparar o fetch
  }, [municipio, carregarLista])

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

  const sincronizarSelecionadas = useCallback(
    (proximaLista: LiderancaFluxo[]) => {
      if (selecionadasIds.length === 0) return
      const porId = new Map(proximaLista.map((item) => [item.id, item]))
      const ids: string[] = []
      const liderancas: LiderancaFluxo[] = []
      for (const id of selecionadasIds) {
        const atual = porId.get(id)
        if (!atual) continue
        ids.push(atual.id)
        liderancas.push(atual)
      }
      const mudou =
        ids.length !== selecionadasIds.length ||
        ids.some((id, indice) => id !== selecionadasIds[indice]) ||
        liderancas.some((item, indice) => {
          const anterior = selecionadas[indice]
          return (
            !anterior ||
            item.nome !== anterior.nome ||
            item.cargo !== anterior.cargo ||
            item.depEstadual !== anterior.depEstadual
          )
        })
      if (mudou) onChange(liderancas, ids)
    },
    [onChange, selecionadas, selecionadasIds],
  )

  const aposCrud = useCallback(async () => {
    const proximaLista = await carregarLista({})
    sincronizarSelecionadas(proximaLista)
  }, [carregarLista, sincronizarSelecionadas])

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

  const abrirGerenciar = () => setCrudModal({ aberto: true, startCreating: false, editingId: null })
  const abrirNova = () => setCrudModal({ aberto: true, startCreating: true, editingId: null })
  const abrirEditar = (item: LiderancaFluxo) => {
    const editingId = idsPorNomeCargo[item.id] ?? null
    setCrudModal({ aberto: true, startCreating: editingId == null, editingId })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {embutida ? (
          <div className="min-w-0 flex-1">
            <h2 className="sig-body !font-normal tracking-normal text-[var(--sig-text)]">
              Lideranças de {municipio}
            </h2>
            <p className="sig-body mt-1 text-[var(--sig-text-secondary)]">
              Opcional: marque para filtrar boas-vindas e investimentos. Pode avançar sem selecionar.
            </p>
          </div>
        ) : (
          <EtapaCabecalho
            etapa={1}
            total={ATENDIMENTO_FLUXO_ETAPAS.length}
            titulo={`Lideranças de ${municipio}`}
            subtitulo="Opcional: marque para filtrar boas-vindas e investimentos. Pode avançar sem selecionar."
          />
        )}
        <div className="flex shrink-0 items-center gap-2 pt-1">
          <button type="button" onClick={abrirGerenciar} className={cn(tseBotaoCinzaClass, 'sig-body h-9 px-3')}>
            Gerenciar
          </button>
          <button type="button" onClick={abrirNova} className={cn(tseBotaoAmareloClass, 'sig-body h-9 gap-1.5 px-3')}>
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Nova liderança
          </button>
        </div>
      </div>

      <label className="relative block">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a9a94]"
          aria-hidden
        />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar liderança…"
          className="sig-body h-12 w-full rounded-xl border border-[#E8E8E2] bg-white pl-10 pr-3 outline-none focus:border-[#E8B923]"
        />
      </label>

      {loading ? <AvisoCarregando texto={`Carregando lideranças de ${municipio}…`} /> : null}
      {erro ? <p className="sig-body text-[#B3261E]">{erro}</p> : null}
      {!loading && !erro && filtradas.length === 0 ? (
        <TseVazio>
          Nenhuma liderança cadastrada para este município.
          <button type="button" onClick={abrirNova} className={cn(tseBotaoAmareloClass, 'mt-3 h-9 gap-1.5 px-3 text-[12px]')}>
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Cadastrar liderança
          </button>
        </TseVazio>
      ) : null}

      <div className="overflow-hidden rounded-[16px] border border-[#ECECE6] bg-white">
        <div className="border-b border-[#F2F2EE] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#8A7010]" aria-hidden />
            <h3 className="sig-body !font-normal text-[var(--sig-text)]">
              Selecionadas ({selecionadas.length})
            </h3>
          </div>
          {selecionadas.length === 0 ? (
            <p className="sig-body mt-1 text-[var(--sig-text-secondary)]">
              Nenhuma marcada — o atendimento segue sem filtro de liderança.
            </p>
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
                    <span className="sig-body flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF4C4] !text-[14px] text-[#8A7010]">
                      {l.nome.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="sig-body truncate text-[var(--sig-text)]">{l.nome}</span>
                    <span className="sig-body text-[var(--sig-text-secondary)]">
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
                    ativo ? 'border-l-[#EBB402] bg-[#FFF8D6]' : 'border-l-transparent',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggle(l)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={cn(
                        'sig-body flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        ativo ? 'bg-[#FFF4C4] text-[#8A7010]' : 'bg-[var(--tse-bar)] text-[var(--tse-muted)]',
                      )}
                    >
                      {l.nome.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="sig-body truncate text-[var(--sig-text)]">{l.nome}</span>
                        {l.institucional ? (
                          <span className="sig-body rounded-full bg-white px-2 py-0.5 text-[var(--sig-text-secondary)]">
                            Prefeito
                          </span>
                        ) : null}
                      </span>
                      <span className="sig-body block truncate text-[var(--sig-text-secondary)]">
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
                  <button
                    type="button"
                    onClick={() => abrirEditar(l)}
                    className="sig-body inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6E6E1] bg-white px-2.5 py-1.5 text-[var(--sig-text)] hover:border-[#EBB402]"
                    aria-label={`Editar ${l.nome}`}
                    title="Editar liderança"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Editar
                  </button>
                  {ativo ? (
                    <button
                      type="button"
                      onClick={() => setFichaDe(l)}
                      className="sig-body inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6E6E1] bg-white px-2.5 py-1.5 text-[var(--sig-text)] hover:border-[#EBB402]"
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

      {crudModal.aberto ? (
        <ResumoLiderancasCrudModal
          cidade={municipio}
          cenarioVotos="revisao_final"
          startCreating={crudModal.startCreating}
          initialEditingId={crudModal.editingId}
          onClose={() => setCrudModal({ aberto: false })}
          onChanged={() => {
            void aposCrud()
          }}
        />
      ) : null}
    </div>
  )
}
