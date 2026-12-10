'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { MapPin, Users, Vote } from 'lucide-react'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { MunicipioMapaFallback } from '@/components/atendimento-fluxo/municipio-mapa-fallback'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'
import { cn } from '@/lib/utils'
import { getEleitoradoByCity } from '@/lib/eleitores'
import { getDemografiaMunicipio } from '@/lib/demografia-municipio'
import { getPopulacaoMunicipio, type MunicipioPopulacao } from '@/lib/populacao-ibge-local'
import { fetchPopulacaoIbge } from '@/lib/services/ficha-atendimento-client'
import { classificaPorteSuasFromFaixas } from '@/lib/suas-porte'

const NUMERAIS_ROMANOS = new Set(['II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX'])

function nomeDoMunicipio(nome: string): string {
  return nome
    .split(/\s+/)
    .map((parte) => (NUMERAIS_ROMANOS.has(parte.toUpperCase()) ? parte.toUpperCase() : parte))
    .join(' ')
}

function desenharFoto(canvas: HTMLCanvasElement, imagem: HTMLImageElement) {
  if (!imagem.naturalWidth || !imagem.naturalHeight) return
  const area = canvas.getBoundingClientRect()
  const densidade = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.round(area.width * densidade))
  canvas.height = Math.max(1, Math.round(area.height * densidade))
  const contexto = canvas.getContext('2d')
  if (!contexto) return
  const escala = Math.max(canvas.width / imagem.naturalWidth, canvas.height / imagem.naturalHeight)
  const largura = imagem.naturalWidth * escala
  const altura = imagem.naturalHeight * escala
  contexto.drawImage(imagem, (canvas.width - largura) / 2, (canvas.height - altura) / 2, largura, altura)
}

function FotoDoMunicipio({
  url,
  municipio,
  onErro,
}: {
  url: string
  municipio: string
  onErro: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imagemRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const imagem = imagemRef.current
    if (!canvas || !imagem) return
    const redesenhar = () => desenharFoto(canvas, imagem)
    if (imagem.complete && imagem.naturalWidth > 0) redesenhar()
    const observador = new ResizeObserver(redesenhar)
    observador.observe(canvas)
    return () => observador.disconnect()
  }, [url])

  return (
    <>
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        role="img"
        aria-label={`Fotografia de ${nomeDoMunicipio(municipio)}`}
      />
      <img
        ref={imagemRef}
        src={url}
        alt=""
        className="hidden"
        decoding="async"
        onLoad={() => {
          const canvas = canvasRef.current
          const imagem = imagemRef.current
          if (canvas && imagem) desenharFoto(canvas, imagem)
        }}
        onError={onErro}
      />
    </>
  )
}

