'use client'

import { CheckCircle2 } from 'lucide-react'
import type { Alerta } from '@/lib/transferegov-especiais/types'
import { cn } from '@/lib/utils'
import { tseCardClass } from '@/components/tse/tse-ui'
import { COR_ALERTA, ROTULO_ALERTA } from '@/components/emendas/acompanhamento/rotulos'

export function AlertasCard({
  alertas,
  sincronizado,
}: {
  alertas: Alerta[]
  /** true quando há ficha do Transferegov; false = ainda sem sync. */
  sincronizado: boolean
}) {
  if (!sincronizado) {
    return (
      <section className={cn(tseCardClass)}>
        <h3 className="text-[15px] font-bold">Alertas</h3>
        <p className="mt-2 text-[12.5px] text-[var(--tse-muted)]">Disponível após a sincronização com o Transferegov.</p>
      </section>
    )
  }

  if (alertas.length === 0) {
    return (
      <section className={cn(tseCardClass, 'border-[color-mix(in_srgb,var(--tse-olive)_25%,white)] bg-[color-mix(in_srgb,var(--tse-olive)_6%,white)]')}>
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--tse-olive)]" aria-hidden />
          <div>
            <h3 className="text-[14px] font-bold">Nenhum alerta registrado</h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--tse-muted)]">Conforme os dados disponíveis no Transferegov.</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className={cn(tseCardClass)}>
      <h3 className="text-[15px] font-bold">Alertas registrados</h3>
      <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">
        Prazo declarado, prazo legal e relatórios. Ausência na fonte não prova descumprimento.
      </p>
      <ul className="mt-3 space-y-3">
        {alertas.map((a) => (
          <li key={a.id} className="flex gap-2.5">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: COR_ALERTA[a.severidade] }} aria-hidden />
            <div>
              <p className="text-[13px] font-bold">
                {a.titulo} <span className="font-normal text-[var(--tse-muted)]">· {ROTULO_ALERTA[a.severidade]}</span>
              </p>
              <p className="text-[12.5px]">{a.texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
