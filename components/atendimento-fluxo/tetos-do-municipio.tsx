'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, ExternalLink, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  TseCard,
  TseCarregando,
  TseErro,
  TsePill,
  TseVazio,
  tseBotaoPrimarioClass,
  tseTabela,
} from '@/components/tse/tse-ui'
import { cn, formatDateShort } from '@/lib/utils'
import { URL_CONSULTA_FNS } from '@/lib/fns-proposta-normalize'
import {
  calcularResumoMac,
  calcularResumoPap,
  calcularResumoPrograma,
  calcularResumoSuas,
  filtrarPropostasFns,
  type PropostaFns,
} from '@/lib/fns-tetos-saldo'
import { getValorLimitePrograma } from '@/lib/limites-programa'
import { classificaPorteSuasFromFaixas } from '@/lib/suas-porte'
import type { LimitesMunicipioResponse } from '@/lib/limites-tetos-types'
import { getPopulacaoMunicipio, type MunicipioPopulacao } from '@/lib/populacao-ibge-local'
import { formatarMoedaFicha } from '@/lib/ficha-lideranca-resumo'
import {
  excluirEmendaSuas,
  fetchEmendasSuas,
  fetchExercicioAtivo,
  fetchLimitesMunicipio,
  fetchPopulacaoIbge,
  fetchPropostasFns,
  salvarEmendaSuas,
  type EmendaSuas,
  type EmendaSuasForm,
} from '@/lib/services/ficha-atendimento-client'
import {
  FichaAtendimentoTetosBloco,
  type ResumosMacPapModalidade,
  type ResumosPrograma,
} from '@/components/ficha-atendimento/tetos-bloco'
import { FichaAtendimentoPropostaDetalhe } from '@/components/ficha-atendimento/proposta-detalhe-modal'
import { SuasModal } from '@/components/ficha-atendimento/suas-modal'

type LinhaProposta = PropostaFns & {
  origem: 'FNS' | 'SUAS'
  emendaSuasId?: string
}

const TIPO_PROPOSTA_SUAS = 'INCREMENTO SUAS'
const TIPO_RECURSO_SUAS = 'EMENDA/PROJETO'

const emptySuasForm = (municipio: string): EmendaSuasForm => ({
  municipio,
  tipo_proposta: TIPO_PROPOSTA_SUAS,
  tipo_recurso: TIPO_RECURSO_SUAS,
  valor_proposta: 0,
  valor_pagar: 0,
})

const botaoIconeLinha =
  'rounded-md p-1.5 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)] hover:text-[var(--tse-text)] disabled:opacity-50'

