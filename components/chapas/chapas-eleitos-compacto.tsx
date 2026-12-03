'use client'

import { TseCard } from '@/components/tse/tse-ui'
import { corTextoSobrePartido, estiloCabecalhoPartido } from '@/lib/partido-cores'
import { cn } from '@/lib/utils'

export type ChapasEleitoItem = {
  partido: string
  nome: string
  votos: number
  posicao: number
  tipoEleicao: 'direta' | 'sobra'
}

type Grupo = {
  partido: string
  candidatos: ChapasEleitoItem[]
}

type Props = {
  grupos: Grupo[]
  className?: string
}

export function ChapasEleitosCompacto({ grupos, className }: Props) {
  const total = grupos.reduce((acc, g) => acc + g.candidatos.length, 0)

  return (
    <TseCard
      className={cn('p-3', className)}
      titulo={
        <span className="inline-flex items-center gap-2">
          <span className="h-4 w-0.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
          Candidatos eleitos (simulação)
        </span>
      }
      subtitulo={`${total} eleito${total !== 1 ? 's' : ''} no cenário atual · não é resultado oficial`}
      acao={
        <span className="rounded-md bg-[var(--tse-yellow-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--tse-text)]">
          {total} eleitos
        </span>
      }
    >
      {grupos.length === 0 ? (
        <p className="mt-2 text-[13px] text-[var(--tse-muted)]">Nenhum candidato eleito neste cenário.</p>
      ) : (
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {grupos.map(({ partido, candidatos }) => {
            const estilo = estiloCabecalhoPartido(partido)
            return (
              <div
                key={partido}
                className="min-w-0 rounded-lg border border-[#EAEAE5] bg-white p-2"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span
                    className="inline-flex rounded px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: estilo.accent,
                      color: corTextoSobrePartido(estilo.accent),
                    }}
                  >
                    {partido}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--tse-muted)]">
                    {candidatos.length}
                  </span>
                </div>
                <ul className="divide-y divide-[#F2F2EE]">
                  {candidatos.map((c) => (
                    <li
                      key={`${c.partido}-${c.nome}-${c.posicao}`}
                      className="flex items-center justify-between gap-2 py-1 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-medium" title={c.nome}>
                          {c.nome}
                        </p>
                        <p
                          className={cn(
                            'text-[10px] font-semibold',
                            c.tipoEleicao === 'direta'
                              ? 'text-[var(--tse-green)]'
                              : 'text-[var(--tse-gold-text)]',
                          )}
                        >
                          {c.tipoEleicao === 'direta' ? 'Direta' : 'Sobra'}
                        </p>
                      </div>
                      <span className="shrink-0 text-[12px] font-semibold tabular-nums">
                        {c.votos.toLocaleString('pt-BR')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </TseCard>
  )
}
