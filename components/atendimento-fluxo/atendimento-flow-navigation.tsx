'use client'

import { Check, ChevronLeft, ChevronRight, Monitor } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ATENDIMENTO_FLUXO_ETAPAS } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { SPLASH_PREVIEW_EVENT } from '@/lib/splash-screen-config'

function abrirTelaDescanso() {
  window.dispatchEvent(new Event(SPLASH_PREVIEW_EVENT))
}

export function AtendimentoFlowNavigation({
  etapa,
  podeAvancar,
  ultima,
  onAnterior,
  onProxima,
  onIrPara,
}: {
  etapa: number
  podeAvancar: boolean
  ultima: boolean
  onAnterior: () => void
  onProxima: () => void
  onIrPara: (indice: number) => void
}) {
  return (
    <nav className="signature-flow-nav" aria-label="Etapas do atendimento">
      <div className="flex h-[68px] items-center gap-2 overflow-x-auto rounded-full bg-[var(--sig-surface)] px-2 sm:gap-3 sm:px-3">
        <div className="flex min-w-0 flex-1 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={onAnterior}
            disabled={etapa === 0}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--sig-text)] transition-colors duration-150 hover:bg-white disabled:opacity-30"
            aria-label="Etapa anterior"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </button>

          <button
            type="button"
            onClick={abrirTelaDescanso}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-[var(--sig-text-secondary)] transition-colors duration-150 hover:bg-white hover:text-[var(--sig-text)] sm:px-3"
            aria-label="Tela de descanso"
            title="Tela de descanso"
          >
            <Monitor className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            <span className="hidden whitespace-nowrap text-[13px] font-medium sm:inline">Descanso</span>
          </button>

          <span className="mx-0.5 hidden h-px w-3 shrink-0 bg-[var(--sig-border)] sm:mx-1 sm:block sm:w-4" aria-hidden />

          <ol className="flex min-w-0 items-center gap-0.5 overflow-x-auto sm:gap-1">
            {ATENDIMENTO_FLUXO_ETAPAS.map((item, indice) => {
              const ativa = indice === etapa
              const feita = indice < etapa
              const disponivel = indice <= etapa
              return (
                <li key={item.id} className="flex shrink-0 items-center">
                  {indice > 0 ? (
                    <span
                      className="mx-1 hidden h-px w-3 shrink-0 bg-[var(--sig-border)] sm:mx-1.5 sm:block sm:w-4"
                      aria-hidden
                    />
                  ) : null}
                  <button
                    type="button"
                    disabled={!disponivel}
                    aria-current={ativa ? 'step' : undefined}
                    onClick={() => disponivel && onIrPara(indice)}
                    className={cn(
                      'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-2.5 text-left transition-colors duration-150 sm:px-3',
                      ativa && 'bg-[var(--sig-brand)] text-[var(--sig-text)]',
                      !ativa && disponivel && 'text-[var(--sig-text)] hover:bg-white',
                      !disponivel && 'cursor-default text-[var(--sig-text-muted)]',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium tabular-nums',
                        ativa ? 'bg-white/70' : feita ? 'bg-[var(--sig-brand-soft)]' : 'bg-white',
                      )}
                    >
                      {feita && !ativa ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                      ) : (
                        String(indice + 1).padStart(2, '0')
                      )}
                    </span>
                    <span className="hidden whitespace-nowrap text-[13px] font-medium md:inline">{item.rotulo}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        <button
          type="button"
          onClick={onProxima}
          disabled={!podeAvancar}
          className={cn(
            'signature-flow-next inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-[var(--sig-text)] transition-all duration-200 sm:px-3.5',
            podeAvancar
              ? 'signature-flow-next--ready bg-[var(--sig-brand)] shadow-[0_0_0_0_rgba(255,196,0,0.45)] hover:bg-[var(--sig-brand-hover)]'
              : 'opacity-30',
          )}
          aria-label={ultima ? 'Finalizar atendimento' : 'Próxima etapa'}
        >
          {ultima ? (
            <span className="hidden whitespace-nowrap text-[13px] font-semibold sm:inline">Finalizar atendimento</span>
          ) : null}
          {!ultima ? <span className="hidden whitespace-nowrap text-[13px] font-semibold sm:inline">Próxima</span> : null}
          <ChevronRight
            className={cn('h-4 w-4', podeAvancar && 'signature-flow-next__icon')}
            strokeWidth={2}
            aria-hidden
          />
        </button>
      </div>
    </nav>
  )
}
