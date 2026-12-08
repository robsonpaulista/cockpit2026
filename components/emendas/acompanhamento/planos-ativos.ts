import type { DestinacaoRow } from '@/lib/transferegov-especiais/persistencia'

/** Planos que entram na escada: ligados automaticamente ou confirmados, nunca rejeitados ou ambíguos pendentes. */
export function planosAtivos(destinacoes: DestinacaoRow[]): DestinacaoRow[] {
  return destinacoes.filter(
    (d) => d.decisao === 'confirmada' || (d.decisao === 'pendente' && d.estado_ligacao !== 'ambigua'),
  )
}
