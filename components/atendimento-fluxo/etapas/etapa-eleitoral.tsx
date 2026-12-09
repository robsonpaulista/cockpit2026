'use client'

import { useEffect, useMemo, useState } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import {
  fetchJadyelFederal2022VotosPorMunicipioPI,
  fetchJadyelFederal2026VotosPorMunicipioPI,
  obterVotos2022JadyelMunicipio,
} from '@/lib/jadyel-federal-2022-pi-votos'
import { TseCarregando } from '@/components/tse/tse-ui'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'

function fmt(n: number): string {
  return n.toLocaleString('pt-BR')
}

export function EtapaEleitoral({ municipio }: { municipio: string }) {
  const [votos2022, setVotos2022] = useState<number | null>(null)
  const [votos2026, setVotos2026] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelado = false
    setLoading(true)
    void (async () => {
      const [r22, r26] = await Promise.all([
        fetchJadyelFederal2022VotosPorMunicipioPI(),
        fetchJadyelFederal2026VotosPorMunicipioPI(),
      ])
      if (cancelado) return
      setVotos2022(r22 ? obterVotos2022JadyelMunicipio(r22.mapaNormalizado, municipio) : 0)
      setVotos2026(r26 ? obterVotos2022JadyelMunicipio(r26.mapaNormalizado, municipio) : 0)
      setLoading(false)
    })()
    return () => {
      cancelado = true
    }
  }, [municipio])

  const delta = useMemo(() => {
    if (votos2022 == null || votos2026 == null) return null
    const abs = votos2026 - votos2022
    const pct = votos2022 > 0 ? (abs / votos2022) * 100 : null
    return { abs, pct }
  }, [votos2022, votos2026])

  const positivo = (delta?.pct ?? 0) >= 0
  const pctLabel =
    delta?.pct != null
      ? `${delta.pct >= 0 ? '+' : ''}${delta.pct.toFixed(1).replace('.', ',')}%`
      : '—'

  if (loading) return <TseCarregando texto="Carregando comparativo eleitoral…" />

  return (
    <div className="flex min-h-[min(58vh,520px)] flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-full bg-[var(--tse-yellow)] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[var(--tse-text)]">
          Etapa 4 de {ATENDIMENTO_FLUXO_ETAPAS.length}
        </span>
        <p className="text-[13px] font-semibold text-[var(--tse-text)]">{municipio}</p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-[#EAEAE5] bg-white px-5 py-8 text-center shadow-sm sm:px-10 sm:py-10">
        <span className="mb-4 h-2 w-14 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
        <p className="text-[14px] font-extrabold uppercase tracking-[0.18em] text-[var(--tse-text)] sm:text-[15px]">
          Nossa evolução
        </p>
        <p
          className="mt-3 text-[64px] font-extrabold leading-none tracking-tight tabular-nums sm:text-[84px]"
          style={{ color: '#EBB402' }}
        >
          {pctLabel}
        </p>
        <p className="mt-4 flex items-center justify-center gap-2 text-[17px] font-bold text-[var(--tse-text)] sm:text-[18px]">
          {positivo ? (
            <TrendingUp className="h-5 w-5 text-[var(--tse-olive)]" aria-hidden />
          ) : (
            <TrendingDown className="h-5 w-5 text-[var(--tse-muted)]" aria-hidden />
          )}
          Crescimento eleitoral
        </p>

        <div className="mt-8 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
          <Metrica
            rotulo="Votos em 2022"
            valor={fmt(votos2022 ?? 0)}
          />
          <Metrica
            rotulo="Votos em 2026"
            valor={fmt(votos2026 ?? 0)}
            destaque
          />
          <Metrica
            rotulo="Diferença"
            valor={
              delta
                ? `${delta.abs >= 0 ? '+' : ''}${fmt(delta.abs)}`
                : '—'
            }
            subrotulo="votos"
          />
        </div>

        <div className="mt-8 flex w-full max-w-[240px] gap-2.5" aria-hidden>
          <span className="h-2.5 flex-1 rounded-full bg-[#E8E8E2]" />
          <span className="h-2.5 flex-1 rounded-full bg-[var(--tse-yellow)]" />
        </div>
      </div>
    </div>
  )
}

function Metrica({
  rotulo,
  valor,
  subrotulo,
  destaque,
}: {
  rotulo: string
  valor: string
  subrotulo?: string
  destaque?: boolean
}) {
  return (
    <div
      className={
        destaque
          ? 'rounded-xl border border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] px-4 py-4'
          : 'rounded-xl border border-[#EAEAE5] bg-[#FAFAF8] px-4 py-4'
      }
    >
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--tse-muted)]">{rotulo}</p>
      <p className="mt-1.5 text-[28px] font-extrabold leading-none tabular-nums text-[var(--tse-text)] sm:text-[32px]">
        {valor}
      </p>
      {subrotulo ? (
        <p className="mt-1 text-[12px] font-semibold text-[var(--tse-muted)]">{subrotulo}</p>
      ) : null}
    </div>
  )
}
