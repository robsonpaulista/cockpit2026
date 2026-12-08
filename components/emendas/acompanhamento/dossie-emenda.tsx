'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, RefreshCw } from 'lucide-react'
import type { Emenda } from '@/lib/services/emendas-client'
import { formatarBrl, formatarData } from '@/lib/transferegov-especiais/ficha'
import type { DestinacaoRow, PainelAcompanhamento } from '@/lib/transferegov-especiais/persistencia'
import { sinalDeCandidatos } from '@/lib/transferegov-especiais/sinais'
import { chaveConsultaCandidatos } from '@/lib/transferegov-especiais/persistencia'
import type { Ligacao, Sinal, SinalId } from '@/lib/transferegov-especiais/types'
import { cn } from '@/lib/utils'
import {
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
  tseBotaoPrimarioClass,
  tseCardClass,
  tseLinkAcaoClass,
} from '@/components/tse/tse-ui'
import { AlertasCard } from '@/components/emendas/acompanhamento/alertas-card'
import { EtapaDetalhe } from '@/components/emendas/acompanhamento/etapa-detalhe'
import { planosAtivos } from '@/components/emendas/acompanhamento/planos-ativos'
import { PrazosCard } from '@/components/emendas/acompanhamento/prazos-card'
import type { PedidoRevisao } from '@/components/emendas/acompanhamento/revisao-modal'
import {
  roteamentoFontes,
  situacaoAcompanhamento,
} from '@/lib/transferegov-especiais/classificacao-modalidade'
import { estadoPortalDeResultado } from '@/components/emendas/acompanhamento/linha-acompanhamento'
import { PortalResumo } from '@/components/emendas/acompanhamento/portal-resumo'
import { formatarDataHora, type EstadoLinha } from '@/components/emendas/acompanhamento/rotulos'
import {
  checkPagamentoLocalizado,
  checkPlanoTrabalho,
  rotuloTipoCadastro,
} from '@/components/emendas/acompanhamento/status-didatico'
import { nosDaTrilha, TrilhaSinais } from '@/components/emendas/acompanhamento/trilha-sinais'

function sinaisComCandidatos(
  base: Sinal[],
  idPlano: number,
  painel: PainelAcompanhamento,
): Sinal[] {
  return base.map((s) => {
    if (s.id === 'contrato') {
      const candidatos = painel.candidatos.filter((c) => Number(c.id_plano_acao) === idPlano && c.fonte === 'pncp')
      return sinalDeCandidatos('pncp', painel.consultasCandidatos[chaveConsultaCandidatos(idPlano, 'pncp')], candidatos)
    }
    if (s.id === 'obra_fisica') {
      const candidatos = painel.candidatos.filter((c) => Number(c.id_plano_acao) === idPlano && c.fonte === 'obrasgov')
      return sinalDeCandidatos('obrasgov', painel.consultasCandidatos[chaveConsultaCandidatos(idPlano, 'obrasgov')], candidatos)
    }
    return s
  })
}

