'use client'

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronRight, MapPin, Search, X } from 'lucide-react'
import municipiosPiaui from '@/lib/municipios-piaui.json'
import { cn } from '@/lib/utils'
import {
  fetchJadyelFederal2022VotosPorMunicipioPI,
  fetchJadyelFederal2026VotosPorMunicipioPI,
  obterVotos2022JadyelMunicipio,
} from '@/lib/jadyel-federal-2022-pi-votos'
import { normalizeMunicipioNome } from '@/lib/piaui-regiao'
import { MunicipalityPreview } from '@/components/atendimento-fluxo/municipality-preview'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'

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

function semAcento(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function textoLiderancas(qtd: number | null): string {
  if (qtd == null) return 'Lideranças não informadas'
  if (qtd <= 0) return 'Sem lideranças cadastradas'
  return `${qtd} liderança${qtd === 1 ? '' : 's'}`
}

const MUNICIPIOS = (municipiosPiaui as Array<{ nome: string }>)
  .map((m) => m.nome)
  .sort((a, b) => a.localeCompare(b, 'pt-BR'))

export function EtapaMunicipio({
  municipio,
  onSelecionar,
}: {
  municipio: string | null
  onSelecionar: (nome: string | null) => void
  onIniciar?: () => void
}) {
  const [busca, setBusca] = useState('')
  const [recentes, setRecentes] = useState<string[]>([])
  const [resumos, setResumos] = useState<Record<string, ResumoCidadeApi>>({})
  const [votos2026, setVotos2026] = useState<number | null>(null)
  const [votos2022, setVotos2022] = useState<number | null>(null)
  const [carregandoPreview, setCarregandoPreview] = useState(false)
  const [carregandoResumos, setCarregandoResumos] = useState(true)
  const [carregandoFoto, setCarregandoFoto] = useState(false)
  const [indiceAtivo, setIndiceAtivo] = useState(0)
  const [listaAberta, setListaAberta] = useState(false)
  const buscaRef = useRef<HTMLInputElement>(null)
  const filtroRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function fechar(evento: MouseEvent) {
      if (!filtroRef.current?.contains(evento.target as Node)) setListaAberta(false)
    }
    document.addEventListener('mousedown', fechar)
    return () => document.removeEventListener('mousedown', fechar)
  }, [])

  useEffect(() => {
    setRecentes(lerRecentes())
  }, [])

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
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
    setCarregandoResumos(true)
    void fetch('/api/territorio/expectativa-por-cidade')
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json: { summaries?: Record<string, ResumoCidadeApi> } | null) => {
        if (cancelado || !json?.summaries) return
        setResumos(json.summaries)
      })
      .catch(() => {
        if (!cancelado) setResumos({})
      })
      .finally(() => {
        if (!cancelado) setCarregandoResumos(false)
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

  const liderancasDe = (nome: string): number | null => {
    const key = chaveCidade(nome)
    const direto = resumos[key]
    if (direto && typeof direto.liderancas === 'number') return direto.liderancas
    const entrada = Object.entries(resumos).find(([k]) => chaveCidade(k) === key)
    return entrada && typeof entrada[1].liderancas === 'number' ? entrada[1].liderancas : null
  }

  const filtrados = useMemo(() => {
    const termo = semAcento(busca)
    if (!termo) return MUNICIPIOS
    return MUNICIPIOS.filter((nome) => semAcento(nome).includes(termo))
  }, [busca])

  useEffect(() => {
    setIndiceAtivo(0)
  }, [busca])

  const escolher = (nome: string) => {
    onSelecionar(nome)
    salvarRecente(nome)
    setRecentes(lerRecentes())
    setBusca('')
    setListaAberta(false)
  }

  const toggle = (nome: string) => {
    if (municipio === nome) {
      onSelecionar(null)
      setListaAberta(false)
      return
    }
    escolher(nome)
  }

  const onTeclado = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      setListaAberta(true)
      setIndiceAtivo((atual) => Math.min(filtrados.length - 1, atual + 1))
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault()
      setIndiceAtivo((atual) => Math.max(0, atual - 1))
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      const alvo = filtrados[indiceAtivo]
      if (alvo) toggle(alvo)
    } else if (evento.key === 'Escape') {
      setBusca('')
      setListaAberta(false)
    }
  }

  const chips = recentes.slice(0, 6)
  const lista = filtrados

  const carregandoInformacoes = carregandoResumos || Boolean(municipio && (carregandoPreview || carregandoFoto))
  const textoCarregando = municipio
    ? `Carregando informações de ${municipio}…`
    : 'Carregando municípios…'

  return (
    <div className="flex flex-col gap-6">
      {carregandoInformacoes ? <AvisoCarregando texto={textoCarregando} /> : null}
      <div className="min-w-0">
        <div ref={filtroRef} className="relative">
        <label className="relative block">
          <span className="sr-only">Buscar município</span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sig-text-muted)]"
            aria-hidden
          />
          <input
            ref={buscaRef}
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value)
              setListaAberta(true)
            }}
            onFocus={() => setListaAberta(true)}
            onClick={() => setListaAberta(true)}
            onKeyDown={onTeclado}
            placeholder={municipio && !listaAberta ? municipio : 'Buscar município...'}
            className="h-[52px] w-full rounded-[20px] border border-[var(--sig-border)] bg-[var(--sig-surface)] pl-11 pr-11 text-[15px] text-[var(--sig-text)] outline-none transition-colors duration-150 placeholder:text-[var(--sig-text-muted)] focus:border-[var(--sig-brand)]"
            role="combobox"
            aria-expanded={listaAberta}
            aria-controls="lista-municipios"
            aria-autocomplete="list"
          />
          {busca ? (
            <button
              type="button"
              onClick={() => setBusca('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--sig-text-muted)] hover:text-[var(--sig-text)]"
              aria-label="Limpar busca"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </label>

        {listaAberta ? (
        <ul
          id="lista-municipios"
          role="listbox"
          className="absolute left-0 right-0 z-20 mt-2 max-h-[320px] overflow-y-auto rounded-[16px] border border-[var(--sig-border)] bg-white py-1 shadow-[var(--sig-shadow-floating)]"
          aria-label={busca.trim() ? 'Resultados da busca' : 'Municípios'}
        >
          {lista.length === 0 ? (
            <li className="px-3 py-6 text-[14px] text-[var(--sig-text-secondary)]">Nenhum município encontrado.</li>
          ) : (
            lista.map((nome, indice) => {
              const ativo = municipio === nome
              const destacado = indice === indiceAtivo
              return (
                <li key={nome} role="option" aria-selected={ativo}>
                  <button
                    type="button"
                    onClick={() => toggle(nome)}
                    className={cn(
                      'flex h-[56px] w-full items-center gap-3 px-3 text-left transition-colors duration-[180ms]',
                      ativo
                        ? 'bg-[var(--sig-brand-soft)] text-[var(--sig-text)]'
                        : destacado
                          ? 'bg-[var(--sig-surface-hover)]'
                          : 'hover:bg-[var(--sig-surface-hover)]',
                    )}
                  >
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--sig-text-muted)]" strokeWidth={1.75} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-[var(--sig-text)]">{nome}</span>
                      <span className="block truncate text-[12px] text-[var(--sig-text-muted)]">
                        {textoLiderancas(liderancasDe(nome))}
                      </span>
                    </span>
                    {ativo ? (
                      <span className="text-[12px] font-medium text-[var(--sig-text-secondary)]">Selecionado</span>
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--sig-text-muted)]" aria-hidden />
                    )}
                  </button>
                </li>
              )
            })
          )}
        </ul>
        ) : null}
        </div>

        {!busca.trim() && chips.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2" aria-label="Municípios recentes">
            {chips.map((nome) => {
              const ativo = municipio === nome
              return (
                <button
                  key={nome}
                  type="button"
                  onClick={() => toggle(nome)}
                  className={cn(
                    'inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors duration-[180ms]',
                    ativo
                      ? 'bg-[var(--sig-brand-soft)] text-[var(--sig-text)]'
                      : 'bg-[var(--sig-surface)] text-[var(--sig-text-secondary)] hover:bg-[var(--sig-surface-hover)]',
                  )}
                >
                  {nome}
                </button>
              )
            })}
          </div>
        ) : null}

        {municipio ? (
          <button
            type="button"
            onClick={() => onSelecionar(null)}
            className="mt-3 text-[13px] font-medium text-[var(--sig-text-secondary)] hover:text-[var(--sig-text)]"
          >
            Desmarcar município
          </button>
        ) : null}
      </div>

      {municipio ? (
        <MunicipalityPreview
          municipio={municipio}
          carregando={carregandoPreview}
          votos2022={votos2022}
          votos2026={votos2026}
          liderancas={liderancasDe(municipio)}
          onCarregandoFoto={setCarregandoFoto}
        />
      ) : null}
    </div>
  )
}
