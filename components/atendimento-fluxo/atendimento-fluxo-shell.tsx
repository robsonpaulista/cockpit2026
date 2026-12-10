'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TsePage, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'
import { resumoEleicoesHref } from '@/lib/resumo-eleicoes-hub-route'
import {
  ATENDIMENTO_FLUXO_ETAPAS,
  ATENDIMENTO_FLUXO_STORAGE_KEY,
  estadoInicialFluxo,
  type AtendimentoFluxoEstado,
  type LiderancaFluxo,
} from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { EtapaMunicipio } from '@/components/atendimento-fluxo/etapas/etapa-municipio'
import { EtapaLiderancas } from '@/components/atendimento-fluxo/etapas/etapa-liderancas'
import { EtapaBoasVindas } from '@/components/atendimento-fluxo/etapas/etapa-boas-vindas'
import { EtapaEleitoral } from '@/components/atendimento-fluxo/etapas/etapa-eleitoral'
import { EtapaAtendimento } from '@/components/atendimento-fluxo/etapas/etapa-atendimento'
import { EtapaInvestimentos } from '@/components/atendimento-fluxo/etapas/etapa-investimentos'

const TITULOS_ETAPA = [
  'Onde vamos atuar hoje?',
  'Quem participa do atendimento?',
  'Boas-vindas ao município',
  'Como está nossa evolução?',
  'Investimentos e demandas',
  'Atendimento do município',
] as const

function lerEstadoSalvo(): AtendimentoFluxoEstado {
  if (typeof window === 'undefined') return estadoInicialFluxo()
  try {
    const raw = sessionStorage.getItem(ATENDIMENTO_FLUXO_STORAGE_KEY)
    if (!raw) return estadoInicialFluxo()
    const parsed = JSON.parse(raw) as Partial<AtendimentoFluxoEstado>
    return {
      ...estadoInicialFluxo(),
      ...parsed,
      liderancasIds: Array.isArray(parsed.liderancasIds) ? parsed.liderancasIds : [],
      liderancas: Array.isArray(parsed.liderancas) ? parsed.liderancas : [],
      etapa:
        typeof parsed.etapa === 'number'
          ? Math.min(Math.max(0, parsed.etapa), ATENDIMENTO_FLUXO_ETAPAS.length - 1)
          : 0,
    }
  } catch {
    return estadoInicialFluxo()
  }
}

function gravarEstado(estado: AtendimentoFluxoEstado) {
  try {
    sessionStorage.setItem(ATENDIMENTO_FLUXO_STORAGE_KEY, JSON.stringify(estado))
  } catch {
    /* ignore */
  }
}

