'use client'

import { ArrowRight, UsersRound } from 'lucide-react'

type WelcomePanelProps = {
  onAcessar: () => void
  mostrarPesquisadores?: boolean
}

export function WelcomePanel({
  onAcessar,
  mostrarPesquisadores = true,
}: WelcomePanelProps) {
  return (
    <div className="auth-panel auth-welcome">
      <h2 className="auth-welcome__title">Bem-vindo ao Cockpit.</h2>
      <button type="button" className="auth-btn" onClick={onAcessar}>
        <span className="auth-btn__label">Acessar Cockpit</span>
        <ArrowRight className="auth-btn__arrow h-4 w-4" strokeWidth={2.4} aria-hidden />
      </button>
      {mostrarPesquisadores ? (
        <a href="/pesquisador/login" className="auth-link-secondary">
          <UsersRound className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Acesso pesquisadores de campo
        </a>
      ) : null}
    </div>
  )
}