export function DossieEmenda({
  emenda,
  estado,
  destinacoes,
  ligacao,
  painel,
  sincronizando,
  onSincronizar,
  pedirRevisao,
}: {
  emenda: Emenda
  estado: EstadoLinha
  destinacoes: DestinacaoRow[]
  ligacao: Ligacao | null
  painel: PainelAcompanhamento
  sincronizando: boolean
  onSincronizar: (idPlano: number) => void
  pedirRevisao: (p: PedidoRevisao) => void
}) {
  const ativos = planosAtivos(destinacoes)
  const plano = ativos[0] ?? null
  const idPlano = plano ? Number(plano.id_plano_acao) : null
  const persistida = idPlano != null ? painel.fichas[String(idPlano)] : null
  const ficha = persistida?.ficha ?? null

  const sinais = useMemo(() => {
    if (!ficha || idPlano == null) {
      return [
        { id: 'pagamento' as const, rotulo: 'Pagamento', fonte: 'Transferegov', estado: 'nao_testado' as const, resumo: '', detalhes: [] },
        { id: 'plano_trabalho' as const, rotulo: 'Plano', fonte: 'Transferegov', estado: 'nao_testado' as const, resumo: '', detalhes: [] },
        { id: 'relatorio_gestao' as const, rotulo: 'Relatório', fonte: 'Transferegov', estado: 'nao_testado' as const, resumo: '', detalhes: [] },
        { id: 'contrato' as const, rotulo: 'Contrato', fonte: 'PNCP', estado: 'nao_testado' as const, resumo: '', detalhes: [] },
        { id: 'obra_fisica' as const, rotulo: 'Obra', fonte: 'Obrasgov', estado: 'nao_testado' as const, resumo: '', detalhes: [] },
      ]
    }
    return sinaisComCandidatos(ficha.sinais, idPlano, painel)
  }, [ficha, idPlano, painel])

  const [etapa, setEtapa] = useState<SinalId>('pagamento')

  const contagem = useMemo(() => {
    if (idPlano == null) return {}
    const doPlano = painel.candidatos.filter((c) => Number(c.id_plano_acao) === idPlano && c.decisao === 'pendente')
    return {
      contrato: doPlano.filter((c) => c.fonte === 'pncp').length,
      obra_fisica: doPlano.filter((c) => c.fonte === 'obrasgov').length,
    }
  }, [idPlano, painel.candidatos])

  const nos = nosDaTrilha(sinais, contagem)
  const roteamento = roteamentoFontes({
    bloco: emenda.bloco,
    emenda: emenda.emenda,
    objeto: emenda.objeto,
    funcional: emenda.funcional,
    gnd: emenda.gnd,
  })
  const portalConsulta = painel.portal?.[emenda.id]?.ultimo_completo ?? null
  const escopo = roteamento.escopo
  const estadoPortal = estadoPortalDeResultado(portalConsulta)
  const situacao = situacaoAcompanhamento(roteamento, estado, estadoPortal)
  const precisaRevisao = situacao === 'provavel' || situacao === 'ambigua'
  const destinacaoPendente = destinacoes.find((d) => d.decisao === 'pendente')
  const checkPagamento = checkPagamentoLocalizado({ estadoPortal, ficha })
  const checkPlano = checkPlanoTrabalho({
    escopo,
    estado,
    idPlano,
    motivoLigacao: ligacao?.motivo,
  })
  const legal = ficha?.prazos.legal
  const prazoLegal =
    legal?.estado === 'calculado'
      ? `${formatarData(legal.fim)}${legal.meses ? ` (${legal.meses} meses)` : ''}`
      : '—'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--tse-muted)]">
        <Link href="/dashboard/emendas" className={tseLinkAcaoClass}>
          Emendas
        </Link>
        <span>/</span>
        <Link href="/dashboard/emendas/acompanhamento" className={tseLinkAcaoClass}>
          Acompanhamento
        </Link>
        <span>/</span>
        <span className="font-semibold text-[var(--tse-text)]">Detalhamento</span>
      </div>

      <section className={cn(tseCardClass)}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href="/dashboard/emendas/acompanhamento" className={cn(tseBotaoCinzaClass, 'mb-3')}>
              <ArrowLeft className={tseBotaoIconeClass} aria-hidden />
              Voltar
            </Link>
            <h1 className="text-[22px] font-bold leading-tight">{emenda.municipio_beneficiario ?? 'Município não informado'}</h1>
            <p className="mt-1 text-[13px] text-[var(--tse-muted)]" title={emenda.emenda || undefined}>
              {[rotuloTipoCadastro(emenda), emenda.exercicio].filter(Boolean).join(' · ')}
            </p>
          </div>
          {idPlano != null && escopo === 'contemplada' ? (
            <button type="button" onClick={() => onSincronizar(idPlano)} disabled={sincronizando} className={tseBotaoCinzaClass}>
              <RefreshCw className={cn(tseBotaoIconeClass, sincronizando && 'animate-spin')} aria-hidden />
              {sincronizando ? 'Atualizando…' : 'Atualizar emenda'}
            </button>
          ) : null}
        </div>

        {escopo !== 'contemplada' ? (
          <div className="mt-4">
            <PortalResumo
              portal={portalConsulta}
              orientacao={roteamento.orientacao}
              fontePrimaria={roteamento.fontePrimaria}
              fonteExecucao={roteamento.fonteExecucao}
            />
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F2F2EE] pt-4 sm:grid-cols-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Valor pago</div>
            <div className="mt-1 flex items-center gap-2 text-[18px] font-extrabold tabular-nums">
              {formatarBrl(emenda.valor_pago)}
              {checkPagamento.ok ? (
                <span title={checkPagamento.hint} className="inline-flex">
                  <Check className="h-5 w-5 shrink-0 text-[var(--tse-olive)]" strokeWidth={2.5} aria-label={checkPagamento.hint} />
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] font-normal text-[var(--tse-muted)]">{checkPagamento.hint}</p>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Plano de Trabalho</div>
            <div className="mt-1 flex items-center gap-2 text-[18px] font-extrabold tabular-nums">
              {idPlano ?? '—'}
              {checkPlano.ok ? (
                <span title={checkPlano.hint} className="inline-flex">
                  <Check className="h-5 w-5 shrink-0 text-[var(--tse-olive)]" strokeWidth={2.5} aria-label={checkPlano.hint} />
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] font-normal text-[var(--tse-muted)]">{checkPlano.hint}</p>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Prazo legal</div>
            <div className="mt-1 text-[18px] font-extrabold tabular-nums">{prazoLegal}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">Alertas registrados</div>
            <div className="mt-1 text-[18px] font-extrabold tabular-nums">
              {String(ficha?.alertas.length ?? 0).padStart(2, '0')}
            </div>
            <div className="text-[11px] text-[var(--tse-muted)]">Dados do Transferegov</div>
          </div>
        </div>

        {precisaRevisao ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--tse-yellow)_40%,white)] bg-[var(--tse-yellow-soft)] px-4 py-3">
            <p className="max-w-3xl text-[13px] leading-snug">
              {ligacao?.motivo ?? 'Ligação com o Transferegov precisa de revisão humana antes de valer como evidência.'}
            </p>
            {destinacaoPendente ? (
              <button
                type="button"
                onClick={() =>
                  pedirRevisao({
                    alvo: 'destinacao',
                    id: destinacaoPendente.id,
                    acao: 'confirmar',
                    descricao: `Emenda ${emenda.emenda} → plano ${destinacaoPendente.id_plano_acao}`,
                  })
                }
                className={tseBotaoPrimarioClass}
              >
                Revisar ligação →
              </button>
            ) : null}
          </div>
        ) : null}

        {persistida ? (
          <p className="mt-3 text-[11.5px] text-[var(--tse-muted)]">
            Transferegov: {persistida.origem === 'completo' ? 'consulta completa' : 'consulta parcial'} em {formatarDataHora(persistida.consultadoEm)}
          </p>
        ) : null}
      </section>

      {escopo === 'contemplada' ? (
        <>
          <section className={cn(tseCardClass)}>
            <h2 className="text-[15px] font-bold">Trilha de rastreabilidade</h2>
            <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">Clique em uma etapa para ver o detalhamento.</p>
            <div className="mt-4">
              <TrilhaSinais nos={nos} ativa={etapa} onSelecionar={setEtapa} />
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <div>
                <h2 className="mb-2 text-[15px] font-bold">Detalhamento da etapa selecionada</h2>
                {idPlano != null ? (
                  <EtapaDetalhe etapa={etapa} ficha={ficha} idPlano={idPlano} painel={painel} pedirRevisao={pedirRevisao} />
                ) : (
                  <section className={cn(tseCardClass)}>
                    <p className="text-[13px] text-[var(--tse-muted)]">
                      Confirme qual plano corresponde a esta emenda para ver pagamento, plano de trabalho e candidatos.
                    </p>
                    {destinacoes.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {destinacoes.map((d) => (
                          <li key={d.id} className="rounded-lg border border-[#EAEAE5] p-2.5 text-[12.5px]">
                            Plano {d.id_plano_acao} · {d.beneficiario ?? '—'} · {formatarBrl(d.valor_plano)}
                            {d.decisao === 'pendente' ? (
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    pedirRevisao({
                                      alvo: 'destinacao',
                                      id: d.id,
                                      acao: 'confirmar',
                                      descricao: `Emenda ${emenda.emenda} → plano ${d.id_plano_acao}`,
                                    })
                                  }
                                  className={tseBotaoPrimarioClass}
                                >
                                  Confirmar ligação
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    pedirRevisao({
                                      alvo: 'destinacao',
                                      id: d.id,
                                      acao: 'rejeitar',
                                      descricao: `Emenda ${emenda.emenda} → plano ${d.id_plano_acao}`,
                                    })
                                  }
                                  className={tseLinkAcaoClass}
                                >
                                  Rejeitar
                                </button>
                              </div>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {ficha ? <PrazosCard prazos={ficha.prazos} /> : null}
              <AlertasCard alertas={ficha?.alertas ?? []} sincronizado={Boolean(ficha)} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