export function AtendimentoFluxoShell() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [estado, setEstado] = useState<AtendimentoFluxoEstado>(estadoInicialFluxo)
  const [pronto, setPronto] = useState(false)

  useEffect(() => {
    const salvo = lerEstadoSalvo()
    const cidadeUrl = searchParams.get('cidade')?.trim()
    if (cidadeUrl && !salvo.municipio) {
      setEstado({ ...salvo, municipio: cidadeUrl })
    } else {
      setEstado(salvo)
    }
    setPronto(true)
  }, [searchParams])

  useEffect(() => {
    if (!pronto) return
    gravarEstado(estado)
  }, [estado, pronto])

  const total = ATENDIMENTO_FLUXO_ETAPAS.length
  const ultima = estado.etapa >= total - 1
  const etapaCompacta = estado.etapa === 4 || estado.etapa === 5

  const podeAvancar = useMemo(() => {
    if (estado.etapa === 0) return Boolean(estado.municipio)
    return true
  }, [estado.etapa, estado.municipio])

  const setMunicipio = useCallback((municipio: string | null) => {
    setEstado((s) => ({
      ...s,
      municipio,
      liderancasIds: municipio && s.municipio === municipio ? s.liderancasIds : [],
      liderancas: municipio && s.municipio === municipio ? s.liderancas : [],
      etapa: municipio ? s.etapa : 0,
    }))
  }, [])

  const setLiderancas = useCallback((liderancas: LiderancaFluxo[], ids: string[]) => {
    setEstado((s) => ({ ...s, liderancas, liderancasIds: ids }))
  }, [])

  const irParaLegado = useCallback(() => {
    if (estado.municipio) persistResumoEleicoesCidade(estado.municipio, { buscaIniciada: true })
    router.push(
      resumoEleicoesHref('atendimento', {
        cidade: estado.municipio ?? undefined,
        fluxo: 'legado',
      }),
    )
  }, [estado.municipio, router])

  const anterior = () => setEstado((s) => ({ ...s, etapa: Math.max(0, s.etapa - 1) }))

  const continuar = useCallback(() => {
    if (!podeAvancar) return
    if (ultima) {
      try {
        sessionStorage.removeItem(ATENDIMENTO_FLUXO_STORAGE_KEY)
      } catch {
        /* ignore */
      }
      irParaLegado()
      return
    }
    setEstado((s) => ({ ...s, etapa: Math.min(total - 1, s.etapa + 1) }))
  }, [irParaLegado, podeAvancar, total, ultima])

  if (!pronto) {
    return (
      <TsePage>
        <p className="py-16 text-center text-[13px] text-[#717171]">Carregando atendimento…</p>
      </TsePage>
    )
  }

  return (
    <TsePage className="!bg-[#F7F7F5]">
      <header className="relative mb-5 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C4A035]">
              Atendimento do mandato
            </p>
            <h1 className="mt-1.5 text-[26px] font-extrabold leading-tight tracking-tight text-[#1a1a1a] sm:text-[30px]">
              {TITULOS_ETAPA[estado.etapa] ?? 'Atendimento do Mandato'}
            </h1>
            <Link
              href={resumoEleicoesHref('atendimento', {
                cidade: estado.municipio ?? undefined,
                fluxo: 'legado',
              })}
              className={cn(tseLinkAcaoClass, 'mt-2 inline-flex')}
              onClick={() => {
                if (estado.municipio) persistResumoEleicoesCidade(estado.municipio, { buscaIniciada: true })
              }}
            >
              Abrir tela clássica
            </Link>
          </div>
          <div className="flex items-start gap-4">
            <p className="pt-1 text-[13px] font-medium text-[#8a8a8a]">
              Etapa {estado.etapa + 1} de {total}
            </p>
            {/* PNG original de Brasília (sem next/image) */}
            <img
              src="/images/atendimento/ondas%20douradas.png"
              alt=""
              width={420}
              height={160}
              decoding="async"
              className="hidden h-[92px] w-auto max-w-[min(360px,38vw)] shrink-0 object-contain object-right md:block"
            />
          </div>
        </div>
      </header>

      <nav className="mb-6" aria-label="Etapas do atendimento">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={anterior}
            disabled={estado.etapa === 0}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E6E6E1] bg-white text-[#333] transition hover:border-[#EBB402] disabled:opacity-30"
            aria-label="Etapa anterior"
            title="Anterior"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.25} aria-hidden />
          </button>

          <ol className="grid min-w-0 flex-1 grid-cols-3 gap-x-2 gap-y-2 sm:grid-cols-6">
            {ATENDIMENTO_FLUXO_ETAPAS.map((etapa, i) => {
              const ativa = i === estado.etapa
              const feita = i < estado.etapa
              return (
                <li key={etapa.id}>
                  <button
                    type="button"
                    disabled={i > estado.etapa}
                    onClick={() => i <= estado.etapa && setEstado((s) => ({ ...s, etapa: i }))}
                    className="flex w-full flex-col items-stretch gap-1.5 text-left disabled:cursor-default"
                  >
                    <span
                      className={cn(
                        'h-1.5 w-full rounded-full',
                        feita || ativa ? 'bg-[#E8B923]' : 'bg-[#E6E6E1]',
                        ativa && 'shadow-[0_0_0_1px_rgba(232,185,35,0.15)]',
                      )}
                      aria-hidden
                    />
                    <span
                      className={cn(
                        'truncate text-[12px] font-semibold',
                        ativa ? 'text-[#1a1a1a]' : 'text-[#9a9a94]',
                      )}
                    >
                      {etapa.rotulo}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>

          <button
            type="button"
            onClick={continuar}
            disabled={!podeAvancar}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E6E6E1] bg-white text-[#333] transition hover:border-[#EBB402] disabled:opacity-30"
            aria-label={ultima ? 'Finalizar fluxo' : 'Próxima etapa'}
            title={ultima ? 'Finalizar' : 'Continuar'}
          >
            <ChevronRight className="h-4 w-4" strokeWidth={2.25} aria-hidden />
          </button>
        </div>
      </nav>

      <div className={cn('min-h-[46vh]', etapaCompacta && 'rounded-[18px]')}>
        {estado.etapa === 0 ? (
          <EtapaMunicipio
            municipio={estado.municipio}
            onSelecionar={setMunicipio}
            onIniciar={continuar}
          />
        ) : null}
        {estado.etapa === 1 && estado.municipio ? (
          <EtapaLiderancas
            municipio={estado.municipio}
            selecionadasIds={estado.liderancasIds}
            selecionadas={estado.liderancas}
            onChange={setLiderancas}
          />
        ) : null}
        {estado.etapa === 2 && estado.municipio ? (
          <EtapaBoasVindas municipio={estado.municipio} liderancas={estado.liderancas} />
        ) : null}
        {estado.etapa === 3 && estado.municipio ? <EtapaEleitoral municipio={estado.municipio} /> : null}
        {estado.etapa === 4 && estado.municipio ? (
          <EtapaInvestimentos municipio={estado.municipio} liderancas={estado.liderancas} />
        ) : null}
        {estado.etapa === 5 && estado.municipio ? (
          <EtapaAtendimento municipio={estado.municipio} />
        ) : null}
      </div>
    </TsePage>
  )
}
