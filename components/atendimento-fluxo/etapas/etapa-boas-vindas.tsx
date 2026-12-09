'use client'

import { useEffect, useState } from 'react'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { cn } from '@/lib/utils'

type ImagemMunicipio = {
  url: string
  fonte: string
  titulo?: string | null
}

const FALLBACK_BG = '/images/dashboard/fundo-abstrato.png'

export function EtapaBoasVindas({
  municipio,
  liderancas,
}: {
  municipio: string
  liderancas: LiderancaFluxo[]
}) {
  const [imagem, setImagem] = useState<ImagemMunicipio | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [falhaImg, setFalhaImg] = useState(false)

  useEffect(() => {
    let cancelado = false
    setCarregando(true)
    setFalhaImg(false)
    setImagem(null)

    void (async () => {
      try {
        const res = await fetch(
          `/api/atendimento-fluxo/municipio-imagem?municipio=${encodeURIComponent(municipio)}`,
          { cache: 'no-store' },
        )
        const json = (await res.json().catch(() => null)) as
          | { encontrada?: boolean; url?: string | null; fonte?: string; titulo?: string | null }
          | null
        if (cancelado) return
        if (res.ok && json?.encontrada && json.url) {
          setImagem({
            url: json.url,
            fonte: json.fonte ?? 'google_cidade',
            titulo: json.titulo,
          })
        } else {
          setImagem(null)
        }
      } catch {
        if (!cancelado) setImagem(null)
      } finally {
        if (!cancelado) setCarregando(false)
      }
    })()

    return () => {
      cancelado = true
    }
  }, [municipio])

  const bgUrl = !falhaImg && imagem?.url ? imagem.url : FALLBACK_BG
  const fonteLabel =
    imagem?.fonte === 'google_prefeitura'
      ? 'Fonte: busca oficial / prefeitura'
      : imagem?.fonte === 'wikipedia'
        ? 'Fonte: Wikipedia'
        : imagem?.fonte === 'google_cidade'
          ? 'Fonte: foto da cidade'
          : null

  return (
    <section className="relative min-h-[min(62vh,560px)] overflow-hidden rounded-2xl border border-[#EAEAE5] bg-[#111] text-white shadow-sm">
      <img
        src={bgUrl}
        alt={imagem?.titulo ? String(imagem.titulo) : `Vista de ${municipio}`}
        className={cn(
          'absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500',
          carregando ? 'opacity-40' : 'opacity-100',
        )}
        decoding="async"
        onError={() => setFalhaImg(true)}
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/30"
        aria-hidden
      />

      <div className="relative flex min-h-[min(62vh,560px)] flex-col justify-between gap-8 p-5 sm:p-7 lg:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <span className="inline-flex items-center rounded-full bg-[var(--tse-yellow)] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#1a1a1a]">
            Etapa 3 de {ATENDIMENTO_FLUXO_ETAPAS.length}
          </span>
          {carregando ? (
            <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
              Buscando foto da cidade…
            </span>
          ) : fonteLabel ? (
            <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
              {fonteLabel}
            </span>
          ) : null}
        </div>

        <div
          className="max-w-2xl space-y-3.5 rounded-2xl bg-black/45 p-5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-[2px] sm:p-6"
          style={{ color: '#FFFFFF' }}
        >
          <p
            className="text-[12px] font-extrabold uppercase tracking-[0.14em] sm:text-[13px]"
            style={{ color: '#F1C300' }}
          >
            Gabinete do Deputado Federal · Boas-vindas
          </p>
          <h2
            className="text-[32px] font-extrabold leading-[1.08] tracking-tight sm:text-[42px]"
            style={{ color: '#FFFFFF', textShadow: '0 2px 18px rgba(0,0,0,0.55)' }}
          >
            Sejam bem-vindos a {municipio}!
          </h2>
          <p className="max-w-xl text-[16px] leading-relaxed sm:text-[17px]" style={{ color: '#F5F5F5' }}>
            Atendimento do mandato com{' '}
            <span className="font-bold" style={{ color: '#FFFFFF' }}>
              Jadyel Alencar
            </span>
            , Deputado Federal.
          </p>
          {liderancas.length > 0 ? (
            <p className="text-[14px] font-medium sm:text-[15px]" style={{ color: '#FFE9A3' }}>
              Participam: {liderancas.map((l) => l.nome).join(', ')}.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
