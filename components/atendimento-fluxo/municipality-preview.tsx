'use client'

import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

function formatarVotos(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return Math.round(n).toLocaleString('pt-BR')
}

export function MunicipalityPreview({
  municipio,
  carregando,
  votos2022,
  votos2026,
  liderancas,
  onCarregandoFoto,
}: {
  municipio: string | null
  carregando: boolean
  votos2022: number | null
  votos2026: number | null
  liderancas: number | null
  onCarregandoFoto?: (carregando: boolean) => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [visivel, setVisivel] = useState(true)

  useEffect(() => {
    if (!municipio) {
      setUrl(null)
      setFalhou(false)
      onCarregandoFoto?.(false)
      return
    }
    let cancelado = false
    setVisivel(false)
    setFalhou(false)
    onCarregandoFoto?.(true)
    void fetch(`/api/atendimento-fluxo/municipio-imagem?municipio=${encodeURIComponent(municipio)}`, {
      cache: 'no-store',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json: { encontrada?: boolean; url?: string | null } | null) => {
        if (cancelado) return
        const proxima = json?.encontrada && json.url ? json.url : null
        setUrl(proxima)
        setVisivel(true)
        if (!proxima) onCarregandoFoto?.(false)
      })
      .catch(() => {
        if (cancelado) return
        setUrl(null)
        setVisivel(true)
        onCarregandoFoto?.(false)
      })
    return () => {
      cancelado = true
    }
  }, [municipio, onCarregandoFoto])

  const mostrarFoto = Boolean(municipio && url && !falhou)

  if (!municipio) {
    return (
      <section className="flex min-h-[168px] items-center rounded-[24px] border border-[var(--sig-border)] bg-white px-6 text-[15px] text-[var(--sig-text-secondary)]">
        Selecione um município para ver a prévia.
      </section>
    )
  }

  return (
    <section
      className="flex h-auto flex-col overflow-hidden rounded-[24px] border border-[var(--sig-border)] bg-white sm:h-[168px] sm:flex-row sm:items-stretch"
      aria-live="polite"
    >
      <div className="flex shrink-0 flex-col justify-between px-5 py-4 sm:h-full sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--sig-brand-soft)] text-[var(--sig-brand-hover)]">
            <MapPin className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[26px] font-semibold leading-none tracking-tight text-[var(--sig-text)]">
              {municipio}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--sig-text-muted)]">Piauí</p>
          </div>
        </div>

        <div className="mt-4 flex items-end">
          <Indicador valor={carregando ? '…' : formatarVotos(votos2022)} rotulo="Votos 2022" />
          <Indicador valor={carregando ? '…' : formatarVotos(votos2026)} rotulo="Votos 2026" />
          <Indicador valor={liderancas != null ? String(liderancas) : '—'} rotulo="Lideranças" />
          <div className="pl-4">
            <p className="text-[12px] text-[var(--sig-text-muted)]">Meta 2030</p>
            <button
              type="button"
              className="mt-1 text-[22px] font-semibold leading-none text-[var(--sig-text)]"
              aria-label="Definir meta"
            >
              —
            </button>
          </div>
        </div>
      </div>

      <div className="relative h-[148px] min-h-0 min-w-0 flex-1 overflow-hidden sm:h-full">
        {mostrarFoto ? (
          <img
            src={url ?? ''}
            alt={`Fotografia de ${municipio}`}
            className={cn(
              'absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-[250ms]',
              visivel ? 'opacity-100' : 'opacity-0',
            )}
            decoding="async"
            onLoad={() => onCarregandoFoto?.(false)}
            onError={() => {
              setFalhou(true)
              onCarregandoFoto?.(false)
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-[var(--sig-surface)] px-4 text-[13px] text-[var(--sig-text-muted)]">
            {municipio}
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-16 bg-gradient-to-r from-white to-transparent sm:block"
          aria-hidden
        />
      </div>
    </section>
  )
}

function Indicador({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <div className="border-r border-[var(--sig-border)] pr-4 pl-4 first:pl-0">
      <p className="text-[22px] font-semibold leading-none tabular-nums text-[var(--sig-text)]">{valor}</p>
      <p className="mt-1.5 text-[12px] text-[var(--sig-text-muted)]">{rotulo}</p>
    </div>
  )
}
