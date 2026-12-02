'use client'

import { useId, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Users,
} from 'lucide-react'
import { useLoginCockpit } from '@/hooks/use-login-cockpit'

type LoginFormProps = {
  mostrarPesquisadores?: boolean
  autoFocus?: boolean
}

export function LoginForm({
  mostrarPesquisadores = true,
  autoFocus = true,
}: LoginFormProps) {
  const login = useLoginCockpit()
  const formId = useId()
  const [mostrarSenha, setMostrarSenha] = useState<boolean>(false)

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (login.carregando) return
    void login.entrar()
  }

  return (
    <form
      className="auth-panel auth-login"
      onSubmit={enviar}
      aria-labelledby={`${formId}-titulo`}
      noValidate
    >
      <div className="auth-login__icon" aria-hidden>
        <Lock className="h-5 w-5" strokeWidth={2} />
      </div>
      <h2 id={`${formId}-titulo`} className="auth-login__title">
        Acesso ao Cockpit
      </h2>

      <div className="auth-field">
        <label htmlFor={`${formId}-email`} className="auth-field__label">
          E-mail
        </label>
        <div className="auth-field__control">
          <Mail className="auth-field__icon h-4 w-4" strokeWidth={1.75} aria-hidden />
          <input
            id={`${formId}-email`}
            className="auth-field__input"
            type="email"
            name="email"
            autoComplete="username"
            autoFocus={autoFocus}
            required
            value={login.email}
            onChange={(e) => login.setEmail(e.target.value)}
            placeholder="Seu e-mail"
            data-1p-ignore
            data-lpignore="true"
          />
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor={`${formId}-senha`} className="auth-field__label">
          Senha
        </label>
        <div className="auth-field__control">
          <Lock className="auth-field__icon h-4 w-4" strokeWidth={1.75} aria-hidden />
          <input
            id={`${formId}-senha`}
            className="auth-field__input"
            type={mostrarSenha ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            required
            value={login.senha}
            onChange={(e) => login.setSenha(e.target.value)}
            placeholder="••••••••"
            data-1p-ignore
            data-lpignore="true"
          />
          <button
            type="button"
            className="auth-field__toggle"
            onClick={() => setMostrarSenha((v) => !v)}
            aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
          >
            {mostrarSenha ? (
              <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            )}
          </button>
        </div>
      </div>

      <label className="auth-check">
        <input
          type="checkbox"
          checked={login.lembrar}
          onChange={(e) => login.setLembrar(e.target.checked)}
        />
        <span>Lembrar neste dispositivo</span>
      </label>

      {login.erro ? (
        <p className="auth-error" role="alert">
          {login.erro}
        </p>
      ) : null}

      <button type="submit" className="auth-btn" disabled={login.carregando}>
        {login.carregando ? (
          <>
            <span className="auth-btn__label">Entrando…</span>
            <Loader2 className="auth-btn__arrow h-4 w-4 animate-spin" aria-hidden />
          </>
        ) : (
          <>
            <span className="auth-btn__label">Entrar no Cockpit</span>
            <ArrowRight className="auth-btn__arrow h-4 w-4" strokeWidth={2.4} aria-hidden />
          </>
        )}
      </button>

      {mostrarPesquisadores ? (
        <div className="auth-login__divider">
          <a href="/pesquisador/login" className="auth-link-secondary auth-link-secondary--center">
            <Users className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
            Acesso pesquisadores de campo
          </a>
        </div>
      ) : null}
    </form>
  )
}
