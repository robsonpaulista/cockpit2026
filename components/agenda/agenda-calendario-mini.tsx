'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { chaveDia } from '@/lib/agenda/agenda-filtros'
import { cn } from '@/lib/utils'

const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const

function inicioMes(ano: number, mes: number): Date {
  return new Date(ano, mes, 1)
}

function mesmoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

export function AgendaCalendarioMini({
  diasComEventos,
  diaSelecionado,
  agora,
  onSelecionarDia,
}: {
  diasComEventos: ReadonlySet<string>
  diaSelecionado: string | null
  agora: number
  onSelecionarDia: (chave: string | null) => void
}) {
  const hoje = useMemo(() => new Date(agora), [agora])
  const [cursor, setCursor] = useState<Date>(() => inicioMes(hoje.getFullYear(), hoje.getMonth()))

  const ano = cursor.getFullYear()
  const mes = cursor.getMonth()
  const titulo = cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  const celulas = useMemo(() => {
    const primeiro = inicioMes(ano, mes)
    const inicioGrade = new Date(primeiro)
    inicioGrade.setDate(primeiro.getDate() - primeiro.getDay())
    const dias: Date[] = []
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(inicioGrade)
      d.setDate(inicioGrade.getDate() + i)
      dias.push(d)
    }
    return dias
  }, [ano, mes])

  return (
    <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-3 shadow-sm">
      <h3 className="text-[13px] font-bold text-[#202328]">Calendário</h3>
      <div className="mb-2 mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Mês anterior"
          onClick={() => setCursor(inicioMes(ano, mes - 1))}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#717780] transition-colors hover:bg-[#F4F5F7] hover:text-[#202328]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <p className="min-w-0 flex-1 text-center text-[12px] font-semibold capitalize text-[#202328]">
          {titulo}
        </p>
        <button
          type="button"
          aria-label="Próximo mês"
          onClick={() => setCursor(inicioMes(ano, mes + 1))}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#717780] transition-colors hover:bg-[#F4F5F7] hover:text-[#202328]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {DIAS_SEMANA.map((d, i) => (
          <span key={`${d}-${i}`} className="py-1 text-[10px] font-semibold text-[#717780]">
            {d}
          </span>
        ))}
        {celulas.map((dia) => {
          const chave = chaveDia(dia.getTime())
          const foraDoMes = dia.getMonth() !== mes
          const selecionado = diaSelecionado === chave
          const ehHoje = mesmoDia(dia, hoje)
          const temEvento = diasComEventos.has(chave)

          return (
            <button
              key={chave}
              type="button"
              onClick={() => onSelecionarDia(selecionado ? null : chave)}
              className={cn(
                'relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[12px] tabular-nums transition-colors',
                foraDoMes && 'text-[#C4C7CC]',
                !foraDoMes && !selecionado && 'text-[#202328] hover:bg-[#F4F5F7]',
                selecionado && 'bg-[#F5C400] font-bold text-[#202328]',
                !selecionado && ehHoje && 'font-bold text-[#9A7A00] ring-1 ring-[#F5C400]',
              )}
              aria-pressed={selecionado}
              aria-label={dia.toLocaleDateString('pt-BR')}
            >
              {dia.getDate()}
              {temEvento && !selecionado ? (
                <span
                  className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#F5C400]"
                  aria-hidden
                />
              ) : null}
            </button>
          )
        })}
      </div>
    </section>
  )
}
