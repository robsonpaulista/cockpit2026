'use client'

import { AlertTriangle, Check, HelpCircle, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { EstadoSinal, SeveridadeAlerta, Sinal } from '@/lib/transferegov-especiais/types'
import { COR_ALERTA, COR_SINAL, ROTULO_ALERTA, ROTULO_SINAL_CURTO } from '@/components/emendas/acompanhamento/rotulos'

export type NoTrilha = {
  id: Sinal['id']
  rotulo: string
  estado: EstadoSinal
  /** Ex.: "2 candidatos" quando há candidatos a revisar. */
  badge?: string | null
}

function IconeEstado({ estado }: { estado: EstadoSinal }) {
  if (estado === 'confirmado') return <Check className="h-2.5 w-2.5" aria-hidden />
  if (estado === 'candidatos') return <HelpCircle className="h-2.5 w-2.5" aria-hidden />
  return <Minus className="h-2.5 w-2.5" aria-hidden />
}

const CIRCULO_BASE =
  'relative z-[1] inline-flex h-6 w-6 items-center justify-center rounded-full border bg-white'

/** Círculo da trilha (sem rótulo — cabeçalho da coluna já nomeia a etapa). */
export function CirculoEstadoTrilha({
  no,
  selecionado = false,
}: {
  no: Pick<NoTrilha, 'estado' | 'badge' | 'rotulo'>
  selecionado?: boolean
}) {
  const Cor = COR_SINAL[no.estado]
  const texto = no.badge ?? ROTULO_SINAL_CURTO[no.estado]
  return (
    <span
      className={cn(CIRCULO_BASE, selecionado && 'ring-2 ring-[var(--tse-yellow)] ring-offset-1')}
      style={{ borderColor: Cor, color: Cor }}
      title={`${no.rotulo}: ${texto}`}
      aria-label={`${no.rotulo}: ${texto}`}
    >
      <IconeEstado estado={no.estado} />
    </span>
  )
}

/** Círculo de alertas (mesmo padrão visual da trilha). */
export function CirculoAlerta({
  qtd,
  severidade,
}: {
  qtd: number
  severidade: SeveridadeAlerta | null
}) {
  if (!severidade || qtd <= 0) {
    return (
      <span
        className={cn(CIRCULO_BASE, 'border-[#C9C9C0] text-[#C9C9C0]')}
        title="Sem alertas"
        aria-label="Sem alertas"
      >
        <Minus className="h-2.5 w-2.5" aria-hidden />
      </span>
    )
  }
  const Cor = COR_ALERTA[severidade]
  const texto = `${String(qtd).padStart(2, '0')} · ${ROTULO_ALERTA[severidade]}`
  return (
    <span className={CIRCULO_BASE} style={{ borderColor: Cor, color: Cor }} title={texto} aria-label={texto}>
      <AlertTriangle className="h-2.5 w-2.5" aria-hidden />
    </span>
  )
}

/** Stepper horizontal da escada de evidências (lista e dossiê). */
export function TrilhaSinais({
  nos,
  ativa,
  onSelecionar,
  compacto = false,
  ocultarRotulo = false,
}: {
  nos: readonly NoTrilha[]
  ativa?: Sinal['id'] | null
  onSelecionar?: (id: Sinal['id']) => void
  compacto?: boolean
  /** Quando o contexto já exibe o nome da etapa (ex.: cabeçalho de coluna). */
  ocultarRotulo?: boolean
}) {
  return (
    <ol
      className={cn(
        'relative grid w-full',
        compacto ? 'gap-1' : 'gap-2',
      )}
      style={{ gridTemplateColumns: `repeat(${nos.length}, minmax(0, 1fr))` }}
    >
      {!ocultarRotulo ? (
        <div
          className="pointer-events-none absolute left-[10%] right-[10%] top-3 border-t border-dashed border-[#D9D9D9]"
          aria-hidden
        />
      ) : null}
      {nos.map((no) => {
        const selecionado = ativa === no.id
        const clicavel = Boolean(onSelecionar)
        const Cor = COR_SINAL[no.estado]

        const conteudo = ocultarRotulo ? (
          <CirculoEstadoTrilha no={no} selecionado={selecionado} />
        ) : (
          <>
            <CirculoEstadoTrilha no={no} selecionado={selecionado} />
            <span className={cn('mt-1.5 text-center font-bold leading-tight', compacto ? 'text-[10px]' : 'text-[11px]')}>
              {no.rotulo}
            </span>
            <span
              className={cn(
                'mt-0.5 rounded-full px-1.5 py-0.5 text-center font-semibold leading-tight',
                compacto ? 'text-[9px]' : 'text-[10px]',
                no.estado === 'confirmado'
                  ? 'bg-[color-mix(in_srgb,var(--tse-olive)_12%,white)]'
                  : no.estado === 'candidatos'
                    ? 'bg-[#EAF2F8]'
                    : no.estado === 'nao_encontrado'
                      ? 'bg-[#FFF8D6]'
                      : 'bg-[var(--tse-bar)]',
              )}
              style={{ color: Cor }}
            >
              {no.badge ?? ROTULO_SINAL_CURTO[no.estado]}
            </span>
          </>
        )

        return (
          <li key={no.id} className="relative flex justify-center">
            {clicavel ? (
              <button
                type="button"
                onClick={() => onSelecionar?.(no.id)}
                aria-current={selecionado ? 'step' : undefined}
                className="flex w-full flex-col items-center rounded-lg px-1 py-1 transition hover:bg-[#FAFAF8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tse-text)]"
              >
                {conteudo}
              </button>
            ) : (
              <div className="flex w-full flex-col items-center px-1 py-1">{conteudo}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** Monta os nós da trilha a partir dos sinais da ficha (e badges de candidatos). */
export function nosDaTrilha(
  sinais: readonly Sinal[],
  contagemCandidatos?: Partial<Record<Sinal['id'], number>>,
): NoTrilha[] {
  return sinais
    .filter((s) => s.id !== 'campo')
    .map((s) => {
      const n = contagemCandidatos?.[s.id] ?? 0
      const badge =
        s.estado === 'candidatos' && n > 0
          ? `${n} candidato${n === 1 ? '' : 's'}`
          : s.estado === 'sem_dados'
            ? 'Fonte falhou'
            : null
      return {
        id: s.id,
        rotulo: s.id === 'pagamento' ? 'Pagamento' : s.id === 'plano_trabalho' ? 'Plano' : s.id === 'relatorio_gestao' ? 'Relatório' : s.id === 'contrato' ? 'Contrato' : 'Obra',
        estado: s.estado,
        badge,
      }
    })
}
