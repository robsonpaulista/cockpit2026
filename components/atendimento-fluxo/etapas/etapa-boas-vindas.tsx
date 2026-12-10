'use client'

import { useEffect, useMemo, useState } from 'react'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { cn } from '@/lib/utils'
import { getEleitoradoByCity } from '@/lib/eleitores'
import { getDemografiaMunicipio } from '@/lib/demografia-municipio'
import { getPopulacaoMunicipio, type MunicipioPopulacao } from '@/lib/populacao-ibge-local'
import { fetchPopulacaoIbge } from '@/lib/services/ficha-atendimento-client'
import { classificaPorteSuasFromFaixas } from '@/lib/suas-porte'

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
  const [populacaoIbge, setPopulacaoIbge] = useState<number | null>(null)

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

  useEffect(() => {
    let cancelado = false
    setPopulacaoIbge(null)
    void fetchPopulacaoIbge()
      .then((lista: MunicipioPopulacao[]) => {
        if (cancelado) return
        setPopulacaoIbge(getPopulacaoMunicipio(lista, municipio))
      })
      .catch(() => {
        if (!cancelado) setPopulacaoIbge(null)
      })
    return () => {
      cancelado = true
    }
  }, [municipio])

  const demografia = useMemo(() => getDemografiaMunicipio(municipio), [municipio])
  const populacao =
    populacaoIbge ??
    demografia?.populacao_estimada_ultimo_ano ??
    demografia?.populacao_censo_2022 ??
    null
  const eleitores = useMemo(() => getEleitoradoByCity(municipio), [municipio])
  const porte = populacao != null ? classificaPorteSuasFromFaixas(populacao).porte : null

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
        className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/20 to-black/10"
        aria-hidden
      />

      <div className="relative min-h-[min(62vh,560px)] p-5 sm:p-7 lg:p-8">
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

        <div className="absolute inset-0 flex items-center justify-center px-5 sm:px-8">
          <div
            className="w-full max-w-2xl space-y-3.5 rounded-2xl border border-white/30 bg-[#8b9098]/25 p-5 text-center shadow-[0_8px_32px_rgba(15,23,42,0.14)] backdrop-blur-xl sm:p-6"
            style={{ color: '#FFFFFF' }}
          >
            <p
              className="text-[12px] font-extrabold uppercase tracking-[0.14em] sm:text-[13px]"
              style={{ color: '#F1C300' }}
            >
              Boas-vindas ao Gabinete do Deputado Federal Jadyel Alencar
            </p>
            <h2
              className="text-[32px] font-extrabold leading-[1.08] tracking-tight sm:text-[42px]"
              style={{ color: '#FFFFFF', textShadow: '0 2px 18px rgba(0,0,0,0.55)' }}
            >
              Sejam bem-vindos a {municipio}!
            </h2>
            <dl className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl border border-white/20 bg-white/12 px-2 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide" style={{ color: '#F1C300' }}>
                  População
                </dt>
                <dd className="mt-0.5 text-[15px] font-extrabold tabular-nums sm:text-[17px]" style={{ color: '#FFFFFF' }}>
                  {populacao != null ? populacao.toLocaleString('pt-BR') : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/12 px-2 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide" style={{ color: '#F1C300' }}>
                  Eleitores
                </dt>
                <dd className="mt-0.5 text-[15px] font-extrabold tabular-nums sm:text-[17px]" style={{ color: '#FFFFFF' }}>
                  {eleitores != null ? eleitores.toLocaleString('pt-BR') : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/12 px-2 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide" style={{ color: '#F1C300' }}>
                  Porte
                </dt>
                <dd className="mt-0.5 text-[13px] font-extrabold leading-tight sm:text-[15px]" style={{ color: '#FFFFFF' }}>
                  {porte && porte !== '-' ? porte : '—'}
                </dd>
              </div>
            </dl>
            {liderancas.length > 0 ? (
              <p className="text-[14px] font-medium sm:text-[15px]" style={{ color: '#FFE9A3' }}>
                Participam: {liderancas.map((l) => l.nome).join(', ')}.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