export function TetosDoMunicipio({
  municipio,
  onCarregandoChange,
}: {
  municipio: string
  onCarregandoChange?: (carregando: boolean) => void
}) {
  const [propostasFns, setPropostasFns] = useState<PropostaFns[]>([])
  const [emendasSuas, setEmendasSuas] = useState<EmendaSuas[]>([])
  const [populacaoLista, setPopulacaoLista] = useState<MunicipioPopulacao[]>([])
  const [limitesDb, setLimitesDb] = useState<LimitesMunicipioResponse | null>(null)
  const [exercicioAtivo, setExercicioAtivo] = useState<number | null>(null)
  const [loadingFns, setLoadingFns] = useState<boolean>(true)
  const [loadingSuas, setLoadingSuas] = useState<boolean>(true)
  const [loadingLimites, setLoadingLimites] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [suasForm, setSuasForm] = useState<EmendaSuasForm | null>(null)
  const [suasSaving, setSuasSaving] = useState<boolean>(false)
  const [deletingSuasId, setDeletingSuasId] = useState<string | null>(null)
  const [detalheProposta, setDetalheProposta] = useState<LinhaProposta | null>(null)

  const loadLimites = useCallback(async (cidade: string) => {
    setLoadingLimites(true)
    try {
      const data = await fetchLimitesMunicipio(cidade)
      setLimitesDb(data)
      setExercicioAtivo(data.exercicio)
    } catch {
      setLimitesDb(null)
    } finally {
      setLoadingLimites(false)
    }
  }, [])

  const loadFns = useCallback(async (cidade: string, ano: number) => {
    setLoadingFns(true)
    setError(null)
    try {
      setPropostasFns(await fetchPropostasFns(cidade, ano))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro ao consultar FNS')
      setPropostasFns([])
    } finally {
      setLoadingFns(false)
    }
  }, [])

  const loadSuas = useCallback(async (cidade: string) => {
    setLoadingSuas(true)
    try {
      setEmendasSuas(await fetchEmendasSuas(cidade))
    } catch {
      setEmendasSuas([])
    } finally {
      setLoadingSuas(false)
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    setPropostasFns([])
    setEmendasSuas([])
    setLimitesDb(null)
    setError(null)
    void loadSuas(municipio)
    void loadLimites(municipio)
    fetchPopulacaoIbge()
      .then((lista) => {
        if (!cancelado) setPopulacaoLista(lista)
      })
      .catch(() => {
        if (!cancelado) setPopulacaoLista([])
      })
    fetchExercicioAtivo()
      .then((exercicio) => {
        if (!cancelado && exercicio) setExercicioAtivo((atual) => atual ?? exercicio)
      })
      .catch(() => {
        if (!cancelado) setExercicioAtivo((atual) => atual ?? 2025)
      })
    return () => {
      cancelado = true
    }
  }, [municipio, loadSuas, loadLimites])

  useEffect(() => {
    if (!exercicioAtivo) return
    void loadFns(municipio, exercicioAtivo)
  }, [municipio, exercicioAtivo, loadFns])

  const propostasFnsParaTetos = useMemo(() => filtrarPropostasFns(propostasFns), [propostasFns])
  const populacao = getPopulacaoMunicipio(populacaoLista, municipio)
  const classificacaoSuas = useMemo(() => {
    if (limitesDb?.classificacao_suas) {
      return {
        porte: limitesDb.classificacao_suas.porte,
        valorFormatado: limitesDb.classificacao_suas.valor_formatado,
        valorNumerico: limitesDb.classificacao_suas.valor_numerico,
      }
    }
    return classificaPorteSuasFromFaixas(populacao, limitesDb?.suas_faixas)
  }, [limitesDb, populacao])

  const linhasTabela = useMemo((): LinhaProposta[] => {
    const fns: LinhaProposta[] = propostasFns.map((p) => ({ ...p, origem: 'FNS' }))
    const suas: LinhaProposta[] = emendasSuas.map((e) => ({
      nuProposta: `SUAS-${e.id.slice(0, 8)}`,
      municipio: e.municipio,
      vlProposta: e.valor_proposta,
      vlPagar: e.valor_pagar,
      coTipoProposta: e.tipo_proposta,
      dsTipoRecurso: e.tipo_recurso,
      dtCadastramento: e.created_at ?? '',
      dsSituacaoProposta: 'Lançamento local',
      exercicio: exercicioAtivo ?? undefined,
      origem: 'SUAS',
      emendaSuasId: e.id,
    }))
    const tempo = (d: string | undefined) => (d ? new Date(d).getTime() : 0)
    return [...fns, ...suas].sort((a, b) => tempo(b.dtCadastramento) - tempo(a.dtCadastramento))
  }, [propostasFns, emendasSuas, exercicioAtivo])

  const resumosMacPap = useMemo((): ResumosMacPapModalidade => {
    const valor = (tipo: 'mac' | 'pap', mod: 'individual' | 'coletiva') => limitesDb?.[tipo]?.[mod]?.valor ?? null
    return {
      mac: {
        individual: calcularResumoMac(propostasFnsParaTetos, valor('mac', 'individual'), 'individual'),
        coletiva: calcularResumoMac(propostasFnsParaTetos, valor('mac', 'coletiva'), 'coletiva'),
      },
      pap: {
        individual: calcularResumoPap(propostasFnsParaTetos, valor('pap', 'individual'), 'individual'),
        coletiva: calcularResumoPap(propostasFnsParaTetos, valor('pap', 'coletiva'), 'coletiva'),
      },
    }
  }, [propostasFnsParaTetos, limitesDb])

  const resumoSuas = useMemo(() => {
    const propostas = emendasSuas.reduce((acc, e) => acc + (e.valor_proposta || 0), 0)
    const pagar = emendasSuas.reduce((acc, e) => acc + (e.valor_pagar || 0), 0)
    return calcularResumoSuas(classificacaoSuas.valorNumerico, propostas, pagar)
  }, [classificacaoSuas.valorNumerico, emendasSuas])

  const resumosPrograma = useMemo((): ResumosPrograma => {
    return {
      pap: calcularResumoPrograma(propostasFns, getValorLimitePrograma(municipio, 'PAP'), 'PAP'),
      mac: calcularResumoPrograma(propostasFns, getValorLimitePrograma(municipio, 'MAC'), 'MAC'),
    }
  }, [municipio, propostasFns])

  const carregando = loadingFns || loadingSuas || loadingLimites

  useEffect(() => {
    onCarregandoChange?.(carregando)
  }, [carregando, onCarregandoChange])

  const saveSuas = async () => {
    if (!suasForm) return
    setSuasSaving(true)
    try {
      await salvarEmendaSuas({ ...suasForm, municipio })
      setSuasForm(null)
      await loadSuas(municipio)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar SUAS')
    } finally {
      setSuasSaving(false)
    }
  }

  const deleteSuas = async (id: string) => {
    setDeletingSuasId(id)
    try {
      await excluirEmendaSuas(id)
      await loadSuas(municipio)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir')
    } finally {
      setDeletingSuasId(null)
    }
  }

  if (carregando && !limitesDb && propostasFns.length === 0) {
    return <TseCarregando texto="Carregando tetos do município…" />
  }

  return (
    <div className="space-y-5">
      {error ? <TseErro>{error}</TseErro> : null}

      <FichaAtendimentoTetosBloco
        municipio={municipio}
        resumos={resumosMacPap}
        resumosPrograma={resumosPrograma}
        resumoSuas={resumoSuas}
        populacao={populacao}
        classificacaoSuas={classificacaoSuas}
        exercicioAtivo={exercicioAtivo}
      />

      <TseCard
        titulo="Propostas e lançamentos"
        subtitulo={`FNS (inclui PROGRAMA) e SUAS local${exercicioAtivo ? ` · exercício ${exercicioAtivo} ao vivo no FNS` : ''}`}
        acao={
          <button type="button" onClick={() => setSuasForm(emptySuasForm(municipio))} className={tseBotaoPrimarioClass}>
            <Plus className="h-4 w-4" />
            Lançamento SUAS
          </button>
        }
      >
        <div className="mt-4">
          {linhasTabela.length === 0 ? (
            loadingFns ? (
              <TseCarregando texto="Consultando propostas no FNS…" className="min-h-[10rem]" />
            ) : (
              <TseVazio>Nenhuma proposta encontrada para este município.</TseVazio>
            )
          ) : (
            <div className={cn(tseTabela.container, 'shadow-none ring-1 ring-[#EEEEEE]')}>
              <table className={cn(tseTabela.table, 'min-w-[960px]')} data-tse-tabela>
                <thead className={tseTabela.thead}>
                  <tr>
                    <th className={tseTabela.th}>Origem</th>
                    <th className={tseTabela.th}>Proposta</th>
                    <th className={tseTabela.th}>Exerc.</th>
                    <th className={tseTabela.th}>Tipo</th>
                    <th className={tseTabela.th}>Recurso</th>
                    <th className={tseTabela.th}>Situação</th>
                    <th className={cn(tseTabela.th, 'text-right')}>Valor proposta</th>
                    <th className={cn(tseTabela.th, 'text-right')}>A pagar</th>
                    <th className={tseTabela.th}>Data</th>
                    <th className={tseTabela.th} aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {linhasTabela.map((row) => {
                    const suas = row.origem === 'SUAS' ? emendasSuas.find((x) => x.id === row.emendaSuasId) : null
                    return (
                      <tr key={`${row.origem}-${row.nuProposta}`} className={tseTabela.tr}>
                        <td className={tseTabela.td}>
                          <TsePill tom={row.origem === 'FNS' ? 'neutro' : 'amarelo'} className="text-[10px]">
                            {row.origem}
                          </TsePill>
                        </td>
                        <td className={cn(tseTabela.td, 'max-w-[9rem] truncate font-mono text-[12px]')} title={row.nuProposta}>
                          {row.nuProposta}
                        </td>
                        <td className={cn(tseTabela.td, 'tabular-nums text-[var(--tse-muted)]')}>
                          {row.exercicio ?? (row.origem === 'SUAS' ? exercicioAtivo : '—')}
                        </td>
                        <td className={cn(tseTabela.td, 'max-w-[10rem] truncate')} title={row.coTipoProposta || ''}>
                          {row.coTipoProposta || '—'}
                        </td>
                        <td className={cn(tseTabela.td, 'max-w-[12rem] truncate')} title={row.dsTipoRecurso || ''}>
                          {row.dsTipoRecurso || '—'}
                        </td>
                        <td
                          className={cn(tseTabela.td, 'max-w-[10rem] truncate text-[var(--tse-muted)]')}
                          title={row.dsSituacaoProposta || ''}
                        >
                          {row.dsSituacaoProposta || '—'}
                        </td>
                        <td className={cn(tseTabela.td, 'whitespace-nowrap text-right font-bold tabular-nums')}>
                          {formatarMoedaFicha(row.vlProposta)}
                        </td>
                        <td className={cn(tseTabela.td, 'whitespace-nowrap text-right tabular-nums')}>
                          {formatarMoedaFicha(row.vlPagar)}
                        </td>
                        <td className={cn(tseTabela.td, 'whitespace-nowrap text-[var(--tse-muted)]')}>
                          {row.dtCadastramento ? formatDateShort(row.dtCadastramento) : '—'}
                        </td>
                        <td className="px-2 py-1">
                          <div className="flex justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => setDetalheProposta(row)}
                              className={botaoIconeLinha}
                              aria-label="Ver detalhes"
                              title="Detalhes"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {row.origem === 'FNS' ? (
                              <a
                                href={row.urlConsultaFns ?? URL_CONSULTA_FNS}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={botaoIconeLinha}
                                aria-label="Abrir no Consulta FNS"
                                title="Consulta FNS"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            {suas ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setSuasForm({ ...suas })}
                                  className={botaoIconeLinha}
                                  aria-label="Editar"
                                  title="Editar"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingSuasId === suas.id}
                                  onClick={() => void deleteSuas(suas.id)}
                                  className={cn(botaoIconeLinha, 'hover:text-red-600')}
                                  aria-label="Excluir"
                                  title="Excluir"
                                >
                                  {deletingSuasId === suas.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </TseCard>

      {detalheProposta ? (
        <FichaAtendimentoPropostaDetalhe
          proposta={detalheProposta}
          origem={detalheProposta.origem}
          onClose={() => setDetalheProposta(null)}
        />
      ) : null}

      {suasForm ? (
        <SuasModal
          form={suasForm}
          saving={suasSaving}
          onClose={() => setSuasForm(null)}
          onChange={setSuasForm}
          onSave={() => void saveSuas()}
        />
      ) : null}
    </div>
  )
}
