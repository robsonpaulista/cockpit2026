'use client'

import { useCallback, useRef, useState } from 'react'
import { Workflow } from 'lucide-react'
import { usePermissions } from '@/hooks/use-permissions'
import { DemoFluxoModal } from './demo-fluxo-modal'

/** Botão das boas-vindas que abre a demonstração do fluxo do sistema. */
export function DemoFluxoBotao() {
  const { canAccess } = usePermissions()
  const [aberto, setAberto] = useState<boolean>(false)
  const gatilhoRef = useRef<HTMLButtonElement>(null)

  const fechar = useCallback((): void => {
    setAberto(false)
    gatilhoRef.current?.focus()
  }, [])

  return (
    <>
      <button
        ref={gatilhoRef}
        type="button"
        onClick={() => setAberto(true)}
        aria-label="Conheça como o sistema funciona"
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--tse-yellow)] px-5 text-[14px] font-bold text-[var(--tse-text)] shadow-sm transition hover:bg-[var(--tse-yellow-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tse-text)]"
      >
        <Workflow className="h-4 w-4" aria-hidden />
        Conheça
      </button>
      {aberto ? <DemoFluxoModal canAccess={canAccess} onFechar={fechar} /> : null}
    </>
  )
}
