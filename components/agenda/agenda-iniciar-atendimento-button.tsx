'use client'

import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Play, Search } from 'lucide-react'
import type { CalendarEventRow } from '@/lib/agenda/calendar-event-utils'
import { resolveMunicipioNomeFromAgendaEvent } from '@/lib/agenda/calendar-to-campo'
import { ATENDIMENTO_HREF } from '@/lib/resumo-eleicoes-hub-route'
import { bootstrapAtendimentoParaBoasVindas } from '@/components/atendimento-fluxo/atendimento-fluxo-bootstrap'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import {
  TseCarregando,
  TseErro,
  TseModal,
  TseVazio,
  tseBotaoAmareloClass,
  tseBotaoCinzaClass,
  tseCampoClass,
  tseRotuloCampoClass,
} from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'

function idDe(nome: string, cargo: string): string {
  return `${nome}::${cargo}`.toLowerCase()
}

async function carregarLiderancasMunicipio(municipio: string): Promise<LiderancaFluxo[]> {
  const res = await fetch('/api/territorio/expectativa-por-cidade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cidade: municipio }),
  })
  if (!res.ok) throw new Error(`Não foi possível carregar lideranças (HTTP ${res.status})`)
  const json = (await res.json()) as {
    liderancasDetalhe?: Array<{ nome?: string; cargo?: string; depEstadual?: string }>
  }
  const mapped: LiderancaFluxo[] = []
  for (const item of json.liderancasDetalhe ?? []) {
    const nome = (item.nome ?? '').trim()
    const cargo = (item.cargo ?? '').trim() || 'Liderança'
    if (!nome) continue
    const dep = item.depEstadual?.trim()
    mapped.push({
      id: idDe(nome, cargo),
      nome,
      cargo,
      ...(dep ? { depEstadual: dep } : {}),
    })
  }
  mapped.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return mapped
}