function juntarNomes(nomes: string[]): string {
  if (nomes.length === 0) return ''
  if (nomes.length === 1) return nomes[0] ?? ''
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

export function EtapaBoasVindas({
  municipio,
  liderancas,
}: {
  municipio: string
  liderancas: LiderancaFluxo[]
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [falhaImg, setFalhaImg] = useState(false)
  const [populacaoIbge, setPopulacaoIbge] = useState<number | null>(null)
  const [populacaoPronta, setPopulacaoPronta] = useState(false)

  useEffect(() => {
    let cancelado = false
    setCarregando(true)
    setFalhaImg(false)
    setUrl(null)

    void fetch(`/api/atendimento-fluxo/municipio-imagem?municipio=${encodeURIComponent(municipio)}`, {
      cache: 'no-store',
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json: { encontrada?: boolean; url?: string | null } | null) => {
        if (cancelado) return
        setUrl(json?.encontrada && json.url ? json.url : null)
      })
      .catch(() => {
        if (!cancelado) setUrl(null)
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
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
  const mostrarFoto = Boolean(url && !falhaImg && !carregando)
  const contexto = `${municipio}:${nomes.join('|')}`

  return (
    <section key={contexto} className="pt-2 sm:pt-4" aria-labelledby="boas-vindas-titulo">
      {carregando || !populacaoPronta ? (
        <AvisoCarregando texto={`Carregando informações de ${nomeDoMunicipio(municipio)}…`} />
      ) : null}
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,55fr)_minmax(0,45fr)] lg:gap-12">
        <div className="min-w-0">
          <p className="signature-welcome-msg text-[12px] font-medium tracking-[0.08em] text-[var(--sig-text)]">
            ATENDIMENTO DO MANDATO
          </p>
          <h1
            id="boas-vindas-titulo"
            className="signature-welcome-title mt-4 text-[36px] font-medium leading-[1.08] tracking-[-0.03em] text-[#171A1C] sm:text-[44px] xl:text-[48px]"
          >
            Sejam bem-vindos!
          </h1>
          <p className="signature-welcome-msg mt-4 max-w-xl text-[17px] font-normal leading-relaxed text-[var(--sig-text-secondary)] sm:text-[18px]">
            É uma satisfação receber as lideranças de {nomeDoMunicipio(municipio)} no gabinete do deputado federal Jadyel Alencar.
          </p>

          <dl className="signature-welcome-indicators mt-8 flex flex-wrap items-stretch gap-y-5">
            <Indicador
              rotulo="População"
              valor={populacao != null ? populacao.toLocaleString('pt-BR') : '—'}
              icone="populacao"
            />
            <Indicador
              rotulo="Eleitores"
              valor={eleitores != null ? eleitores.toLocaleString('pt-BR') : '—'}
              icone="eleitores"
            />
            <Indicador
              rotulo="Porte"
              valor={porte && porte !== '-' ? porte : '—'}
              icone="porte"
              porte
            />
          </dl>

          <div className="signature-welcome-people mt-8 flex items-start gap-3 rounded-[20px] bg-[#F7F6F4] px-5 py-5 sm:px-6 sm:py-6">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sig-text-muted)]" strokeWidth={1.75} aria-hidden />
            <p className="text-[15px] leading-relaxed text-[var(--sig-text)] sm:text-[16px]">
              {nomes.length > 0 ? (
                <>
                  Participam:{' '}
                  <span className="font-medium">{juntarNomes(nomes)}.</span>
                </>
              ) : (
                'Nenhuma liderança selecionada para este atendimento.'
              )}
            </p>
          </div>
        </div>

        <div className="signature-welcome-photo relative aspect-[16/10] w-full overflow-hidden rounded-[26px] bg-[var(--sig-surface)]">
          {mostrarFoto && url ? (
            <FotoDoMunicipio url={url} municipio={municipio} onErro={() => setFalhaImg(true)} />
          ) : carregando ? (
            <div className="flex h-full items-center justify-center px-6 text-[14px] text-[var(--sig-text-muted)]">
              {nomeDoMunicipio(municipio)}
            </div>
          ) : (
            <MunicipioMapaFallback municipio={municipio} />
          )}
        </div>
      </div>
    </section>
  )
}

function Indicador({
  rotulo,
  valor,
  icone,
  porte = false,
}: {
  rotulo: string
  valor: string
  icone: 'populacao' | 'eleitores' | 'porte'
  porte?: boolean
}) {
  const Icone = icone === 'populacao' ? Users : icone === 'eleitores' ? Vote : MapPin
  return (
    <div className="flex min-w-0 items-start gap-3 border-l border-[var(--sig-border)] px-5 first:border-l-0 first:pl-0 sm:px-6">
      <Icone className="mt-1 h-4 w-4 shrink-0 text-[var(--sig-text-muted)]" strokeWidth={1.75} aria-hidden />
      <div className="min-w-0">
        <dt className="text-[13px] text-[var(--sig-text-muted)]">{rotulo}</dt>
        <dd
          className={cn(
            'mt-1 font-medium leading-tight text-[var(--sig-text)]',
            porte ? 'text-[20px] sm:text-[22px]' : 'text-[28px] tabular-nums sm:text-[30px]',
          )}
        >
          {valor}
        </dd>
      </div>
    </div>
  )
}
