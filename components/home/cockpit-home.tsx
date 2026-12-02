'use client'

import { AuthShell } from '@/components/home/auth/auth-shell'
import { LoginForm } from '@/components/home/auth/login-form'
import { WelcomePanel } from '@/components/home/auth/welcome-panel'

export type CockpitHomeProps = {
  /**
   * Mantido por compatibilidade com `/login`.
   * O formulário já aparece na abertura — não há mais etapa intermediária.
   */
  loginInicial?: boolean
  /** Tela de descanso do dashboard: o botão só chama esta função, sem login. */
  onEntrar?: () => void
}

/** Home pública do Cockpit X — identidade Sculpted Command com login na mesma tela. */
export function CockpitHome({ onEntrar }: CockpitHomeProps) {
  const descanso = onEntrar != null

  return (
    <AuthShell as={descanso ? 'div' : 'main'}>
      {descanso ? (
        <WelcomePanel onAcessar={onEntrar} mostrarPesquisadores={false} />
      ) : (
        <LoginForm />
      )}
    </AuthShell>
  )
}