export function AgendaIniciarAtendimentoButton({ event }: { event: CalendarEventRow }) {
  const router = useRouter()
  const tituloId = useId()
  const municipioSugerido = useMemo(() => resolveMunicipioNomeFromAgendaEvent(event), [event])
  const [aberto, setAberto] = useState(false)
  const [municipio, setMunicipio] = useState('')
  const [lista, setLista] = useState<LiderancaFluxo[]>([])
  const [selecionadasIds, setSelecionadasIds] = useState<string[]>([])
  const [busca, setBusca] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const abrir = () => {
    setErro(null)
    setBusca('')
    setSelecionadasIds([])
    setLista([])
    setMunicipio(municipioSugerido ?? '')
    setAberto(true)
  }

  const carregar = useCallback(async (cidade: string) => {
    const nome = cidade.trim()
    if (!nome) {
      setLista([])
      setErro('Informe o município do atendimento.')
      return
    }
    setLoading(true)
    setErro(null)
    try {
      const rows = await carregarLiderancasMunicipio(nome)
      setLista(rows)
      if (rows.length === 0) {
        setErro('Nenhuma liderança cadastrada para este município.')
      }
    } catch (e) {
      setLista([])
      setErro(e instanceof Error ? e.message : 'Falha ao carregar lideranças')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!aberto) return
    const cidade = (municipioSugerido ?? '').trim()
    if (!cidade) return
    void carregar(cidade)
  }, [aberto, carregar, municipioSugerido])

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (!termo) return lista
    return lista.filter(
      (item) =>
        item.nome.toLowerCase().includes(termo) ||
        item.cargo.toLowerCase().includes(termo) ||
        (item.depEstadual ?? '').toLowerCase().includes(termo),
    )
  }, [busca, lista])

  const idsSet = useMemo(() => new Set(selecionadasIds), [selecionadasIds])

  const toggle = (item: LiderancaFluxo) => {
    setSelecionadasIds((atuais) =>
      atuais.includes(item.id) ? atuais.filter((id) => id !== item.id) : [...atuais, item.id],
    )
  }

  const confirmar = async () => {
    const cidade = municipio.trim()
    if (!cidade) {
      setErro('Informe o município do atendimento.')
      return
    }
    const selecionadas = lista.filter((item) => idsSet.has(item.id))
    if (selecionadas.length === 0) {
      setErro('Selecione ao menos uma liderança.')
      return
    }
    setConfirmando(true)
    setErro(null)
    try {
      await bootstrapAtendimentoParaBoasVindas({
        municipio: cidade,
        liderancas: selecionadas,
        origem: 'agenda',
      })
      setAberto(false)
      router.push(ATENDIMENTO_HREF)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Falha ao iniciar atendimento compartilhado')
      setConfirmando(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--tse-yellow)] px-2.5 text-[12px] font-bold text-[var(--tse-text)] hover:opacity-90"
        title="Iniciar atendimento com município e lideranças deste compromisso"
      >
        <Play className="h-3.5 w-3.5" aria-hidden />
        Iniciar Atendimento
      </button>

      {aberto ? (
        <TseModal
          id={tituloId}
          titulo="Iniciar atendimento"
          subtitulo={event.summary || 'Compromisso da agenda'}
          onClose={() => setAberto(false)}
          largura="max-w-2xl"
          rodape={
            <>
              <span className="text-[12px] text-[var(--tse-muted)]">
                {selecionadasIds.length} selecionada{selecionadasIds.length === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setAberto(false)} className={tseBotaoCinzaClass}>
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void confirmar()}
                  disabled={confirmando || loading || selecionadasIds.length === 0}
                  className={tseBotaoAmareloClass}
                >
                  {confirmando ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden />
                  )}
                  Confirmar e abrir
                </button>
              </div>
            </>
          }
        >
          <label className="block">
            <span className={tseRotuloCampoClass}>Município</span>
            <div className="flex gap-2">
              <input
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                placeholder="Ex.: Amarante"
                className={tseCampoClass}
              />
              <button
                type="button"
                onClick={() => void carregar(municipio)}
                disabled={loading || !municipio.trim()}
                className={tseBotaoCinzaClass}
              >
                Carregar
              </button>
            </div>
            {municipioSugerido ? (
              <p className="mt-1 text-[11px] text-[var(--tse-muted)]">
                Detectado no compromisso: <strong>{municipioSugerido}</strong>
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-[var(--tse-muted)]">
                Não foi possível detectar o município automaticamente — informe e carregue as lideranças.
              </p>
            )}
          </label>

          <label className="relative block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tse-muted)]"
              aria-hidden
            />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar liderança…"
              className={cn(tseCampoClass, 'pl-9')}
            />
          </label>

          {erro ? <TseErro>{erro}</TseErro> : null}
          {loading ? <TseCarregando texto="Carregando lideranças…" className="min-h-[18vh]" /> : null}

          {!loading && lista.length === 0 && !erro ? (
            <TseVazio>Informe o município e clique em Carregar.</TseVazio>
          ) : null}

          {!loading && filtradas.length > 0 ? (
            <ul className="divide-y divide-[#F2F2EE] overflow-hidden rounded-xl border border-[#ECECE6] bg-white">
              {filtradas.map((item) => {
                const ativo = idsSet.has(item.id)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggle(item)}
                      className={cn(
                        'flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-[#F7F7F5]',
                        ativo && 'bg-[var(--tse-yellow-soft)]',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold',
                          ativo
                            ? 'bg-[var(--tse-yellow)] text-[var(--tse-text)]'
                            : 'bg-[var(--tse-bar)] text-[var(--tse-muted)]',
                        )}
                      >
                        {item.nome.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold">{item.nome}</span>
                        <span className="block truncate text-[11px] text-[var(--tse-muted)]">
                          {[item.cargo, item.depEstadual].filter(Boolean).join(' · ')}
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
                  </li>
                )
              })}
            </ul>
          ) : null}
        </TseModal>
      ) : null}
    </>
  )
}
