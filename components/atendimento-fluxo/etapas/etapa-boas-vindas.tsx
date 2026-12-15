'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { MapPin, Users, UsersRound, Vote } from 'lucide-react'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { MunicipioMapaFallback } from '@/components/atendimento-fluxo/municipio-mapa-fallback'
import {
  WELCOME_ASSET_HEIGHT,
  WELCOME_ASSET_WIDTH,
  WELCOME_PHOTO_MASK_PATH,
  WELCOME_PHOTO_MASK_VIEWBOX,
} from '@/components/atendimento-fluxo/welcome-photo-mask-path'
import { cn } from '@/lib/utils'
import { getEleitoradoByCity } from '@/lib/eleitores'
import { getDemografiaMunicipio } from '@/lib/demografia-municipio'
import { normalizarNomeMunicipioImagem } from '@/lib/municipio-imagem-cidade'
import { getPopulacaoMunicipio, type MunicipioPopulacao } from '@/lib/populacao-ibge-local'
import { fetchPopulacaoIbge } from '@/lib/services/ficha-atendimento-client'
import { classificaPorteSuasFromFaixas } from '@/lib/suas-porte'

const WELCOME_ASSET_SRC = '/images/atendimento/cockpit-signature-welcome.webp?v=1'

type MunicipioImagemMeta = {
  url: string | null
  fonte?: string | null
  titulo?: string | null
  contexto?: string | null
  semFoto?: boolean
}

function juntarNomes(nomes: string[]): string {
  if (nomes.length === 0) return ''
  if (nomes.length === 1) return nomes[0] ?? ''
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

function rotuloFonte(fonte?: string | null): string | null {
  if (!fonte || fonte === 'fallback') return null
  if (fonte === 'wikipedia') return 'Wikipedia'
  if (fonte === 'commons') return 'Wikimedia Commons'
  if (fonte === 'google_prefeitura') return 'Prefeitura / Google Imagens'
  if (fonte === 'google_cidade') return 'Google Imagens'
  if (fonte === 'web_imagens') return 'Busca de imagens'
  return fonte
}

function probeImagem(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = new window.Image()
    const timer = window.setTimeout(() => {
      probe.onload = null
      probe.onerror = null
      resolve(false)
    }, 12_000)
    probe.onload = () => {
      window.clearTimeout(timer)
      resolve(true)
    }
    probe.onerror = () => {
      window.clearTimeout(timer)
      resolve(false)
    }
    probe.referrerPolicy = 'no-referrer'
    probe.decoding = 'async'
    probe.src = src
  })
}

async function escolherUrlQueCarrega(candidatos: string[]): Promise<string | null> {
  const vistos = new Set<string>()
  for (const candidato of candidatos) {
    const src = candidato.trim()
    if (!src || vistos.has(src)) continue
    vistos.add(src)
    if (await probeImagem(src)) return src
  }
  return null
}

