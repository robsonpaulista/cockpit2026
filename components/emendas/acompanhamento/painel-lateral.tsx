'use client'

import Link from 'next/link'
import { Check, ExternalLink, X } from 'lucide-react'
import { formatarBrl } from '@/lib/transferegov-especiais/ficha'
import { cn } from '@/lib/utils'
import { tseBotaoCinzaClass, tseBotaoIconeClass, tseBotaoPrimarioClass, tseCardClass, tseLinkAcaoClass } from '@/components/tse/tse-ui'
import type { LinhaAcompanhamento } from '@/components/emendas/acompanhamento/linha-acompanhamento'
import { PortalResumo } from '@/components/emendas/acompanhamento/portal-resumo'
import type { PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import {
  checkPagamentoLocalizado,
  checkPlanoTrabalho,
  nosTrilhaDaLinha,
  rotuloTipoCadastro,
} from '@/components/emendas/acompanhamento/status-didatico'
import { TrilhaSinais } from '@/components/emendas/acompanhamento/trilha-sinais'

export function PainelLateral({
  selecionada,
  onRevisar,
  onFechar,
}: {
  selecionada: LinhaAcompanhamento
  candidatos?: { id_plano_acao: number; fonte: string; decisao: string }[]
  onRevisar: (p: PedidoRevisao) => void
  onFechar?: () => void
}) {
  const e = selecionada.emenda
  const destinacaoPendente =
    selecionada.escopo === 'contemplada'
      ? selecionada.destinacoes.find(
          (d) => d.decisao === 'pendente' && (d.estado_ligacao === 'provavel' || d.estado_ligacao === 'ambigua'),
        )
      : undefined
  const nos = nosTrilhaDaLinha({
    estadoPortal: selecionada.estadoPortal,
    escopo: selecionada.escopo,
    estado: selecionada.estado,
    ficha: selecionada.ficha,
    idPlano: selecionada.planoAtivo?.id_plano_acao,
    motivoLigacao: selecionada.ligacao?.motivo,
  })
  const hrefDossie = `/dashboard/emendas/acompanhamento/${e.id}`
  const coletorPortal = selecionada.roteamento.coletor === 'portal_transparencia'
  const coletorSiop = selecionada.roteamento.coletor === 'siop'
  const checkPagamento = checkPagamentoLocalizado({
    estadoPortal: selecionada.estadoPortal,
    ficha: selecionada.ficha,
  })
  const checkPlano = checkPlanoTrabalho({
    escopo: selecionada.escopo,
    estado: selecionada.estado,
    idPlano: selecionada.planoAtivo?.id_plano_acao,
    motivoLigacao: selecionada.ligacao?.motivo,
  })

  return (
    <aside className="space-y-3">
      <div className={cn(tseCardClass, 'space-y-3')}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-bold">
              {e.municipio_beneficiario ?? 'Município não informado'}
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-[var(--tse-muted)]" title={e.emenda || undefined}>
              {[rotuloTipoCadastro(e), e.exercicio].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link href={hrefDossie} className={tseBotaoPrimarioClass}>
              Abrir dossiê
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
            {onFechar ? (
              <button type="button" onClick={onFechar} className={tseBotaoCinzaClass} aria-label="Fechar painel">
                <X className={tseBotaoIconeClass} aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-[#F2F2EE] pt-3 text-[12px]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Valor pago</div>
            <div className="mt-0.5 flex items-center gap-1.5 font-bold tabular-nums">
              {formatarBrl(e.valor_pago)}
              <span title={checkPagamento.hint} className="inline-flex">
                {checkPagamento.ok ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--tse-olive)]" strokeWidth={2.5} aria-label={checkPagamento.hint} />
                ) : (
                  <span className="text-[11px] font-normal text-[var(--tse-muted)]">—</span>
                )}
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] font-normal leading-snug text-[var(--tse-muted)]">{checkPagamento.hint}</p>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Plano de Trabalho</div>
            <div className="mt-0.5 flex items-center">
              <span title={checkPlano.hint} className="inline-flex">
                {checkPlano.ok ? (
                  <Check className="h-4 w-4 text-[var(--tse-olive)]" strokeWidth={2.5} aria-label={checkPlano.hint} />
                ) : (
                  <span className="text-[12px] font-normal text-[var(--tse-muted)]">—</span>
                )}
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px] font-normal leading-snug text-[var(--tse-muted)]">{checkPlano.hint}</p>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Prazo legal</div>
            <div className="mt-0.5 font-bold tabular-nums">{selecionada.prazoLegal ?? '—'}</div>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">
            {coletorPortal ? 'Coleta Portal' : coletorSiop ? 'Coletor pendente' : 'Trilha de evidências'}
          </h3>
          {coletorPortal ? (
            <PortalResumo
              compacto
              portal={selecionada.portal}
              orientacao={selecionada.roteamento.orientacao}
              fontePrimaria={selecionada.roteamento.fontePrimaria}
              fonteExecucao={selecionada.roteamento.fonteExecucao}
            />
          ) : coletorSiop || selecionada.escopo === 'nao_identificada' ? (
            <p className="text-[12.5px] text-[var(--tse-muted)]">{selecionada.roteamento.orientacao}</p>
          ) : (
            <TrilhaSinais nos={nos} compacto />
          )}
        </div>

        {destinacaoPendente ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#F2F2EE] pt-3">
            <button
              type="button"
              onClick={() =>
                onRevisar({
                  alvo: 'destinacao',
                  id: destinacaoPendente.id,
                  acao: 'confirmar',
                  descricao: `Emenda ${e.emenda} → plano ${destinacaoPendente.id_plano_acao}`,
                })
              }
              className={tseLinkAcaoClass}
            >
              Revisar ligação
            </button>
          </div>
        ) : null}
      </div>
    </aside>
  )
}
