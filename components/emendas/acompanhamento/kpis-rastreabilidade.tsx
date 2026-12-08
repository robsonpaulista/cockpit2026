'use client'

import { AlertTriangle, Layers, Link2, Search, ShieldAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { tseCardClass } from '@/components/tse/tse-ui'

export type KpisRastreabilidade = {
  monitoradas: number
  /** TE (modalidade contemplada pelo módulo). */
  contempladas: number
  foraEscopo: number
  provaveis: number
  criticas: number
}

export type KpiFiltroChave = keyof KpisRastreabilidade

const ITENS: readonly {
  chave: KpiFiltroChave
  rotulo: string
  icone: LucideIcon
  tom: 'neutro' | 'ok' | 'aviso' | 'critico'
  filtravel?: boolean
}[] = [
  { chave: 'monitoradas', rotulo: 'Emendas monitoradas', icone: Layers, tom: 'neutro' },
  { chave: 'contempladas', rotulo: 'Modalidade contemplada', icone: Link2, tom: 'ok' },
  { chave: 'foraEscopo', rotulo: 'Outros coletores', icone: Search, tom: 'neutro' },
  { chave: 'provaveis', rotulo: 'Ligações a revisar', icone: AlertTriangle, tom: 'aviso', filtravel: true },
  { chave: 'criticas', rotulo: 'Críticas', icone: ShieldAlert, tom: 'critico', filtravel: true },
]

const TOM: Record<(typeof ITENS)[number]['tom'], string> = {
  neutro: 'text-[var(--tse-text)]',
  ok: 'text-[var(--tse-olive)]',
  aviso: 'text-[var(--tse-gold-text)]',
  critico: 'text-[#B3261E]',
}

function fmt(n: number): string {
  return String(n).padStart(2, '0')
}

export function KpisRastreabilidade({
  kpis,
  filtroAtivo = null,
  onFiltro,
}: {
  kpis: KpisRastreabilidade
  filtroAtivo?: KpiFiltroChave | null
  onFiltro?: (chave: KpiFiltroChave | null) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {ITENS.map(({ chave, rotulo, icone: Icone, tom, filtravel }) => {
        const ativo = filtroAtivo === chave
        const classeCard = cn(
          tseCardClass,
          'flex w-full items-center gap-3 py-3 text-left transition',
          filtravel && 'cursor-pointer hover:border-[var(--tse-yellow)] hover:bg-[var(--tse-yellow-soft)]',
          ativo && 'border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] shadow-[inset_3px_0_0_var(--tse-yellow)]',
        )

        const corpo = (
          <>
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tse-bar)]',
                TOM[tom],
              )}
            >
              <Icone className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className={cn('text-[22px] font-extrabold leading-none tabular-nums', TOM[tom])}>{fmt(kpis[chave])}</div>
              <div className="mt-1 truncate text-[11.5px] font-semibold text-[var(--tse-muted)]">{rotulo}</div>
            </div>
          </>
        )

        if (filtravel && onFiltro) {
          return (
            <button
              key={chave}
              type="button"
              className={classeCard}
              aria-pressed={ativo}
              title={ativo ? 'Clique para limpar o filtro' : `Filtrar: ${rotulo}`}
              onClick={() => onFiltro(ativo ? null : chave)}
            >
              {corpo}
            </button>
          )
        }

        return (
          <div key={chave} className={classeCard}>
            {corpo}
          </div>
        )
      })}
    </div>
  )
}
