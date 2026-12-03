'use client'

import { Crosshair, Shield } from 'lucide-react'
import type { SegundaVagaPartidoResult } from '@/lib/chapas-segunda-vaga-republicanos'
import { cn } from '@/lib/utils'

function formatVotos(n: number): string {
  return Math.abs(Math.round(n)).toLocaleString('pt-BR')
}

type Props = {
  resultado: SegundaVagaPartidoResult | null
  /** Tooltip técnico completo (fórmulas / impacto). */
  detalheTecnico?: string
  className?: string
}

/**
 * Indicadores compactos derivados do motor de sobras (D'Hondt).
 * - Margem: só quando o partido ganhou ≥1 sobra (`tipo === 'margem'`).
 * - Próxima: votos para disputar a próxima sobra (`proximaVagaExtra` ou `tipo === 'faltam'`).
 */
export function ChapasMargensCompactas({ resultado, detalheTecnico, className }: Props) {
  if (!resultado) {
    return (
      <p className={cn('text-center text-[11px] text-[var(--tse-muted)]', className)}>
        Sem indicador de sobra neste cenário.
      </p>
    )
  }

  const margem =
    resultado.tipo === 'margem' && resultado.distancia > 0
      ? {
          titulo: `Margem da ${resultado.vagasAtuais}ª vaga`,
          valor: formatVotos(resultado.distancia),
          sub: 'Margem na última sobra ganha',
        }
      : resultado.tipo === 'margem'
        ? {
            titulo: `Margem da ${resultado.vagasAtuais}ª vaga`,
            valor: 'Crítica',
            sub: 'Última sobra sob pressão',
          }
        : null

  const proximaFonte =
    resultado.tipo === 'margem' ? resultado.proximaVagaExtra : resultado.distancia > 0 ? resultado : null

  const proxima =
    proximaFonte && ('distancia' in proximaFonte) && proximaFonte.distancia > 0
      ? {
          titulo:
            'rodadaSobra' in proximaFonte && proximaFonte.rodadaSobra > 0
              ? `Para a ${proximaFonte.rodadaSobra}ª sobra`
              : resultado.rodada > 0
                ? `Para a ${resultado.rodada}ª sobra`
                : 'Para a próxima sobra',
          valor: formatVotos(proximaFonte.distancia),
          sub: 'Votos para disputar a rodada',
        }
      : null

  if (!margem && !proxima) {
    return (
      <p
        className={cn('text-center text-[11px] text-[var(--tse-muted)]', className)}
        title={detalheTecnico}
      >
        {resultado.vagasAtuais === 0
          ? 'Sem vaga por sobra neste cenário'
          : 'Sem margem/próxima sobra calculável'}
      </p>
    )
  }

  return (
    <div className={cn('grid grid-cols-2 gap-1.5', className)} title={detalheTecnico}>
      {margem ? (
        <div className="rounded-lg border border-[var(--tse-green)]/25 bg-[var(--tse-green)]/10 px-2 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--tse-muted)]">
            <Shield className="h-3 w-3 text-[var(--tse-green)]" aria-hidden />
            <span className="truncate">{margem.titulo}</span>
          </div>
          <p className="mt-0.5 text-[13px] font-black tabular-nums leading-tight text-[var(--tse-green)]">
            {margem.valor}
            {margem.valor !== 'Crítica' ? (
              <span className="ml-0.5 text-[10px] font-semibold">votos</span>
            ) : null}
          </p>
          <p className="mt-0.5 text-[9px] leading-tight text-[var(--tse-muted)]">{margem.sub}</p>
        </div>
      ) : (
        <div className="rounded-lg border border-[#EEEEEE] bg-[#FAFAF8] px-2 py-1.5">
          <p className="text-[10px] text-[var(--tse-muted)]">Sem margem de sobra</p>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--tse-text)]">
            {resultado.vagasAtuais} vaga{resultado.vagasAtuais !== 1 ? 's' : ''} (sem sobra ganha)
          </p>
        </div>
      )}

      {proxima ? (
        <div className="rounded-lg border border-[var(--tse-yellow)]/40 bg-[var(--tse-yellow-soft)] px-2 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--tse-muted)]">
            <Crosshair className="h-3 w-3 text-[var(--tse-gold-text)]" aria-hidden />
            <span className="truncate">{proxima.titulo}</span>
          </div>
          <p className="mt-0.5 text-[13px] font-black tabular-nums leading-tight text-[var(--tse-text)]">
            {proxima.valor}
            <span className="ml-0.5 text-[10px] font-semibold">votos</span>
          </p>
          <p className="mt-0.5 text-[9px] leading-tight text-[var(--tse-muted)]">{proxima.sub}</p>
        </div>
      ) : (
        <div className="rounded-lg border border-[#EEEEEE] bg-[#FAFAF8] px-2 py-1.5">
          <p className="text-[10px] text-[var(--tse-muted)]">Próxima sobra</p>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--tse-text)]">Não aplicável</p>
        </div>
      )}
    </div>
  )
}
