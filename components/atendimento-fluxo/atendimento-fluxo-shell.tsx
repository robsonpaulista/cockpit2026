'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  HeartHandshake,
  Layers,
  MapPin,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { TsePage, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'
import { resumoEleicoesHref } from '@/lib/resumo-eleicoes-hub-route'
import {
  ATENDIMENTO_FLUXO_ETAPAS,
  ATENDIMENTO_FLUXO_STORAGE_KEY,
  estadoInicialFluxo,
  type AtendimentoFluxoEstado,
  type AtendimentoFluxoIcone,
  type LiderancaFluxo,
} from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { EtapaMunicipio } from '@/components/atendimento-fluxo/etapas/etapa-municipio'
import { EtapaLiderancas } from '@/components/atendimento-fluxo/etapas/etapa-liderancas'
import { EtapaBoasVindas } from '@/components/atendimento-fluxo/etapas/etapa-boas-vindas'
import { EtapaEleitoral } from '@/components/atendimento-fluxo/etapas/etapa-eleitoral'
import { EtapaAtendimento } from '@/components/atendimento-fluxo/etapas/etapa-atendimento'
import { EtapaInvestimentos } from '@/components/atendimento-fluxo/etapas/etapa-investimentos'

const ICONES: Record<AtendimentoFluxoIcone, LucideIcon> = {
  'map-pin': MapPin,
  users: Users,
  'heart-handshake': HeartHandshake,
  'bar-chart': BarChart3,
  'file-text': FileText,
  layers: Layers,
}

const setaNavClass =
  'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5E5DF] bg-white text-[var(--tse-text)] transition hover:border-[var(--tse-yellow)] hover:bg-[var(--tse-yellow-soft)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[#E5E5DF] disabled:hover:bg-white'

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

  const etapaAtual = ATENDIMENTO_FLUXO_ETAPAS[estado.etapa]
  const total = ATENDIMENTO_FLUXO_ETAPAS.length
  const ultima = estado.etapa >= total - 1
  const etapaCompacta = estado.etapa === 2 || estado.etapa === 4 || estado.etapa === 5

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

  const continuar = () => {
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
  }

  if (!pronto) {
    return (
      <TsePage>
        <p className="py-16 text-center text-[13px] text-[var(--tse-muted)]">Carregando atendimento…</p>
      </TsePage>
    )
  }

  return (
    <TsePage>
      {!etapaCompacta ? (
        <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--tse-gold-text)]">
              Fluxo guiado
            </p>
            <h1 className="mt-1 text-[28px] font-extrabold leading-none tracking-tight text-[var(--tse-text)] sm:text-[32px]">
              Atendimento do Mandato
            </h1>
            <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-[var(--tse-muted)]">
              Jornada completa de atendimento às lideranças, com informações políticas, de gestão e
              investimentos.
            </p>
            <Link
              href={resumoEleicoesHref('atendimento', {
                cidade: estado.municipio ?? undefined,
                fluxo: 'legado',
              })}
              className={cn(tseLinkAcaoClass, 'mt-3 inline-flex')}
              onClick={() => {
                if (estado.municipio) persistResumoEleicoesCidade(estado.municipio, { buscaIniciada: true })
              }}
            >
              Abrir tela clássica
            </Link>
          </div>
          {/* PNG original (sem next/image) para não recomprimir */}
          <img
            src="/images/atendimento/ondas%20douradas.png"
            alt=""
            width={420}
            height={160}
            decoding="async"
            className="hidden h-[120px] w-auto max-w-[min(420px,42vw)] shrink-0 object-contain object-right lg:block"
          />
        </header>
      ) : (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--tse-text)]">
            Fluxo · {etapaAtual?.rotulo}
            {estado.municipio ? ` · ${estado.municipio}` : ''}
          </p>
          <Link
            href={resumoEleicoesHref('atendimento', {
              cidade: estado.municipio ?? undefined,
              fluxo: 'legado',
            })}
            className={tseLinkAcaoClass}
            onClick={() => {
              if (estado.municipio) persistResumoEleicoesCidade(estado.municipio, { buscaIniciada: true })
            }}
          >
            Tela clássica
          </Link>
        </div>
      )}

      <nav
        className="mb-6 rounded-2xl border border-[#EAEAE5] bg-white px-2 py-3 shadow-sm sm:px-4"
        aria-label="Etapas do atendimento"
      >
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={anterior}
            disabled={estado.etapa === 0}
            className={setaNavClass}
            aria-label="Etapa anterior"
            title="Anterior"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.25} aria-hidden />
          </button>

          <div className="min-w-0 flex-1">
            <ol className="flex items-stretch gap-0 overflow-x-auto">
              {ATENDIMENTO_FLUXO_ETAPAS.map((etapa, i) => {
                const ativa = i === estado.etapa
                const feita = i < estado.etapa
                const Icone = ICONES[etapa.icone]
                return (
                  <li key={etapa.id} className="relative flex min-w-[72px] flex-1 flex-col items-center">
                    {i < ATENDIMENTO_FLUXO_ETAPAS.length - 1 ? (
                      <span
                        className={cn(
                          'absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-5 h-[2px]',
                          feita || ativa ? 'bg-[var(--tse-yellow)]' : 'bg-[#E8E8E2]',
                        )}
                        aria-hidden
                      />
                    ) : null}
                    <button
                      type="button"
                      disabled={i > estado.etapa}
                      onClick={() => i <= estado.etapa && setEstado((s) => ({ ...s, etapa: i }))}
                      className={cn(
                        'relative z-[1] flex w-full flex-col items-center gap-1.5 rounded-xl px-1 py-1 transition',
                        i > estado.etapa && 'opacity-40',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-full border-2 transition',
                          ativa
                            ? 'border-[var(--tse-yellow)] bg-[var(--tse-yellow)] text-[var(--tse-text)] shadow-[0_4px_12px_rgba(235,180,2,0.35)]'
                            : feita
                              ? 'border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] text-[var(--tse-gold-text)]'
                              : 'border-[#E5E5DF] bg-white text-[var(--tse-muted)]',
                        )}
                      >
                        {feita && !ativa ? (
                          <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                        ) : (
                          <Icone className="h-4 w-4" strokeWidth={2.25} />
                        )}
                      </span>
                      <span
                        className={cn(
                          'truncate text-[10px] font-bold uppercase tracking-wide',
                          ativa ? 'text-[var(--tse-text)]' : 'text-[var(--tse-muted)]',
                        )}
                      >
                        {etapa.rotulo}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
            <p className="mt-1.5 text-center text-[11px] font-semibold text-[var(--tse-muted)]">
              Etapa {estado.etapa + 1} de {total}
              {etapaAtual ? ` · ${etapaAtual.rotulo}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={continuar}
            disabled={!podeAvancar}
            className={cn(
              setaNavClass,
              podeAvancar &&
                'border-[var(--tse-yellow)] bg-[var(--tse-yellow)] text-[var(--tse-text)] hover:border-[var(--tse-yellow)] hover:bg-[var(--tse-yellow)] hover:opacity-90',
            )}
            aria-label={ultima ? 'Finalizar fluxo' : 'Próxima etapa'}
            title={ultima ? 'Finalizar' : 'Continuar'}
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.25} aria-hidden />
          </button>
        </div>
      </nav>

      <div className={cn('min-h-[46vh]', !etapaCompacta && 'rounded-2xl border border-[#EAEAE5] bg-white p-5 shadow-sm sm:p-7')}>
        {estado.etapa === 0 ? (
          <EtapaMunicipio municipio={estado.municipio} onSelecionar={setMunicipio} />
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
          <EtapaAtendimento municipio={estado.municipio} />
        ) : null}
        {estado.etapa === 5 && estado.municipio ? (
          <EtapaInvestimentos municipio={estado.municipio} liderancas={estado.liderancas} />
        ) : null}
      </div>
    </TsePage>
  )
}
