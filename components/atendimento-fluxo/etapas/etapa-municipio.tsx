'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronRight,
  MapPin,
  Search,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import municipiosPiaui from '@/lib/municipios-piaui.json'
import { cn } from '@/lib/utils'
import {
  fetchJadyelFederal2022VotosPorMunicipioPI,
  fetchJadyelFederal2026VotosPorMunicipioPI,
  obterVotos2022JadyelMunicipio,
} from '@/lib/jadyel-federal-2022-pi-votos'
import { normalizeMunicipioNome } from '@/lib/piaui-regiao'

const RECENTES_KEY = 'cockpit.atendimento-fluxo.municipios-recentes'

type ResumoCidadeApi = {
  liderancas?: number
}

function lerRecentes(): string[] {
  try {
    const raw = localStorage.getItem(RECENTES_KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as unknown
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string').slice(0, 8) : []
  } catch {
    return []
  }
}

function salvarRecente(nome: string) {
  const prev = lerRecentes().filter((m) => m !== nome)
  localStorage.setItem(RECENTES_KEY, JSON.stringify([nome, ...prev].slice(0, 8)))
}

function chaveCidade(nome: string): string {
  return normalizeMunicipioNome(nome)
}

function formatarVotos(n: number): string {
  if (!Number.isFinite(n)) return '—'
  return Math.round(n).toLocaleString('pt-BR')
}

function iniciaisNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return `${partes[0][0] ?? ''}${partes[partes.length - 1][0] ?? ''}`.toUpperCase()
}

function iniciaisMunicipio(nome: string): string {
  const partes = nome
    .trim()
    .split(/\s+/)
    .filter((parte) => !['de', 'do', 'da', 'dos', 'das'].includes(parte.toLowerCase()))
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return `${partes[0][0] ?? ''}${partes[1][0] ?? ''}`.toUpperCase()
}

function textoLiderancas(qtd: number | null, ativo: boolean): string {
  const base =
    qtd == null
      ? 'Município do Piauí'
      : qtd <= 0
        ? 'Sem lideranças cadastradas'
        : `${qtd} liderança${qtd === 1 ? '' : 's'}`
  return ativo ? `${base} · em atendimento` : base
}

function larguraBarra(valor: number, maximo: number): string {
  if (maximo <= 0 || valor <= 0) return '0%'
  return `${Math.max(6, Math.round((valor / maximo) * 100))}%`
}

const MUNICIPIOS = (municipiosPiaui as Array<{ nome: string }>)
  .map((m) => m.nome)
  .sort((a, b) => a.localeCompare(b, 'pt-BR'))

