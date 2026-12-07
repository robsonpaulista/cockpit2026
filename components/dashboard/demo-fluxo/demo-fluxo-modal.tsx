'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { Check, ChevronLeft, ChevronRight, ExternalLink, Lock, Pause, Play, RotateCcw, Workflow, X } from 'lucide-react'
import { TSE_TOKENS } from '@/components/tse/tse-tokens'
import type { CanAccessFn } from '@/lib/page-access'
import { cn } from '@/lib/utils'
import { ETAPAS_DEMO, ROTULO_FASE, type EtapaDemo, type FaseDemo } from './etapas'
import './demo-fluxo.css'

/** Tempo de permanência em cada etapa durante a reprodução automática. */
const INTERVALO_MS = 6500

interface GrupoFase {
  fase: FaseDemo
  colunas: number
}

/** Agrupa etapas consecutivas da mesma fase para desenhar o cabeçalho do fluxo. */
function agruparFases(etapas: readonly EtapaDemo[]): GrupoFase[] {
  const grupos: GrupoFase[] = []
  for (const etapa of etapas) {
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.fase === etapa.fase) ultimo.colunas += 1
    else grupos.push({ fase: etapa.fase, colunas: 1 })
  }
  return grupos
}

function iniciaTocando(): boolean {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const botaoCabecalho =
  'inline-flex h-8 items-center gap-1.5 rounded-md bg-white/60 px-2.5 text-[12px] font-semibold text-[var(--tse-text)] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tse-text)]'

const botaoNavegacao =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6E6E3] bg-white px-3 text-[13px] font-semibold text-[var(--tse-text)] transition hover:bg-[#F4F4F2] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white'

export interface DemoFluxoModalProps {
  canAccess: CanAccessFn
  onFechar: () => void
}

export function DemoFluxoModal({ canAccess, onFechar }: DemoFluxoModalProps) {
  const total = ETAPAS_DEMO.length
  const [ativa, setAtiva] = useState<number>(0)
  const [tocando, setTocando] = useState<boolean>(iniciaTocando)
  /** Muda a cada (re)início para reiniciar a barra de tempo mesmo na mesma etapa. */
  const [reinicio, setReinicio] = useState<number>(0)
  const painelRef = useRef<HTMLDivElement>(null)
  const fecharRef = useRef<HTMLButtonElement>(null)
  const noAtivoRef = useRef<HTMLLIElement>(null)

  const grupos = useMemo(() => agruparFases(ETAPAS_DEMO), [])
  const etapa = ETAPAS_DEMO[ativa]
  const ultima = ativa === total - 1
  const progresso = (ativa / (total - 1)) * 100
  const liberada = etapa.permissao(canAccess)
  const Icone = etapa.icone

  useEffect(() => {
    if (!tocando) return
    if (ativa >= total - 1) {
      setTocando(false)
      return
    }
    const id = window.setTimeout(() => setAtiva((a) => Math.min(a + 1, total - 1)), INTERVALO_MS)
    return () => window.clearTimeout(id)
  }, [tocando, ativa, total])

  /** Em telas estreitas o fluxo rola na horizontal: mantém o nó ativo visível. */
  useEffect(() => {
    noAtivoRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [ativa])

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onFechar()
        return
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        setTocando(false)
        setAtiva((a) => (e.key === 'ArrowRight' ? Math.min(a + 1, total - 1) : Math.max(a - 1, 0)))
        return
      }
      if (e.key === 'Tab' && painelRef.current) {
        const focaveis = painelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
        if (focaveis.length === 0) return
        const primeiro = focaveis[0]
        const final = focaveis[focaveis.length - 1]
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault()
          final.focus()
        } else if (!e.shiftKey && document.activeElement === final) {
          e.preventDefault()
          primeiro.focus()
        }
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onFechar, total])

  useEffect(() => {
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fecharRef.current?.focus()
    return () => {
      document.body.style.overflow = anterior
    }
  }, [])

  const irPara = (indice: number): void => {
    setTocando(false)
    setAtiva(Math.min(Math.max(indice, 0), total - 1))
  }

  const alternarReproducao = (): void => {
    if (tocando) {
      setTocando(false)
      return
    }
    if (ultima) setAtiva(0)
    setReinicio((r) => r + 1)
    setTocando(true)
  }

  const reiniciar = (): void => {
    setAtiva(0)
    setReinicio((r) => r + 1)
    setTocando(true)
  }

  return createPortal(
    <div
      data-tse-escopo=""
      style={TSE_TOKENS as CSSProperties}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
    >
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-fluxo-titulo"
        className="flex max-h-full w-full max-w-[1180px] flex-col overflow-hidden rounded-2xl bg-white text-[var(--tse-text)] shadow-2xl"
      >
        <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-[var(--cockpit-top-line)] bg-[var(--cockpit-top-bg)] px-4 sm:px-5">
          <Workflow className="h-5 w-5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 id="demo-fluxo-titulo" className="truncate text-[15px] font-bold leading-tight">
              Como o Cockpit X funciona
            </h2>
            <p className="hidden truncate text-[11.5px] leading-tight opacity-80 sm:block">
              Do atendimento às lideranças até o Resultado 2026
            </p>
          </div>
          <button type="button" onClick={alternarReproducao} className={botaoCabecalho}>
            {tocando ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
            <span className="hidden sm:inline">{tocando ? 'Pausar' : ultima ? 'Rever' : 'Reproduzir'}</span>
          </button>
          <button type="button" onClick={reiniciar} className={botaoCabecalho} aria-label="Reiniciar demonstração">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
          <button
            ref={fecharRef}
            type="button"
            onClick={onFechar}
            className={cn(botaoCabecalho, 'w-8 justify-center px-0')}
            aria-label="Fechar demonstração"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Fluxo */}
          <div className="overflow-x-auto px-4 pb-4 pt-5 sm:px-6">
            <div className="min-w-[780px]">
              <div
                className="mb-3 grid gap-x-2"
                style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
                aria-hidden
              >
                {grupos.map((g) => (
                  <div key={g.fase} className="flex items-center gap-2" style={{ gridColumn: `span ${g.colunas}` }}>
                    <div className="h-px flex-1 bg-[#E6E6E3]" />
                    <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--tse-muted)]">
                      {ROTULO_FASE[g.fase]}
                    </div>
                    <div className="h-px flex-1 bg-[#E6E6E3]" />
                  </div>
                ))}
              </div>

              <div className="relative">
                <div
                  className="absolute top-5 h-[3px] -translate-y-1/2 rounded-full bg-[var(--tse-zero)]"
                  style={{ left: `calc(100% / ${total * 2})`, right: `calc(100% / ${total * 2})` }}
                  aria-hidden
                >
                  <div
                    className="demo-fluxo-progresso relative h-full rounded-full bg-[var(--tse-olive)]"
                    style={{ width: `${progresso}%` }}
                  >
                    <span className="demo-fluxo-cabeca absolute right-0 top-1/2 h-3 w-3 rounded-full bg-[var(--tse-yellow)] ring-2 ring-white" />
                  </div>
                </div>

                <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
                  {ETAPAS_DEMO.map((e, i) => {
                    const concluida = i < ativa
                    const atual = i === ativa
                    const IconeNo = e.icone
                    return (
                      <li key={e.id} ref={atual ? noAtivoRef : undefined} className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => irPara(i)}
                          aria-current={atual ? 'step' : undefined}
                          aria-label={`Etapa ${i + 1} de ${total}: ${e.rotuloCurto}`}
                          className="group flex w-full flex-col items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tse-text)]"
                        >
                          <span
                            className={cn(
                              'relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all duration-500',
                              concluida && 'border-[var(--tse-olive)] bg-[var(--tse-olive)] text-white',
                              atual &&
                                'demo-fluxo-no-ativo scale-110 border-[var(--tse-yellow)] bg-[var(--tse-yellow)] text-[var(--tse-text)]',
                              !concluida &&
                                !atual &&
                                'border-[var(--tse-zero)] bg-white text-[var(--tse-muted)] group-hover:border-[var(--tse-yellow)]',
                            )}
                          >
                            {concluida ? (
                              <Check className="h-4 w-4" aria-hidden />
                            ) : (
                              <IconeNo className="h-[18px] w-[18px]" aria-hidden />
                            )}
                          </span>
                          <span className="flex flex-col items-center gap-0.5 text-center">
                            <span
                              className={cn(
                                'text-[11px] font-bold tabular-nums',
                                atual ? 'text-[var(--tse-gold-text)]' : 'text-[var(--tse-muted)]',
                              )}
                            >
                              {String(i + 1).padStart(2, '0')}
                            </span>
                            <span
                              className={cn(
                                'text-[12px] leading-tight',
                                atual ? 'font-bold text-[var(--tse-text)]' : 'font-medium text-[var(--tse-muted)]',
                              )}
                            >
                              {e.rotuloCurto}
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </div>
          </div>

          {/* Barra de tempo da etapa */}
          <div className="h-[3px] bg-[#F0F0EC]" aria-hidden>
            {tocando && !ultima ? (
              <div
                key={`${ativa}-${reinicio}`}
                className="demo-fluxo-timer h-full bg-[var(--tse-yellow)]"
                style={{ animationDuration: `${INTERVALO_MS}ms` }}
              />
            ) : null}
          </div>

          {/* Detalhe da etapa */}
          <section
            key={etapa.id}
            aria-live="polite"
            className="demo-fluxo-entrada grid gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--tse-yellow)_40%,white)] bg-[var(--tse-yellow-soft)] text-[var(--tse-gold-text)]">
                  <Icone className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--tse-muted)]">
                    Etapa {ativa + 1} de {total} · {ROTULO_FASE[etapa.fase]}
                  </div>
                  <div className="truncate text-[12.5px] text-[var(--tse-muted)]">{etapa.modulo}</div>
                </div>
              </div>

              <h3 className="mt-3 text-[22px] font-bold leading-tight tracking-tight">{etapa.titulo}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#4B4B4B]">{etapa.descricao}</p>

              <div className="mt-4 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--tse-muted)]">
                O que você faz aqui
              </div>
              <ul className="mt-2 space-y-1.5">
                {etapa.acoes.map((acao) => (
                  <li key={acao} className="flex items-start gap-2 text-[13.5px] leading-snug">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tse-olive)]" aria-hidden />
                    <span>{acao}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 rounded-lg border-l-[3px] border-l-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] px-3.5 py-2.5">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--tse-gold-text)]">
                  {ultima ? 'Fecha o ciclo' : 'Leva para a próxima etapa'}
                </div>
                <div className="mt-0.5 text-[13.5px] leading-snug">{etapa.entrega}</div>
              </div>
            </div>

            <div className="min-w-0">
              <div className="overflow-hidden rounded-xl border border-[#EAEAE5] bg-white shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b border-[#EAEAE5] bg-[var(--tse-bar)] px-3.5 py-2">
                  <div className="truncate text-[12.5px] font-bold">{etapa.exemplo.titulo}</div>
                  <div className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--tse-yellow)_30%,white)] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.06em] text-[var(--tse-gold-text)]">
                    Exemplo
                  </div>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[#F0F0EC] border-b border-[#F0F0EC]">
                  {etapa.exemplo.metricas.map((m) => (
                    <div key={m.rotulo} className="px-3 py-3">
                      <div className="text-[10px] font-bold uppercase tracking-[0.05em] text-[var(--tse-muted)]">
                        {m.rotulo}
                      </div>
                      <div className="mt-1 text-[20px] font-extrabold leading-none tabular-nums">{m.valor}</div>
                    </div>
                  ))}
                </div>
                <ul className="divide-y divide-[#F0F0EC]">
                  {etapa.exemplo.linhas.map((linha) => (
                    <li key={linha} className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
                      <span className="min-w-0 truncate">{linha}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-2 text-[11.5px] text-[var(--tse-muted)]">
                Exemplo ilustrativo com dados fictícios. Nenhuma informação real do sistema é exibida aqui.
              </p>
            </div>
          </section>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E6E6E3] bg-[var(--tse-bar)] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => irPara(ativa - 1)} disabled={ativa === 0} className={botaoNavegacao}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Anterior
            </button>
            <button type="button" onClick={() => irPara(ativa + 1)} disabled={ultima} className={botaoNavegacao}>
              Próxima
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>

          {liberada ? (
            <Link
              href={etapa.href}
              onClick={onFechar}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--tse-yellow)] px-4 text-[13px] font-bold text-[var(--tse-text)] transition hover:bg-[var(--tse-yellow-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tse-text)]"
            >
              Abrir {etapa.rotuloCurto}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--tse-muted)]">
              <Lock className="h-3.5 w-3.5" aria-hidden />
              Módulo não liberado para o seu perfil
            </div>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  )
}
