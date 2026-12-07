'use client'

import { LogOut, Loader2 } from 'lucide-react'
import { TSE_TOKENS } from '@/components/tse/tse-tokens'
import { DemoFluxoBotao } from '@/components/dashboard/demo-fluxo/demo-fluxo-botao'

function primeiroNome(name: string | undefined, email: string | undefined): string {
  if (name?.trim()) {
    const primeiro = name.trim().split(/\s+/)[0]
    return primeiro || name.trim()
  }
  if (email) return email.split('@')[0] ?? email
  return 'usuário'
}

export type DashboardBoasVindasProps = {
  nome?: string
  email?: string
  role?: string
  loading?: boolean
  semModulos?: boolean
  saindo?: boolean
  onSair?: () => void
}

/**
 * Tela inicial pós-login: saudação e orientação para navegar pelo menu lateral.
 * `data-tse-escopo` evita o reset tipográfico do war-room (p/span → 13px).
 */
export function DashboardBoasVindas({
  nome,
  email,
  loading = false,
  semModulos = false,
  saindo = false,
  onSair,
}: DashboardBoasVindasProps) {
  const saudacao = primeiroNome(nome, email)

  if (loading) {
    return (
      <div
        data-tse-escopo=""
        className="flex h-full min-h-0 flex-1 items-center justify-center bg-transparent text-[var(--tse-text)]"
        style={TSE_TOKENS}
      >
        <p className="inline-flex items-center gap-2.5 text-sm font-semibold text-[var(--tse-muted)]" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Preparando sua sessão…
        </p>
      </div>
    )
  }

  return (
    <div
      data-tse-escopo=""
      data-boas-vindas=""
      style={TSE_TOKENS}
      className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col bg-transparent p-4 text-[var(--tse-text)] sm:p-5 lg:p-6"
    >
      <section
        className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden px-6 py-8 text-center sm:px-10"
        aria-labelledby="boas-vindas-titulo"
      >
        <div className="relative mx-auto flex w-full max-w-[min(96vw,72rem)] flex-col items-center justify-center">
          <p
            className="boas-vindas-hero-mark m-0 flex items-baseline justify-center gap-[0.12em] font-extrabold leading-none tracking-[-0.02em]"
            aria-label="Cockpit X"
          >
            <span className="boas-vindas-hero-mark__cockpit">COCKPIT</span>
            <span className="boas-vindas-hero-mark__x">X</span>
          </p>
          <h1
            id="boas-vindas-titulo"
            className="mt-8 text-[20px] font-bold leading-tight tracking-tight text-[var(--tse-text)] sm:text-[22px]"
          >
            Bem-vindo(a), {saudacao}.
          </h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-[var(--tse-muted)] sm:text-[17px]">
            Sua sessão está ativa. Selecione no menu lateral o módulo que deseja consultar: painéis,
            indicadores e ferramentas liberados para o seu perfil.
          </p>

          {semModulos ? null : (
            <div className="mt-7">
              <DemoFluxoBotao />
            </div>
          )}

          {semModulos ? (
            <div className="mt-6 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-left text-[13px] text-red-800">
              <p className="font-bold">Nenhum módulo liberado</p>
              <p className="mt-1 leading-relaxed">
                Sua conta ainda não possui páginas habilitadas. Solicite à coordenação o ajuste das
                permissões para continuar.
              </p>
              {onSair ? (
                <button
                  type="button"
                  onClick={onSair}
                  disabled={saindo}
                  className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--tse-text)] px-4 text-[13px] font-semibold text-white transition hover:bg-black disabled:opacity-70"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                  {saindo ? 'Saindo…' : 'Encerrar sessão'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  )
}
