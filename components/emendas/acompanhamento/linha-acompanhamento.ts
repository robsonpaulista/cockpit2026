import type { Emenda } from '@/lib/services/emendas-client'
import {
  roteamentoFontes,
  situacaoAcompanhamento,
  type EscopoModalidade,
  type EstadoPortalUi,
  type RoteamentoFontes,
  type SituacaoAcompanhamento,
} from '@/lib/transferegov-especiais/classificacao-modalidade'
import type { DestinacaoRow } from '@/lib/transferegov-especiais/persistencia'
import type { Alerta, FichaEmenda, Ligacao } from '@/lib/transferegov-especiais/types'
import type { ResultadoPortalEmenda } from '@/lib/services/portal-transparencia-emendas'
import type { EstadoLinha } from '@/components/emendas/acompanhamento/rotulos'
import { planosAtivos } from '@/components/emendas/acompanhamento/planos-ativos'

export type LinhaAcompanhamento = {
  emenda: Emenda
  destinacoes: DestinacaoRow[]
  ligacao: Ligacao | null
  /** Resultado bruto da ligação TE (antes do filtro de escopo). */
  estado: EstadoLinha
  escopo: EscopoModalidade
  roteamento: RoteamentoFontes
  estadoPortal: EstadoPortalUi
  portal: ResultadoPortalEmenda | null
  /** Badge/filtro da Central. */
  situacao: SituacaoAcompanhamento
  alertas: Alerta[]
  temFicha: boolean
  planoAtivo: DestinacaoRow | null
  ficha: FichaEmenda | null
  prazoLegal: string | null
}

export function prazoLegalTexto(ficha: FichaEmenda | null): string | null {
  if (!ficha) return null
  const legal = ficha.prazos.legal
  if (legal.estado !== 'calculado') return null
  const m = legal.fim.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  return `${m[3]}/${m[2]}/${m[1]}`
}

export function estadoPortalDeResultado(resultado: ResultadoPortalEmenda | null | undefined): EstadoPortalUi {
  if (!resultado) return 'nao_sincronizada'
  if (resultado.estado === 'encontrada') return 'encontrada'
  if (resultado.estado === 'nao_encontrada') return 'nao_encontrada'
  if (resultado.estado === 'chave_ausente' || resultado.estado === 'erro') return 'indisponivel'
  return 'nao_sincronizada'
}

export function montarLinhaBase(
  emenda: Emenda,
  destinacoes: DestinacaoRow[],
  ligacao: Ligacao | null,
  estado: EstadoLinha,
  fichas: Record<string, { ficha: FichaEmenda } | undefined>,
  portal: ResultadoPortalEmenda | null = null,
): LinhaAcompanhamento {
  const ativos = planosAtivos(destinacoes)
  const planoAtivo = ativos[0] ?? null
  const ficha = planoAtivo ? fichas[String(planoAtivo.id_plano_acao)]?.ficha ?? null : null
  const alertas = ativos.flatMap((d) => fichas[String(d.id_plano_acao)]?.ficha.alertas ?? [])
  const temFicha = ativos.some((d) => fichas[String(d.id_plano_acao)])
  const roteamento = roteamentoFontes({
    bloco: emenda.bloco,
    emenda: emenda.emenda,
    objeto: emenda.objeto,
    funcional: emenda.funcional,
    gnd: emenda.gnd,
  })
  const estadoPortal = estadoPortalDeResultado(portal)
  return {
    emenda,
    destinacoes,
    ligacao,
    estado,
    escopo: roteamento.escopo,
    roteamento,
    estadoPortal,
    portal,
    situacao: situacaoAcompanhamento(roteamento, estado, estadoPortal),
    alertas,
    temFicha,
    planoAtivo,
    ficha,
    prazoLegal: prazoLegalTexto(ficha),
  }
}
