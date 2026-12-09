'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, MapPin, Search, X } from 'lucide-react'
import municipiosPiaui from '@/lib/municipios-piaui.json'
import { cn } from '@/lib/utils'
import { tseCampoClass } from '@/components/tse/tse-ui'
import { EtapaCabecalho } from '@/components/atendimento-fluxo/etapa-cabecalho'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'

const RECENTES_KEY = 'cockpit.atendimento-fluxo.municipios-recentes'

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

const MUNICIPIOS = (municipiosPiaui as Array<{ nome: string }>)
  .map((m) => m.nome)
  .sort((a, b) => a.localeCompare(b, 'pt-BR'))

export function EtapaMunicipio({
  municipio,
  onSelecionar,
}: {
  municipio: string | null
  onSelecionar: (nome: string | null) => void
}) {
  const [busca, setBusca] = useState('')
  const [recentes, setRecentes] = useState<string[]>([])

  useEffect(() => {
    setRecentes(lerRecentes())
  }, [])

  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t) return []
    return MUNICIPIOS.filter((m) => m.toLowerCase().includes(t)).slice(0, 12)
  }, [busca])

  const listaExibida = busca.trim() ? filtrados : recentes

  const escolher = (nome: string) => {
    onSelecionar(nome)
    salvarRecente(nome)
    setRecentes(lerRecentes())
    setBusca('')
  }

  const desmarcar = () => {
    onSelecionar(null)
    setBusca('')
  }

  const toggle = (nome: string) => {
    if (municipio === nome) {
      desmarcar()
      return
    }
    escolher(nome)
  }

  return (
    <div className="mx-auto max-w-xl">
      <EtapaCabecalho
        etapa={1}
        total={ATENDIMENTO_FLUXO_ETAPAS.length}
        titulo="Qual município vamos atender?"
        subtitulo="Selecione o município para iniciar o atendimento do mandato."
      />

      <label className="relative mb-4 block">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--tse-muted)]"
          aria-hidden
        />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar município…"
          className={cn(tseCampoClass, 'h-12 rounded-xl border-[#E8E8E2] bg-[#FAFAF8] pl-10 text-[14px]')}
          autoFocus
        />
        {busca || municipio ? (
          <button
            type="button"
            onClick={() => {
              if (busca) setBusca('')
              else desmarcar()
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--tse-muted)] hover:bg-white hover:text-[var(--tse-text)]"
            aria-label={busca ? 'Limpar busca' : 'Desmarcar município'}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </label>

      {municipio && !busca.trim() ? (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] px-3 py-2.5">
          <MapPin className="h-4 w-4 text-[var(--tse-gold-text)]" aria-hidden />
          <span className="min-w-0 flex-1 text-[13.5px] font-bold">{municipio}</span>
          <button
            type="button"
            onClick={desmarcar}
            className="text-[12px] font-semibold text-[var(--tse-muted)] hover:text-[var(--tse-text)]"
          >
            Desmarcar
          </button>
        </div>
      ) : null}

      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">
          {busca.trim() ? 'Resultados' : 'Municípios recentes'}
        </p>
        {listaExibida.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#E5E5DF] px-4 py-8 text-center text-[13px] text-[var(--tse-muted)]">
            {busca.trim()
              ? 'Nenhum município encontrado.'
              : 'Busque um município acima. Os recentes aparecem aqui.'}
          </p>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-[#EAEAE5] bg-[#FAFAF8]">
            {listaExibida.map((m) => {
              const ativo = municipio === m
              return (
                <li key={m} className="border-b border-[#F0F0EA] last:border-0">
                  <button
                    type="button"
                    onClick={() => toggle(m)}
                    className={cn(
                      'flex w-full items-center gap-3 px-3.5 py-3 text-left transition',
                      ativo ? 'bg-[var(--tse-yellow-soft)]' : 'hover:bg-white',
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[var(--tse-text)]">
                      {m}
                    </span>
                    {ativo ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--tse-yellow)]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