export function EtapaMunicipio({
  municipio,
  onSelecionar,
  onIniciar,
}: {
  municipio: string | null
  onSelecionar: (nome: string | null) => void
  onIniciar: () => void
}) {
  const [busca, setBusca] = useState('')
  const [recentes, setRecentes] = useState<string[]>([])
  const [resumos, setResumos] = useState<Record<string, ResumoCidadeApi>>({})
  const [votos2026, setVotos2026] = useState<number | null>(null)
  const [votos2022, setVotos2022] = useState<number | null>(null)
  const [nomesLiderancas, setNomesLiderancas] = useState<string[]>([])
  const [carregandoPreview, setCarregandoPreview] = useState(false)
  const [mostrarTodos, setMostrarTodos] = useState(false)
  const buscaRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setRecentes(lerRecentes())
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        buscaRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    let cancelado = false
    void fetch('/api/territorio/expectativa-por-cidade')
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json: { summaries?: Record<string, ResumoCidadeApi> } | null) => {
        if (cancelado || !json?.summaries) return
        setResumos(json.summaries)
      })
      .catch(() => {
        if (!cancelado) setResumos({})
      })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    if (!municipio) {
      setVotos2026(null)
      setVotos2022(null)
      return
    }
    let cancelado = false
    setCarregandoPreview(true)
    void Promise.all([
      fetchJadyelFederal2026VotosPorMunicipioPI().catch(() => null),
      fetchJadyelFederal2022VotosPorMunicipioPI().catch(() => null),
    ])
      .then(([votos, votos22]) => {
        if (cancelado) return
        setVotos2026(votos ? obterVotos2022JadyelMunicipio(votos.mapaNormalizado, municipio) : 0)
        setVotos2022(votos22 ? obterVotos2022JadyelMunicipio(votos22.mapaNormalizado, municipio) : 0)
      })
      .finally(() => {
        if (!cancelado) setCarregandoPreview(false)
      })
    return () => {
      cancelado = true
    }
  }, [municipio])

  useEffect(() => {
    if (!municipio) {
      setNomesLiderancas([])
      return
    }
    let cancelado = false
    setNomesLiderancas([])
    void fetch('/api/territorio/expectativa-por-cidade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cidade: municipio }),
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json: { liderancasDetalhe?: Array<{ nome?: string }> } | null) => {
        if (cancelado || !json) return
        setNomesLiderancas(
          (json.liderancasDetalhe ?? []).map((l) => (l.nome ?? '').trim()).filter(Boolean),
        )
      })
      .catch(() => {
        if (!cancelado) setNomesLiderancas([])
      })
    return () => {
      cancelado = true
    }
  }, [municipio])

  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t) return []
    return MUNICIPIOS.filter((m) => m.toLowerCase().includes(t)).slice(0, 8)
  }, [busca])

  const cards = busca.trim() ? filtrados : mostrarTodos ? MUNICIPIOS : recentes.slice(0, 6)

  const liderancasDe = (nome: string): number | null => {
    const key = chaveCidade(nome)
    const direto = resumos[key]
    if (direto && typeof direto.liderancas === 'number') return direto.liderancas
    const entrada = Object.entries(resumos).find(([k]) => chaveCidade(k) === key)
    return entrada && typeof entrada[1].liderancas === 'number' ? entrada[1].liderancas : null
  }

  const escolher = (nome: string) => {
    onSelecionar(nome)
    salvarRecente(nome)
    setRecentes(lerRecentes())
    setBusca('')
  }

  const desmarcar = () => {
    onSelecionar(null)
  }

  const toggle = (nome: string) => {
    if (municipio === nome) {
      desmarcar()
      return
    }
    escolher(nome)
    setMostrarTodos(false)
  }

  const liderancasPreview = municipio ? liderancasDe(municipio) : null

  return (
    <div>
      <label className="relative mb-5 block">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a9a94]"
          aria-hidden
        />
        <input
          ref={buscaRef}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar município ou liderança"
          className="h-12 w-full rounded-xl border border-[#E8E8E2] bg-white pl-10 pr-16 text-[14px] text-[#1a1a1a] outline-none transition placeholder:text-[#9a9a94] focus:border-[#E8B923]"
          autoFocus
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-[#E8E8E2] bg-[#F7F7F5] px-1.5 py-0.5 text-[10px] font-bold text-[#8a8a8a]">
          ⌘K
        </span>
        {busca ? (
          <button
            type="button"
            onClick={() => setBusca('')}
            className="absolute right-12 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#8a8a8a] hover:text-[#1a1a1a]"
            aria-label="Limpar busca"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </label>

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.9fr)]">
        <div className="flex min-w-0 flex-col">
          <div className="mb-2 flex h-6 items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9a9a94]">
              {busca.trim() ? 'Resultados' : mostrarTodos ? 'Todos' : 'Recentes'}
            </p>
            {busca.trim() ? null : (
              <button
                type="button"
                onClick={() => setMostrarTodos((atual) => !atual)}
                className="text-[12px] font-semibold text-[#8a8a8a] hover:text-[#1a1a1a]"
              >
                {mostrarTodos ? 'Ver recentes' : 'Ver todos'}
              </button>
            )}
          </div>

          {cards.length === 0 ? (
            <p className="flex flex-1 items-center justify-center rounded-[22px] border border-dashed border-[#E5E5DF] bg-white px-4 py-10 text-center text-[13px] text-[#8a8a8a]">
              {busca.trim()
                ? 'Nenhum município encontrado.'
                : 'Busque um município. Os recentes aparecem aqui.'}
            </p>
          ) : (
            <ul
              className={cn(
                'flex flex-1 flex-col gap-0 rounded-[22px] border border-[#ECECE6] bg-white p-1 shadow-[0_8px_24px_rgba(15,23,42,0.05)]',
                mostrarTodos || busca.trim() ? 'max-h-[420px] overflow-y-auto' : '',
              )}
            >
              {cards.map((m) => {
                const ativo = municipio === m
                const qtd = liderancasDe(m)
                return (
                  <li key={m}>
                    <button
                      type="button"
                      onClick={() => toggle(m)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-1 text-left transition',
                        ativo
                          ? 'border-[#E8B923] bg-[#FFFBEA]'
                          : 'border-transparent hover:bg-[#F7F7F5]',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold',
                          ativo ? 'bg-[#FFF4C4] text-[#8A7010]' : 'bg-[#F1F1EC] text-[#6f6f6a]',
                        )}
                      >
                        {iniciaisMunicipio(m)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-bold text-[#1a1a1a]">{m}</span>
                        <span className="mt-0 flex items-center gap-1.5 text-[12px] leading-tight text-[#8a8a8a]">
                          <span
                            className={cn('h-1.5 w-1.5 shrink-0 rounded-full', ativo ? 'bg-[#EBB402]' : 'bg-[#D0D0CA]')}
                            aria-hidden
                          />
                          {textoLiderancas(qtd, ativo)}
                        </span>
                      </span>
                      {ativo ? (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#E8B923] text-[#C9A227]">
                          <Check className="h-3.5 w-3.5" aria-hidden />
                        </span>
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#C4C4BE]" aria-hidden />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col">
          <div className="mb-2 hidden h-6 lg:block" aria-hidden />
        <aside className="flex flex-1 flex-col rounded-[22px] border border-[#ECECE6] bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
          {municipio ? (
            <PreviaMunicipio
              municipio={municipio}
              carregando={carregandoPreview}
              votos2026={votos2026}
              votos2022={votos2022}
              liderancas={liderancasPreview}
              nomesLiderancas={nomesLiderancas}
              onDesmarcar={desmarcar}
              onIniciar={onIniciar}
            />
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4C4] text-[#C9A227]">
                  <MapPin className="h-5 w-5" aria-hidden />
                </span>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B0B0AA]">
                  Prévia do município
                </p>
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-[#8a8a8a]">
                Escolha um município para ver votos, lideranças e a meta antes de iniciar.
              </p>
            </>
          )}
        </aside>
        </div>
      </div>
    </div>
  )
}

function PreviaMunicipio({
  municipio,
  carregando,
  votos2026,
  votos2022,
  liderancas,
  nomesLiderancas,
  onDesmarcar,
  onIniciar,
}: {
  municipio: string
  carregando: boolean
  votos2026: number | null
  votos2022: number | null
  liderancas: number | null
  nomesLiderancas: string[]
  onDesmarcar: () => void
  onIniciar: () => void
}) {
  const pronto = !carregando && votos2026 != null && votos2022 != null
  const variacao =
    pronto && votos2022 > 0 ? Math.round(((votos2026 - votos2022) / votos2022) * 100) : null
  const maximo = pronto ? Math.max(votos2022, votos2026, 0) : 0
  const totalLiderancas = liderancas ?? (nomesLiderancas.length > 0 ? nomesLiderancas.length : null)
  const destaques = nomesLiderancas.slice(0, 2)
  const restantes = Math.max(0, (totalLiderancas ?? nomesLiderancas.length) - destaques.length)

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4C4] text-[#C9A227]">
            <MapPin className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B0B0AA]">
              Prévia do município
            </p>
            <h2 className="truncate text-[22px] font-extrabold leading-tight tracking-tight text-[#1a1a1a]">
              {municipio}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onDesmarcar}
          className="inline-flex shrink-0 items-center gap-1 pt-1 text-[13px] font-medium text-[#9a9a94] hover:text-[#1a1a1a]"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
          Desmarcar
        </button>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#B0B0AA]">
          <BarChart3 className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden />
          Votos 2026
        </p>
        {variacao != null ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
              variacao >= 0 ? 'bg-[#EAF6D8] text-[#3F7A22]' : 'bg-[#F8E8E6] text-[#B42318]',
            )}
          >
            {variacao >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" aria-hidden />
            )}
            {variacao > 0 ? '+' : ''}
            {variacao}% vs 2022
          </span>
        ) : null}
      </div>
      <div className="mt-3 space-y-2">
        <BarraAno
          ano="2022"
          valor={pronto ? votos2022 : null}
          largura={pronto ? larguraBarra(votos2022, maximo) : '0%'}
          tom="cinza"
        />
        <BarraAno
          ano="2026"
          valor={pronto ? votos2026 : null}
          largura={pronto ? larguraBarra(votos2026, maximo) : '0%'}
          tom="amarelo"
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#B0B0AA]">
            <Users className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden />
            Lideranças
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[24px] font-extrabold leading-none tabular-nums text-[#1a1a1a]">
              {totalLiderancas != null ? totalLiderancas : '—'}
            </span>
            {destaques.length > 0 ? (
              <span className="flex items-center gap-1">
                {destaques.map((nome) => (
                  <span
                    key={nome}
                    title={nome}
                    className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#FFF4C4] px-1.5 text-[10px] font-bold text-[#8A7010]"
                  >
                    {iniciaisNome(nome)}
                  </span>
                ))}
                {restantes > 0 ? (
                  <span className="text-[12px] font-semibold text-[#8a8a8a]">+{restantes}</span>
                ) : null}
              </span>
            ) : null}
          </div>
        </div>
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#B0B0AA]">
            <Target className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden />
            Meta 2030
          </p>
          <button
            type="button"
            className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-dashed border-[#D9D3C4] bg-white text-[13px] font-semibold text-[#8a8a8a]"
          >
            <span aria-hidden>+</span>
            Definir meta
          </button>
        </div>
      </div>

      <div className="mt-auto pt-4">
        <button
          type="button"
          onClick={onIniciar}
          className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1c1c1c] text-[15px] font-semibold text-white transition hover:bg-black"
        >
          Iniciar atendimento
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EBB402] text-[#1a1a1a]">
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </button>
      </div>
    </div>
  )
}

function BarraAno({
  ano,
  valor,
  largura,
  tom,
}: {
  ano: string
  valor: number | null
  largura: string
  tom: 'cinza' | 'amarelo'
}) {
  return (
    <div className="grid grid-cols-[42px_minmax(0,1fr)_auto] items-center gap-2">
      <span className={cn('text-[12px] font-semibold', tom === 'amarelo' ? 'text-[#1a1a1a]' : 'text-[#9a9a94]')}>
        {ano}
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-[#F1F1EC]">
        <span
          className={cn('block h-full rounded-full', tom === 'amarelo' ? 'bg-[#EBB402]' : 'bg-[#D5D5D0]')}
          style={{ width: largura }}
        />
      </span>
      <span className={cn('min-w-[3.5rem] text-right text-[12px] font-semibold tabular-nums', tom === 'amarelo' ? 'text-[#1a1a1a]' : 'text-[#9a9a94]')}>
        {valor == null ? '…' : formatarVotos(valor)}
      </span>
    </div>
  )
}
