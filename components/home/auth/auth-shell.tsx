'use client'

import type { CSSProperties, ReactNode } from 'react'
import { AuthBackground } from '@/components/home/auth/auth-background'
import { AuthBrand } from '@/components/home/auth/auth-brand'
import { AuthFooter } from '@/components/home/auth/auth-footer'
import { AUTH_TOKENS } from '@/components/home/auth/auth-tokens'
import './auth-shell.css'

type AuthShellProps = {
  children: ReactNode
  as?: 'main' | 'div'
}

export function AuthShell({ children, as = 'main' }: AuthShellProps) {
  const Raiz = as
  return (
    <Raiz className="auth-shell" style={AUTH_TOKENS as CSSProperties}>
      <AuthBackground />
      <div className="auth-shell__brand-col">
        <AuthBrand />
      </div>
      <div className="auth-shell__panel-col">
        <div className="auth-shell__panel-main">{children}</div>
        <AuthFooter />
      </div>
    </Raiz>
  )
}