export function EtapaBoasVindas({
  municipio,
  liderancas,
}: {
  municipio: string
  liderancas: LiderancaFluxo[]
}) {
  const clipId = `welcome-photo-clip-${useId().replace(/:/g, '')}`
  const [imagem, setImagem] = useState<MunicipioImagemMeta | null>(null)
  const [carregandoFoto, setCarregandoFoto] = useState(true)
  const [falhaImg, setFalhaImg] = useState(false)
  const [populacaoIbge, setPopulacaoIbge] = useState<number | null>(null)
  const [populacaoPronta, setPopulacaoPronta] = useState(false)

  useEffect(() => {
    let cancelado = false
    setCarregandoFoto(true)
    setFalhaImg(false)
    setImagem(null)

    void fetch(`/api/atendimento-fluxo/municipio-imagem?municipio=${encodeURIComponent(municipio)}`, {
      cache: 'no-store',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then(
        async (
          json: {
            encontrada?: boolean
            url?: string | null
            urlOriginal?: string | null
            candidatos?: string[] | null
            fonte?: string | null
            titulo?: string | null
            contexto?: string | null
            semFoto?: boolean
          } | null,
        ) => {
          if (cancelado) return
          if (!json || !(json.url || json.contexto || json.titulo || json.fonte === 'wikipedia' || json.fonte === 'web_imagens')) {
            setImagem(null)
            return
          }

          const fila = [
            ...(Array.isArray(json.candidatos) ? json.candidatos : []),
            json.url,
            json.urlOriginal,
          ].filter((u): u is string => Boolean(u && u.trim()))

          const urlOk = fila.length > 0 ? await escolherUrlQueCarrega(fila) : null
          if (cancelado) return

          setImagem({
            url: urlOk,
            fonte: json.fonte,
            titulo: json.titulo,
            contexto: json.contexto,
            semFoto: !urlOk,
          })
          setFalhaImg(!urlOk && fila.length > 0)
        },
      )
      .catch(() => {
        if (!cancelado) setImagem(null)
      })
      .finally(() => {
        if (!cancelado) setCarregandoFoto(false)
      })

    return () => {
      cancelado = true
    }
  }, [municipio])

  useEffect(() => {
    let cancelado = false
    setPopulacaoIbge(null)
    setPopulacaoPronta(false)
    void fetchPopulacaoIbge()
      .then((lista: MunicipioPopulacao[]) => {
        if (cancelado) return
        setPopulacaoIbge(getPopulacaoMunicipio(lista, municipio))
      })
      .catch(() => {
        if (!cancelado) setPopulacaoIbge(null)
      })
      .finally(() => {
        if (!cancelado) setPopulacaoPronta(true)
      })
    return () => {
      cancelado = true
    }
  }, [municipio])

  const demografia = useMemo(() => getDemografiaMunicipio(municipio), [municipio])
  const populacao =
    populacaoIbge ?? demografia?.populacao_estimada_ultimo_ano ?? demografia?.populacao_censo_2022 ?? null
  const eleitores = useMemo(() => getEleitoradoByCity(municipio), [municipio])
  const porte = populacao != null ? classificaPorteSuasFromFaixas(populacao).porte : null
  const nomes = liderancas.map((lideranca) => lideranca.nome.trim()).filter(Boolean)
  const municipioNome = normalizarNomeMunicipioImagem(municipio)
  const mostrarFoto = Boolean(imagem?.url && !falhaImg && !carregandoFoto)
  const credito = rotuloFonte(imagem?.fonte)
  // Só cita fonte quando a foto aparece, ou quando há referência Wikipedia sem foto.
  const mostrarCredito = Boolean(
    !carregandoFoto &&
      imagem &&
      (mostrarFoto || (imagem.fonte === 'wikipedia' && (imagem.contexto || imagem.titulo))),
  )
  const contexto = `${municipio}:${nomes.join('|')}`

  return (
    <section key={contexto} className="signature-welcome" aria-label={`Boas-vindas a ${municipioNome}`}>
      <div className="signature-welcome__viewport">
        <div className="signature-welcome__stage">
          {/* Camada 01 — asset Signature */}
          <img
            src={WELCOME_ASSET_SRC}
            alt=""
            width={WELCOME_ASSET_WIDTH}
            height={WELCOME_ASSET_HEIGHT}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill"
          />

          {/* Camada 02 — fotografia na abertura (mesmo viewBox do asset) */}
          <svg
            className="signature-welcome-photo pointer-events-none absolute inset-0 h-full w-full"
            viewBox={WELCOME_PHOTO_MASK_VIEWBOX}
            preserveAspectRatio="none"
            role="img"
            aria-label={mostrarFoto ? `Fotografia de ${municipioNome}` : undefined}
          >
            <defs>
              <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
                <path d={WELCOME_PHOTO_MASK_PATH} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              {mostrarFoto && imagem?.url ? (
                <image
                  href={imagem.url}
                  x="0"
                  y="0"
                  width={WELCOME_ASSET_WIDTH}
                  height={WELCOME_ASSET_HEIGHT}
                  preserveAspectRatio="xMidYMid slice"
                  onError={() => setFalhaImg(true)}
                />
              ) : (
                <>
                  <rect
                    x="0"
                    y="0"
                    width={WELCOME_ASSET_WIDTH}
                    height={WELCOME_ASSET_HEIGHT}
                    fill="#F3F1EC"
                  />
                  {!carregandoFoto ? (
                    <foreignObject
                      x={WELCOME_ASSET_WIDTH * 0.48}
                      y={WELCOME_ASSET_HEIGHT * 0.12}
                      width={WELCOME_ASSET_WIDTH * 0.5}
                      height={WELCOME_ASSET_HEIGHT * 0.72}
                    >
                      <div className="h-full w-full">
                        <MunicipioMapaFallback municipio={municipio} />
                      </div>
                    </foreignObject>
                  ) : null}
                </>
              )}
            </g>
          </svg>

          {/* Camada 03 — conteúdo textual à esquerda (~43%) */}
          <div className="absolute inset-0 z-[1]">
            <div className="signature-welcome__content flex h-full w-[min(48%,56rem)] flex-col justify-start pb-[clamp(1rem,3vh,2.5rem)] pl-[clamp(7rem,13vw,11rem)] pr-[clamp(1rem,2.5vw,2.25rem)] pt-[clamp(2.25rem,7vh,4.5rem)]">
              <p className="signature-welcome-msg min-w-0 text-[clamp(0.95rem,1.35vw,1.2rem)] font-normal leading-relaxed text-[#5C6570]">
                É uma satisfação receber as lideranças de{' '}
                <span
                  className="block leading-[1.08] tracking-[-0.02em] text-[#171A1C]"
                  style={{
                    fontSize: 'clamp(1.55rem, 3.1vw, 2.65rem)',
                    fontWeight: 750,
                  }}
                >
                  {municipioNome}
                </span>
              </p>

              <dl className="signature-welcome-indicators mt-[clamp(1.1rem,2.6vh,1.85rem)] flex flex-nowrap items-stretch">
                <Indicador
                  rotulo="População"
                  valor={populacao != null ? populacao.toLocaleString('pt-BR') : '—'}
                  Icone={Users}
                />
                <Indicador
                  rotulo="Eleitores"
                  valor={eleitores != null ? eleitores.toLocaleString('pt-BR') : '—'}
                  Icone={Vote}
                />
                <Indicador
                  rotulo="Porte"
                  valor={porte && porte !== '-' ? porte : '—'}
                  Icone={MapPin}
                  ultimo
                />
              </dl>

              <div className="signature-welcome-people mt-[clamp(1rem,2.4vh,1.75rem)] flex items-start gap-3 rounded-[20px] bg-[#F5F5F5] px-4 py-4 sm:px-5 sm:py-5">
                <UsersRound
                  className="mt-0.5 h-[1.35rem] w-[1.35rem] shrink-0 text-[var(--sig-brand)]"
                  strokeWidth={1.7}
                  aria-hidden
                />
                <div className="min-w-0 text-[clamp(0.9rem,1.15vw,1.05rem)] leading-relaxed text-[#171A1C]">
                  {nomes.length > 0 ? (
                    <>
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-[#6B7280]">
                        {nomes.length} liderança{nomes.length === 1 ? '' : 's'}
                      </p>
                      <p className="mt-1">
                        Participam: <span className="font-semibold">{juntarNomes(nomes)}.</span>
                      </p>
                    </>
                  ) : (
                    <p>Nenhuma liderança selecionada para este atendimento.</p>
                  )}
                </div>
              </div>

              {mostrarCredito && imagem ? (
                <p className="signature-welcome-msg mt-3 text-[11px] leading-snug text-[#8A929A]">
                  {mostrarFoto ? 'Foto' : 'Referência'}
                  {credito ? `: ${credito}` : ''}
                  {imagem.titulo ? ` · ${imagem.titulo}` : ''}
                  {imagem.contexto ? (
                    <>
                      {' · '}
                      <a
                        href={imagem.contexto}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-[#C5C9CE] underline-offset-2 hover:text-[#171A1C]"
                      >
                        fonte
                      </a>
                    </>
                  ) : null}
                </p>
              ) : null}

              {!populacaoPronta ? (
                <p className="sr-only">Carregando indicadores de {municipioNome}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Indicador({
  rotulo,
  valor,
  Icone,
  ultimo = false,
}: {
  rotulo: string
  valor: string
  Icone: typeof Users
  ultimo?: boolean
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 shrink items-start gap-2.5 px-[clamp(0.5rem,1.1vw,0.95rem)] first:pl-0',
        !ultimo && 'border-r border-[#E6E8EB]',
      )}
    >
      <Icone
        className="mt-0.5 h-[clamp(1.4rem,1.9vw,1.75rem)] w-[clamp(1.4rem,1.9vw,1.75rem)] shrink-0 text-[var(--sig-brand)]"
        strokeWidth={1.65}
        aria-hidden
      />
      <div className="min-w-0">
        <dt className="whitespace-nowrap text-[clamp(11px,0.9vw,13px)] text-[#6B7280]">{rotulo}</dt>
        <dd className="mt-0.5 whitespace-nowrap text-[clamp(0.95rem,1.45vw,1.35rem)] font-semibold leading-tight tabular-nums text-[#171A1C]">
          {valor}
        </dd>
      </div>
    </div>
  )
}
