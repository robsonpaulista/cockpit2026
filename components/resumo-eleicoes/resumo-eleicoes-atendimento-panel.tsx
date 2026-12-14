'use client'

import { useMemo, useState, useEffect, useRef, useCallback, type MouseEvent as ReactMouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { resolverDepEstadualLiderancaCidade } from '@/lib/planilha-dep-estadual-lideranca'
import { RefreshCw, CheckSquare, Crown, FileText, HelpCircle, Info, Loader2, MapPin, MapPinned, Newspaper, X } from 'lucide-react'
import { getEleitoradoByCity } from '@/lib/eleitores'
import { fetchPopulacaoIbge } from '@/lib/services/ficha-atendimento-client'
import { getPopulacaoMunicipio, type MunicipioPopulacao } from '@/lib/populacao-ibge-local'
import {
  getDemografiaMunicipio,
} from '@/lib/demografia-municipio'
import { formatarMoedaFicha } from '@/lib/ficha-lideranca-resumo'
import { classificaPorteSuasFromFaixas } from '@/lib/suas-porte'
import { CityDemandsModal } from '@/components/city-demands-modal'
import { PollReportsHistoryModal } from '@/components/poll-reports-history-modal'
import type { AIAgentPageContext } from '@/components/ai-agent'
import { consumeJarvisResumoPendingBusca } from '@/lib/jarvis-resumo-pending'
import { useRegisterJarvisHostProps } from '@/contexts/jarvis-host-props-context'
import { cn } from '@/lib/utils'
import {
  BotaoNomeCandidatoDistribuicao,
  PainelVotacaoCandidatoResumo,
  isMesmoCandidatoResumo,
} from '@/components/painel-votacao-candidato-resumo'
import { resumoTemVotacaoSecao } from '@/lib/candidato-votacao-secao-match'
import { HistoricoEleitoralCandidato } from './historico-eleitoral-candidato'
import {
  nomeCandidatoResumoExibicao,
  isSituacaoEleito,
  movimentosCandidatos,
  type MovimentosCandidatos,
  type ResultadoEleicao,
} from '@/lib/resumo-eleicoes-dados'
import {
  RESUMO_TODAS_CIDADES,
  RESUMO_TODAS_CIDADES_LABEL,
} from '@/lib/resumo-eleicoes-aggregate'
import { fetchCandidatos2026ComHistorico } from '@/lib/services/candidatos-historico-2026'
import {
  fetchJadyelFederal2022VotosPorMunicipioPI,
  fetchJadyelFederal2026VotosPorMunicipioPI,
} from '@/lib/jadyel-federal-2022-pi-votos'
import {
  persistResumoEleicoesCidade,
  readResumoEleicoesHubPersist,
} from '@/lib/resumo-eleicoes-hub-persist'
import {
  resumoEleicoesHref,
  RESUMO_ELEICOES_TAB_SECAO,
} from '@/lib/resumo-eleicoes-hub-route'
import { ResumoLiderancasCrudModal, type LiderancaFormPrefill } from '@/components/resumo-eleicoes/resumo-liderancas-crud-modal'
import {
  ResumoEleicoesCidadesTabela,
  type ResumoEleicoesCidadeLinha,
} from '@/components/resumo-eleicoes/resumo-eleicoes-cidades-tabela'
import {
  AtendimentoDadosGerais,
  AtendimentoPerfilIbgeCard,
  type IndicadorIbge,
  QuadroCandidatos,
  QuadroMovimentosCandidatos,
  QuadroPartidos,
  type AnoVotacaoPartido,
} from '@/components/resumo-eleicoes/atendimento-quadros'
import { AtendimentoNoticiasModal } from '@/components/resumo-eleicoes/atendimento-noticias-cidade'
import { AtendimentoNoticiasTicker } from '@/components/resumo-eleicoes/atendimento-noticias-ticker'
import {
  TseCarregando,
  TseErro,
  TseModal,
  TsePage,
  TsePillSelect,
  TseSelectGrande,
  TseVazio,
  tseBotaoNeutroClass,
  tseBotaoPrimarioClass,
  tseCampoClass,
  tseLinkAcaoClass,
  tseTabela,
} from '@/components/tse/tse-ui'
import { TSE_TOKENS } from '@/components/tse/tse-tokens'

interface PartidoResumo {
  partido: string
  votos: number
  eleitos: number
}

interface ResumoCidade {
  eleitores: number | null
  votos2026: number
  promessa2026: number
  legado2026: number
  votacaoFinal2022: number
  liderancas: number
  liderancasDetalhe: Array<{
    nome: string
    cargo: string
    depEstadual?: string
    projecaoVotos: number
    projecaoAferida: number
    projecaoPromessa: number
    projecaoLegado: number
    emDialogo?: boolean
  }>
}

interface LiderancaDetalheResponse {
  nome?: string
  cargo?: string
  depEstadual?: string
  projecaoVotos?: number
  projecaoAferida?: number
  projecaoPromessa?: number
  projecaoLegado?: number
  emDialogo?: boolean
}

interface PesquisaRecenteCidade {
  intencao: number
  data: string
  instituto: string
}

type ResumosCidadeMap = Record<string, { expectativaVotos: number; promessaVotos: number; expectativaLegadoVotos: number; votacaoFinal2022: number; liderancas: number }>
type PesquisaCitiesMap = Record<string, string>
type CenarioVotos = 'aferido_jadyel' | 'promessa_lideranca' | 'legado_anterior'
type SimulacaoVereadorEntry = {
  federal: string
  depEstadual: string
  /** Expectativa potencial 2026 digitada (null = não informada). */
  expec2026: number | null
}
type SimulacaoMapeamento = Record<string, SimulacaoVereadorEntry>
type ResumoEleicoesSnapshot = {
  cidade: string
  cidades: string[]
  dados: ResultadoEleicao[]
  buscaIniciada: boolean
  presidenteCamaraNome: string | null
  filtroPartidoAtivo: string | null
  resumoCidade: ResumoCidade | null
  resumosCidadeMap: ResumosCidadeMap
  pesquisaRecenteCidade: PesquisaRecenteCidade | null
  pesquisaCitiesMap: PesquisaCitiesMap
  candidatoPadraoPesquisa: string
  cenarioVotos: CenarioVotos
  simulacaoMapeamento: SimulacaoMapeamento
}

type TableKey =
  | 'deputado_estadual'
  | 'deputado_federal'
  | 'prefeito_2024'
  | 'vereador_2024'
  | 'partido_2026'

const ITEMS_PER_PAGE = 10
const CANDIDATO_FEDERAL_FIXO = 'JADYEL DA JUPI'
const CANDIDATO_FEDERAL_NUMERO_2026 = '1000'
const RESUMO_STATE_SESSION_KEY = 'resumo_eleicoes_state_v1'
const RESUMO_CIDADES_CACHE_KEY = 'resumo_eleicoes_cidades_cache_v1'

const EMPTY_SELECTIONS: Record<TableKey, Record<string, number>> = {
  deputado_estadual: {},
  deputado_federal: {},
  prefeito_2024: {},
  vereador_2024: {},
  partido_2026: {},
}

function parseVotos(value: string): number {
  const parsed = Number.parseInt(value || '0', 10)
  return Number.isNaN(parsed) ? 0 : parsed
}

function vereadorSimulacaoKey(item: ResultadoEleicao): string {
  return `${item.nomeUrnaCandidato}::${item.numeroUrna}`
}

function limparNomeSimulacaoFederal(value: string): string {
  const nome = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  // Compatibilidade com formato legado "NOME::NUMERO"
  return nome.includes('::') ? nome.split('::')[0].trim() : nome
}

function entrySimulacaoVazia(): SimulacaoVereadorEntry {
  return { federal: '', depEstadual: '', expec2026: null }
}

function parseExpec2026Simulacao(raw: unknown): number | null {
  if (raw == null || raw === '') return null
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null
  }
  const cleaned = String(raw).replace(/[^\d]/g, '')
  if (!cleaned) return null
  const n = Number(cleaned)
  return Number.isFinite(n) && n >= 0 ? n : null
}

function entrySimulacaoTemDados(entry: SimulacaoVereadorEntry): boolean {
  return Boolean(entry.federal || entry.depEstadual || entry.expec2026 != null)
}

function sanitizarMapeamentoSimulacao(value: unknown): SimulacaoMapeamento {
  if (!value || typeof value !== 'object') return {}
  const out: SimulacaoMapeamento = {}
  Object.entries(value as Record<string, unknown>).forEach(([vereadorKey, raw]) => {
    const entry = entrySimulacaoVazia()
    if (typeof raw === 'string') {
      // Formato legado: apenas o nome do federal.
      entry.federal = limparNomeSimulacaoFederal(raw)
    } else if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>
      entry.federal = limparNomeSimulacaoFederal(String(obj.federal ?? obj.federalNome ?? ''))
      entry.depEstadual = limparNomeSimulacaoFederal(
        String(obj.depEstadual ?? obj.estadual ?? obj.dep_estadual ?? '')
      )
      entry.expec2026 = parseExpec2026Simulacao(
        obj.expec2026 ?? obj.expectativa2026 ?? obj.expec ?? null
      )
    }
    if (entrySimulacaoTemDados(entry)) out[vereadorKey] = entry
  })
  return out
}

function includesNormalized(source: string, term: string): boolean {
  return source.toLowerCase().includes(term.toLowerCase())
}

function normalizeText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function extrairAliases(nome: string): string[] {
  const bruto = String(nome || '')
  const partes = bruto
    .split(/[\/|;]+/g)
    .map((parte) => normalizeText(parte))
    .filter((parte) => parte.length > 0)

  const normalizadoCompleto = normalizeText(bruto)
  if (normalizadoCompleto && !partes.includes(normalizadoCompleto)) {
    partes.unshift(normalizadoCompleto)
  }

  return Array.from(new Set(partes))
}

function tokensSignificativos(nome: string): string[] {
  const stopwords = new Set(['de', 'da', 'do', 'dos', 'das', 'e'])
  return normalizeText(nome)
    .split(' ')
    .map((token) => token.trim())
    .filter((token) => token.length >= 3 && !stopwords.has(token) && !/^\d+$/.test(token))
}

function normalizeCityName(city: string): string {
  return city
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

/** Votos de um município num mapa indexado por nome normalizado; aceita grafias parciais. */
function votosNoMapaMunicipio(mapa: Record<string, number>, municipio: string): number {
  const key = normalizeCityName(municipio)
  if (!key) return 0
  if (Object.prototype.hasOwnProperty.call(mapa, key)) return mapa[key] ?? 0
  let soma = 0
  for (const [k, v] of Object.entries(mapa)) {
    if (k.includes(key) || key.includes(k)) soma += v
  }
  return soma
}

function normalizarPartidoLabel(value?: string | null): string {
  return String(value || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function partidosIguais(a?: string | null, b?: string | null): boolean {
  const pa = normalizarPartidoLabel(a)
  const pb = normalizarPartidoLabel(b)
  if (!pa || !pb) return false
  return pa === pb
}

function labelPartidoCurto(partido?: string | null): string {
  const label = String(partido || '').trim()
  return label || '-'
}

export function ResumoEleicoesAtendimentoPanel({
  onCarregandoChange,
  embutido = false,
}: {
  onCarregandoChange?: (carregando: boolean) => void
  /** Dentro do fluxo Signature: sem TsePage (evita max-width/padding duplo). */
  embutido?: boolean
} = {}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const autoBuscaPersistRef = useRef(false)
  const [cidade, setCidade] = useState<string>('')
  const [cidades, setCidades] = useState<string[]>([])
  const [dados, setDados] = useState<ResultadoEleicao[]>([])
  /** Filtro interno na visão “Todas as cidades” (clique na tabela; não altera o dropdown). */
  const [cidadeFiltroLista, setCidadeFiltroLista] = useState<string | null>(null)
  const [dadosCidadeFiltro, setDadosCidadeFiltro] = useState<ResultadoEleicao[]>([])
  const [loadingCidadeFiltro, setLoadingCidadeFiltro] = useState(false)
  const [loadingCidades, setLoadingCidades] = useState(true)
  const [loadingDados, setLoadingDados] = useState(false)

  useEffect(() => {
    onCarregandoChange?.(loadingCidades || loadingDados || loadingCidadeFiltro)
  }, [loadingCidades, loadingDados, loadingCidadeFiltro, onCarregandoChange])
  const [savingPresidente, setSavingPresidente] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [buscaIniciada, setBuscaIniciada] = useState(false)
  const [presidenteCamaraNome, setPresidenteCamaraNome] = useState<string | null>(null)
  const [filtroPartidoAtivo, setFiltroPartidoAtivo] = useState<string | null>(null)
  const [resumoCidade, setResumoCidade] = useState<ResumoCidade | null>(null)
  const [resumosCidadeMap, setResumosCidadeMap] = useState<ResumosCidadeMap>({})
  /** Votos nominais TSE Dep. Federal 2022 (Jadyel) — mesma base da tabela Federal. */
  const [votosTse2022PorCidade, setVotosTse2022PorCidade] = useState<Record<string, number>>({})
  const [votosTse2022Total, setVotosTse2022Total] = useState<number | null>(null)
  const [votosTse2026PorCidade, setVotosTse2026PorCidade] = useState<Record<string, number>>({})
  const [votosTse2026Total, setVotosTse2026Total] = useState<number | null>(null)
  const [candidatos2026ComHistorico, setCandidatos2026ComHistorico] = useState<Set<string> | null>(null)
  const [showLiderancasModal, setShowLiderancasModal] = useState(false)
  const [cidadeLiderancasModal, setCidadeLiderancasModal] = useState<string | null>(null)
  const [prefillLiderancaModal, setPrefillLiderancaModal] = useState<LiderancaFormPrefill | null>(null)
  const [menuIncluirLideranca, setMenuIncluirLideranca] = useState<{
    x: number
    y: number
    prefill: LiderancaFormPrefill
  } | null>(null)
  const [showDemandsLeaderSelector, setShowDemandsLeaderSelector] = useState(false)
  const [showCityDemands, setShowCityDemands] = useState(false)
  /** Quando demandas abriu a partir do modal de lideranças, guarda a cidade para o botão Voltar. */
  const [cidadeVoltarDemandasParaLiderancas, setCidadeVoltarDemandasParaLiderancas] = useState<
    string | null
  >(null)
  const [loadingDemandasLiderancas, setLoadingDemandasLiderancas] = useState(false)
  const [selectedDemandasLiderancas, setSelectedDemandasLiderancas] = useState<string[]>([])
  const [liderancasDemandasInicializadas, setLiderancasDemandasInicializadas] = useState(false)
  const [feedbackMarcacao, setFeedbackMarcacao] = useState<string | null>(null)
  const [mostrarFeedbackMarcacao, setMostrarFeedbackMarcacao] = useState(false)
  const [pesquisaRecenteCidade, setPesquisaRecenteCidade] = useState<PesquisaRecenteCidade | null>(null)
  const [pesquisaCitiesMap, setPesquisaCitiesMap] = useState<PesquisaCitiesMap>({})
  const [candidatoPadraoPesquisa, setCandidatoPadraoPesquisa] = useState<string>('')
  const [cenarioVotos, setCenarioVotos] = useState<CenarioVotos>('legado_anterior')
  const [showSimulacaoModal, setShowSimulacaoModal] = useState(false)
  const [showNoticiasModal, setShowNoticiasModal] = useState(false)
  const [showPesquisaHistoricoModal, setShowPesquisaHistoricoModal] = useState(false)
  const [simulacaoMapeamento, setSimulacaoMapeamento] = useState<SimulacaoMapeamento>({})
  const [loadingSimulacao, setLoadingSimulacao] = useState(false)
  const [savingSimulacao, setSavingSimulacao] = useState(false)
  const [restaurouEstadoRetorno, setRestaurouEstadoRetorno] = useState(false)
  const [anoPartido, setAnoPartido] = useState<AnoVotacaoPartido>('2026')
  const [currentPage, setCurrentPage] = useState<Record<string, number>>({
    deputado_estadual: 1,
    deputado_federal: 1,
    prefeito_2024: 1,
    vereador_2024: 1,
    partido_2026: 1,
  })
  const [selectedVotes, setSelectedVotes] = useState<Record<TableKey, Record<string, number>>>(EMPTY_SELECTIONS)
  const [candidatoDistribuicao, setCandidatoDistribuicao] = useState<ResultadoEleicao | null>(null)
  const resumoCidadeRequestRef = useRef(0)

  const visaoTodasCidades = cidade === RESUMO_TODAS_CIDADES

  const municipioAtivo = useMemo(() => {
    if (visaoTodasCidades) return cidadeFiltroLista
    if (cidade && cidade !== RESUMO_TODAS_CIDADES) return cidade
    return null
  }, [visaoTodasCidades, cidadeFiltroLista, cidade])

  /** Eleitorado TSE (lib/eleitores-piaui.json) — sempre derivado do município ativo, não do state cacheado. */
  const [populacaoLista, setPopulacaoLista] = useState<MunicipioPopulacao[]>([])

  useEffect(() => {
    let ativo = true
    void fetchPopulacaoIbge()
      .then((lista) => {
        if (ativo) setPopulacaoLista(lista)
      })
      .catch(() => {
        if (ativo) setPopulacaoLista([])
      })
    return () => {
      ativo = false
    }
  }, [])

  const populacaoMunicipioAtivo = useMemo((): number | null => {
    if (populacaoLista.length === 0) return null
    if (municipioAtivo) return getPopulacaoMunicipio(populacaoLista, municipioAtivo)
    if (visaoTodasCidades && buscaIniciada && cidades.length > 0) {
      let total = 0
      for (const nome of cidades) {
        const pop = getPopulacaoMunicipio(populacaoLista, nome)
        if (pop != null) total += pop
      }
      return total > 0 ? total : null
    }
    return null
  }, [populacaoLista, municipioAtivo, visaoTodasCidades, buscaIniciada, cidades])

  const porteMunicipioAtivo = useMemo((): string | null => {
    if (!municipioAtivo || populacaoMunicipioAtivo == null) return null
    return classificaPorteSuasFromFaixas(populacaoMunicipioAtivo).porte
  }, [municipioAtivo, populacaoMunicipioAtivo])

  const eleitoresMunicipioAtivo = useMemo((): number | null => {
    if (municipioAtivo) return getEleitoradoByCity(municipioAtivo)
    if (visaoTodasCidades && buscaIniciada && cidades.length > 0) {
      let total = 0
      for (const nome of cidades) {
        const ele = getEleitoradoByCity(nome)
        if (ele != null) total += ele
      }
      return total > 0 ? total : null
    }
    return null
  }, [municipioAtivo, visaoTodasCidades, buscaIniciada, cidades])

  const dadosAtivos = useMemo(() => {
    if (visaoTodasCidades && cidadeFiltroLista) return dadosCidadeFiltro
    return dados
  }, [visaoTodasCidades, cidadeFiltroLista, dadosCidadeFiltro, dados])

  /** Dados do Censo 2022 para o cabeçalho executivo: resumo de População e faixa socioeconômica. */
  const { rendaPerCapitaAtivo, taxaUrbanaAtivo, taxaRuralAtivo, indicadoresIbgeAtivo } = useMemo((): {
    rendaPerCapitaAtivo: string | null
    taxaUrbanaAtivo: string | null
    taxaRuralAtivo: string | null
    indicadoresIbgeAtivo: IndicadorIbge[]
  } => {
    if (!municipioAtivo || visaoTodasCidades) {
      return {
        rendaPerCapitaAtivo: null,
        taxaUrbanaAtivo: null,
        taxaRuralAtivo: null,
        indicadoresIbgeAtivo: [],
      }
    }
    const row = getDemografiaMunicipio(municipioAtivo)
    if (!row) {
      return {
        rendaPerCapitaAtivo: null,
        taxaUrbanaAtivo: null,
        taxaRuralAtivo: null,
        indicadoresIbgeAtivo: [],
      }
    }
    const pct = (v: number | null | undefined): string =>
      v == null || !Number.isFinite(v) ? '—' : `${v.toFixed(1).replace('.', ',')}%`

    const censo = row.renda_censo_2022
    const rendaPerCapita =
      censo?.renda_media_domiciliar_pc != null ? `R$ ${formatarMoedaFicha(censo.renda_media_domiciliar_pc)}` : null
    const taxaUrbana = row.urbanizacao.taxa_urbana != null ? pct(row.urbanizacao.taxa_urbana) : null
    const taxaRural = row.urbanizacao.taxa_rural != null ? pct(row.urbanizacao.taxa_rural) : null

    const items: IndicadorIbge[] = []

    const quarto = censo?.moradores_ate_quarto_sm
    const meio = censo?.moradores_quarto_a_meio_sm
    const moradoresCenso = censo?.moradores_total
    if (quarto != null && meio != null && moradoresCenso) {
      items.push({
        rotulo: 'Renda até ½ SM',
        valor: pct(((quarto + meio) / moradoresCenso) * 100),
        descricao: 'Moradores com rendimento domiciliar per capita de até ½ salário mínimo',
      })
    }

    const saneamento = row.saneamento_censo_2022
    const domicilios = saneamento?.domicilios_total
    if (saneamento && domicilios) {
      const semAgua = saneamento.domicilios_sem_ligacao_rede_agua
      if (semAgua != null) {
        items.push({
          rotulo: 'Sem rede de água',
          valor: pct((semAgua / domicilios) * 100),
          descricao: 'Domicílios particulares sem ligação à rede geral de distribuição de água',
        })
      }
      const lixo = saneamento.domicilios_lixo_coletado
      if (lixo != null) {
        items.push({
          rotulo: 'Lixo coletado',
          valor: pct((lixo / domicilios) * 100),
          descricao: 'Domicílios particulares com coleta de lixo',
        })
      }
      const esgoto = saneamento.domicilios_esgoto_adequado
      if (esgoto != null) {
        items.push({
          rotulo: 'Esgoto adequado',
          valor: pct((esgoto / domicilios) * 100),
          descricao: 'Domicílios ligados à rede geral de esgoto, pluvial ou fossa ligada à rede',
        })
      }
    }

    const alfabetizacao = row.alfabetizacao.taxa_15_mais
    if (alfabetizacao != null) {
      items.push({
        rotulo: 'Alfabetização 15+',
        valor: pct(alfabetizacao),
        descricao: 'Taxa de alfabetização da população de 15 anos ou mais',
      })
    }

    const deficiencia = row.deficiencia_censo_2022
    const base2mais = deficiencia?.pessoas_2_anos_ou_mais
    if (deficiencia && base2mais && deficiencia.pessoas_com_deficiencia != null) {
      items.push({
        rotulo: 'Pessoas c/ deficiência',
        valor: pct((deficiencia.pessoas_com_deficiencia / base2mais) * 100),
        descricao: 'Percentual de pessoas de 2 anos ou mais com deficiência',
      })
    }

    const total = row.faixas_etarias.total
    const idosos = row.faixas_etarias.de_60_ou_mais
    if (total && idosos != null) {
      items.push({
        rotulo: '60 anos ou mais',
        valor: pct((idosos / total) * 100),
        descricao: 'Parcela da população com 60 anos ou mais de idade',
      })
    }

    return {
      rendaPerCapitaAtivo: rendaPerCapita,
      taxaUrbanaAtivo: taxaUrbana,
      taxaRuralAtivo: taxaRural,
      indicadoresIbgeAtivo: items,
    }
  }, [municipioAtivo, visaoTodasCidades])

  const alternarDistribuicaoCandidato = useCallback((item: ResultadoEleicao) => {
    if (!municipioAtivo) return
    setCandidatoDistribuicao((atual) =>
      isMesmoCandidatoResumo(item, atual) ? null : item,
    )
  }, [municipioAtivo])

  useEffect(() => {
    setCandidatoDistribuicao(null)
  }, [municipioAtivo])

  useEffect(() => {
    if (!candidatoDistribuicao) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCandidatoDistribuicao(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [candidatoDistribuicao])

  const setPage = (key: string, page: number) => {
    setCurrentPage((prev) => ({ ...prev, [key]: page }))
  }

  const toggleSelection = (table: TableKey, rowId: string, votes: number) => {
    setSelectedVotes((prev) => {
      const tableSelection = prev[table]
      if (tableSelection[rowId] !== undefined) {
        const { [rowId]: _, ...rest } = tableSelection
        return { ...prev, [table]: rest }
      }
      return {
        ...prev,
        [table]: {
          ...tableSelection,
          [rowId]: votes,
        },
      }
    })
  }

  const clearTableSelection = (table: TableKey) => {
    setSelectedVotes((prev) => ({ ...prev, [table]: {} }))
  }

  const definirAnoPartido = (ano: AnoVotacaoPartido) => {
    if (ano === anoPartido) return
    setAnoPartido(ano)
    setPage('partido_2026', 1)
    clearTableSelection('partido_2026')
  }

  const getSelectedCount = (table: TableKey): number => Object.keys(selectedVotes[table]).length

  const getSelectedTotal = (table: TableKey): number =>
    Object.values(selectedVotes[table]).reduce((sum, value) => sum + value, 0)

  const getSelectedVotesTotalFromSelection = (selection: Record<TableKey, Record<string, number>>): number =>
    (Object.keys(selection) as TableKey[]).reduce((sum, table) => {
      return sum + Object.values(selection[table]).reduce((tableSum, value) => tableSum + value, 0)
    }, 0)

  const liderancasDisponiveisDemandas = useMemo(() => {
    const nomes = (resumoCidade?.liderancasDetalhe || [])
      .map((item) => String(item.nome || '').trim())
      .filter((nome) => nome.length > 0)
    return Array.from(new Set(nomes)).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [resumoCidade])

  const formatarPercentual = (valor: number | null): string => {
    if (valor === null || !Number.isFinite(valor)) return '-'
    return `${valor.toFixed(1).replace('.', ',')}%`
  }

  const formatarResumoPenetracao = (selection: Record<TableKey, Record<string, number>>): string => {
    const votosSelecionadosTotal = getSelectedVotesTotalFromSelection(selection)
    const votosPrefeitoSelecionados = Object.values(selection.prefeito_2024).reduce((sum, value) => sum + value, 0)
    const votosPenetracao = votosSelecionadosTotal - votosPrefeitoSelecionados
    const totalPrefeitoCidade = prefeito2024.reduce(
      (sum, item) => sum + parseVotos(item.quantidadeVotosNominais),
      0
    )

    const votosMeta = resumoCidade
      ? (cenarioVotos === 'promessa_lideranca'
        ? resumoCidade.promessa2026
        : cenarioVotos === 'legado_anterior'
          ? resumoCidade.legado2026
          : resumoCidade.votos2026)
      : 0
    const labelMeta =
      cenarioVotos === 'promessa_lideranca'
        ? 'Promessa 2026'
        : cenarioVotos === 'legado_anterior'
          ? 'Expectativa 2026'
          : 'Aferido 2026'
    const percentualSobre2026 =
      votosMeta > 0 ? (votosPenetracao / votosMeta) * 100 : null
    const percentualSobreEleitores =
      eleitoresMunicipioAtivo && eleitoresMunicipioAtivo > 0
        ? (votosPenetracao / eleitoresMunicipioAtivo) * 100
        : null
    const percentualPrefeito =
      totalPrefeitoCidade > 0 ? (votosPrefeitoSelecionados / totalPrefeitoCidade) * 100 : null

    return [
      `Alcance (sem prefeito): ${votosPenetracao.toLocaleString('pt-BR')} votos`,
      `${formatarPercentual(percentualSobre2026)} de ${labelMeta}`,
      `${formatarPercentual(percentualSobreEleitores)} de Eleitores`,
      `Prefeito: ${votosPrefeitoSelecionados.toLocaleString('pt-BR')} (${formatarPercentual(percentualPrefeito)} do total Prefeito 2024)`,
    ].join(' | ')
  }

  const toggleFiltroPartido = (partido: string) => {
    const partidoNormalizado = normalizarPartidoLabel(partido)
    if (!partidoNormalizado || partidoNormalizado === '-') return
    setFiltroPartidoAtivo((prev) =>
      partidosIguais(prev, partidoNormalizado) ? null : partidoNormalizado,
    )
    setCurrentPage((prev) => ({
      ...prev,
      deputado_estadual: 1,
      deputado_federal: 1,
      prefeito_2024: 1,
      vereador_2024: 1,
      partido_2026: 1,
    }))
  }

  const getResumoFromMap = (
    cidadeAlvo: string
  ): { expectativaVotos: number; promessaVotos: number; expectativaLegadoVotos: number; votacaoFinal2022: number; liderancas: number } | null => {
    const normalized = normalizeCityName(cidadeAlvo)
    if (!normalized) return null

    const comVotosTse = (
      base: {
        expectativaVotos: number
        promessaVotos: number
        expectativaLegadoVotos: number
        votacaoFinal2022: number
        liderancas: number
      },
      cidadeKey: string,
    ) => {
      if (votosTse2022Total === null) return base
      if (Object.prototype.hasOwnProperty.call(votosTse2022PorCidade, cidadeKey)) {
        return { ...base, votacaoFinal2022: votosTse2022PorCidade[cidadeKey] ?? 0 }
      }
      let votosTse = 0
      let achouTse = false
      for (const [key, votos] of Object.entries(votosTse2022PorCidade)) {
        if (key.includes(cidadeKey) || cidadeKey.includes(key)) {
          votosTse += votos
          achouTse = true
        }
      }
      return { ...base, votacaoFinal2022: achouTse ? votosTse : 0 }
    }

    if (resumosCidadeMap[normalized]) {
      return comVotosTse(resumosCidadeMap[normalized], normalized)
    }

    const matches = Object.entries(resumosCidadeMap).filter(
      ([key]) => key.includes(normalized) || normalized.includes(key),
    )
    if (matches.length === 0) return null

    const fallback = matches.reduce(
      (acc, [, value]) => ({
        expectativaVotos: acc.expectativaVotos + value.expectativaVotos,
        promessaVotos: acc.promessaVotos + (value.promessaVotos || 0),
        expectativaLegadoVotos:
          acc.expectativaLegadoVotos + (value.expectativaLegadoVotos || 0),
        votacaoFinal2022: acc.votacaoFinal2022 + value.votacaoFinal2022,
        liderancas: acc.liderancas + value.liderancas,
      }),
      {
        expectativaVotos: 0,
        promessaVotos: 0,
        expectativaLegadoVotos: 0,
        votacaoFinal2022: 0,
        liderancas: 0,
      },
    )

    if (votosTse2022Total === null) return fallback

    let votosTse = 0
    let achouTse = false
    for (const [key, votos] of Object.entries(votosTse2022PorCidade)) {
      if (key.includes(normalized) || normalized.includes(key)) {
        votosTse += votos
        achouTse = true
      }
    }

    return {
      ...fallback,
      votacaoFinal2022: achouTse ? votosTse : 0,
    }
  }

  const montarResumoAgregado = (): ResumoCidade => {
    let eleitores = 0
    let votos2026 = 0
    let promessa2026 = 0
    let legado2026 = 0
    let votacaoFinal2022 = 0
    let liderancas = 0

    for (const nomeCidade of cidades) {
      const ele = getEleitoradoByCity(nomeCidade)
      if (ele != null) eleitores += ele
      const fromMap = getResumoFromMap(nomeCidade)
      if (!fromMap) continue
      votos2026 += fromMap.expectativaVotos
      promessa2026 += fromMap.promessaVotos
      legado2026 += fromMap.expectativaLegadoVotos
      votacaoFinal2022 += fromMap.votacaoFinal2022
      liderancas += fromMap.liderancas
    }

    return {
      eleitores: eleitores > 0 ? eleitores : null,
      votos2026,
      promessa2026,
      legado2026,
      votacaoFinal2022:
        votosTse2022Total !== null ? votosTse2022Total : votacaoFinal2022,
      liderancas,
      liderancasDetalhe: [],
    }
  }

  const buscarResumoCidadeDetalhe = async (cidadeAlvo: string): Promise<ResumoCidade> => {
    const eleitores = getEleitoradoByCity(cidadeAlvo)
    const vazio: ResumoCidade = {
      eleitores,
      votos2026: 0,
      promessa2026: 0,
      legado2026: 0,
      votacaoFinal2022: 0,
      liderancas: 0,
      liderancasDetalhe: [],
    }

    try {
      const res = await fetch('/api/territorio/expectativa-por-cidade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cidade: cidadeAlvo }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao buscar resumo da cidade')
      const cityKey = normalizeCityName(cidadeAlvo)
      const votosTse =
        votosTse2022Total !== null && cityKey
          ? (Object.prototype.hasOwnProperty.call(votosTse2022PorCidade, cityKey)
              ? (votosTse2022PorCidade[cityKey] ?? 0)
              : 0)
          : null
      if (cityKey) {
        setResumosCidadeMap((prev) => ({
          ...prev,
          [cityKey]: {
            expectativaVotos: Number(json.expectativaVotos || 0),
            promessaVotos: Number(json.promessaVotos || 0),
            expectativaLegadoVotos: Number(json.expectativaLegadoVotos || 0),
            votacaoFinal2022:
              votosTse !== null ? votosTse : Number(json.votacaoFinal2022 || 0),
            liderancas: Number(json.liderancas || 0),
          },
        }))
      }
      return {
        eleitores,
        votos2026: Number(json.expectativaVotos || 0),
        promessa2026: Number(json.promessaVotos || 0),
        legado2026: Number(json.expectativaLegadoVotos || 0),
        votacaoFinal2022:
          votosTse !== null ? votosTse : Number(json.votacaoFinal2022 || 0),
        liderancas: Number(json.liderancas || 0),
        liderancasDetalhe: Array.isArray(json.liderancasDetalhe)
          ? (json.liderancasDetalhe as LiderancaDetalheResponse[]).map((item) => ({
              nome: String(item.nome || ''),
              cargo: String(item.cargo || '-'),
              depEstadual: String(item.depEstadual || ''),
              projecaoVotos: Number(item.projecaoVotos || 0),
              projecaoAferida: Number(item.projecaoAferida || item.projecaoVotos || 0),
              projecaoPromessa: Number(item.projecaoPromessa || 0),
              projecaoLegado: Number(item.projecaoLegado || 0),
              emDialogo: Boolean(item.emDialogo),
            }))
          : [],
      }
    } catch {
      return vazio
    }
  }

  const carregarResumoCidade = async (cidadeAlvo: string): Promise<void> => {
    const requestId = ++resumoCidadeRequestRef.current
    const eleitores = getEleitoradoByCity(cidadeAlvo)
    const fromMap = getResumoFromMap(cidadeAlvo)
    if (fromMap) {
      setResumoCidade({
        eleitores,
        votos2026: fromMap.expectativaVotos,
        promessa2026: fromMap.promessaVotos || 0,
        legado2026: fromMap.expectativaLegadoVotos || 0,
        votacaoFinal2022: fromMap.votacaoFinal2022,
        liderancas: fromMap.liderancas,
        liderancasDetalhe: [],
      })
    }

    const resumo = await buscarResumoCidadeDetalhe(cidadeAlvo)
    if (requestId !== resumoCidadeRequestRef.current) return
    setResumoCidade(resumo)
  }

  const carregarPresidenteCamara = async (cidadeAlvo: string) => {
    try {
      const res = await fetch(`/api/resumo-eleicoes/presidente-camara?cidade=${encodeURIComponent(cidadeAlvo)}`)
      const json = await res.json()
      if (res.ok) {
        setPresidenteCamaraNome(json.presidente || null)
      } else {
        setPresidenteCamaraNome(null)
      }
    } catch {
      setPresidenteCamaraNome(null)
    }
  }

  const formatarDataPesquisa = (dataRaw: string): string => {
    const base = String(dataRaw || '')
    const normalizada = base.includes('T') ? base.split('T')[0] : base
    const partes = normalizada.split('-')
    if (partes.length === 3) return `${partes[2]}/${partes[1]}`
    return normalizada || '-'
  }

  const carregarPesquisaRecenteCidade = async (cidadeAlvo: string): Promise<void> => {
    const cityKey = normalizeCityName(cidadeAlvo)
    if (!cityKey) {
      setPesquisaRecenteCidade(null)
      return
    }

    if (!candidatoPadraoPesquisa) {
      setPesquisaRecenteCidade(null)
      return
    }

    const cidadeId = pesquisaCitiesMap[cityKey]
    if (!cidadeId) {
      setPesquisaRecenteCidade(null)
      return
    }

    try {
      const res = await fetch(`/api/pesquisa?cidade_id=${encodeURIComponent(cidadeId)}&limit=300`)
      const json = await res.json()
      if (!res.ok || !Array.isArray(json)) throw new Error('Erro ao buscar pesquisas da cidade')

      const candidatoNormalizado = normalizeText(candidatoPadraoPesquisa)
      const pollMaisRecente = json.find((poll: Record<string, unknown>) => {
        const candidato = normalizeText(String(poll.candidato_nome || ''))
        return candidato === candidatoNormalizado
      }) as Record<string, unknown> | undefined

      if (!pollMaisRecente) {
        setPesquisaRecenteCidade(null)
        return
      }

      setPesquisaRecenteCidade({
        intencao: Number(pollMaisRecente.intencao || 0),
        data: formatarDataPesquisa(String(pollMaisRecente.data || '')),
        instituto: String(pollMaisRecente.instituto || 'Não informado'),
      })
    } catch {
      setPesquisaRecenteCidade(null)
    }
  }

  const carregarSimulacaoCidade = async (cidadeAlvo: string): Promise<void> => {
    if (!cidadeAlvo) {
      setSimulacaoMapeamento({})
      return
    }

    setLoadingSimulacao(true)
    try {
      const res = await fetch(`/api/resumo-eleicoes/simulacao-vereadores?cidade=${encodeURIComponent(cidadeAlvo)}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao carregar simulação')
      setSimulacaoMapeamento(sanitizarMapeamentoSimulacao(json.mapeamento))
    } catch {
      setSimulacaoMapeamento({})
    } finally {
      setLoadingSimulacao(false)
    }
  }

  const prepararFiltroDemandas = async (): Promise<void> => {
    if (!cidade) return
    setShowDemandsLeaderSelector(true)
    setLoadingDemandasLiderancas(true)
    setLiderancasDemandasInicializadas(false)
    try {
      if (!resumoCidade || resumoCidade.liderancasDetalhe.length === 0) {
        await carregarResumoCidade(cidade)
      }
    } finally {
      setLoadingDemandasLiderancas(false)
    }
  }

  const toggleLiderancaDemanda = (nome: string) => {
    setSelectedDemandasLiderancas((prev) =>
      prev.includes(nome) ? prev.filter((item) => item !== nome) : [...prev, nome]
    )
  }

  const selecionarTodasLiderancasDemanda = () => {
    setSelectedDemandasLiderancas(liderancasDisponiveisDemandas)
  }

  const limparLiderancasDemanda = () => {
    setSelectedDemandasLiderancas([])
  }

  const abrirModalDemandasFiltrado = (
    nomesOpcional?: string[],
    opts?: { voltarParaLiderancas?: string | null },
  ) => {
    const lista = nomesOpcional ?? selectedDemandasLiderancas
    if (lista.length === 0) return
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('territorio_demands_liderancas', JSON.stringify(lista))
    }
    setCidadeVoltarDemandasParaLiderancas(opts?.voltarParaLiderancas ?? null)
    setShowDemandsLeaderSelector(false)
    setShowCityDemands(true)
  }

  const confirmarDemandasTodasLiderancas = async (): Promise<void> => {
    const lista = liderancasDisponiveisDemandas
    if (lista.length === 0) return
    abrirModalDemandasFiltrado(lista)
  }

  const confirmarDemandasComLiderancasNomes = async (nomes: string[]): Promise<void> => {
    const validos = nomes.filter((n) => liderancasDisponiveisDemandas.includes(n))
    if (validos.length === 0) return
    abrirModalDemandasFiltrado(validos)
  }

  const painelResumoCardsVisivel =
    buscaIniciada && !loadingDados && dados.length > 0 && resumoCidade !== null

  const abrirLiderancasCidade = async (
    nomeCidade: string,
    prefill?: LiderancaFormPrefill | null,
  ) => {
    setPrefillLiderancaModal(prefill ?? null)
    setCidadeLiderancasModal(nomeCidade)
    setShowLiderancasModal(true)
  }

  const abrirDetalhesLiderancasDoCard = () => {
    const alvo = visaoTodasCidades ? cidadeFiltroLista : cidade
    if (!alvo || alvo === RESUMO_TODAS_CIDADES) return
    void abrirLiderancasCidade(alvo)
  }

  const abrirDetalhesPesquisasDoCard = () => {
    setShowPesquisaHistoricoModal(true)
  }

  const fecharModalLiderancas = () => {
    setShowLiderancasModal(false)
    setCidadeLiderancasModal(null)
    setPrefillLiderancaModal(null)
  }

  const cargoLiderancaPorTabela = (table: TableKey, situacao?: string): string => {
    if (table === 'vereador_2024') {
      if (/suplente/i.test(String(situacao || ''))) return 'Suplente de Vereador'
      return 'Vereador'
    }
    if (table === 'prefeito_2024') return 'Prefeito'
    if (table === 'deputado_estadual') return 'Deputado Estadual'
    if (table === 'deputado_federal') return 'Deputado Federal'
    return 'Liderança'
  }

  const abrirMenuIncluirLideranca = (
    event: ReactMouseEvent,
    opts: {
      table: TableKey
      nome: string
      situacao?: string
      votos: number
    },
  ) => {
    event.preventDefault()
    event.stopPropagation()
    const alvo = municipioAtivo || (cidade && cidade !== RESUMO_TODAS_CIDADES ? cidade : null)
    if (!alvo) {
      setFeedbackMarcacao('Selecione uma cidade antes de incluir a liderança.')
      setMostrarFeedbackMarcacao(true)
      return
    }
    const nome = String(opts.nome || '').trim()
    if (!nome) return
    setMenuIncluirLideranca({
      x: Math.min(event.clientX, typeof window !== 'undefined' ? window.innerWidth - 200 : event.clientX),
      y: Math.min(event.clientY, typeof window !== 'undefined' ? window.innerHeight - 56 : event.clientY),
      prefill: {
        nome,
        cargo: cargoLiderancaPorTabela(opts.table, opts.situacao),
        liderancaAtual: 'SIM',
        expectativaLegado: opts.votos,
        expectativaAferida: 0,
        promessa: 0,
      },
    })
  }

  const confirmarIncluirComoLideranca = () => {
    if (!menuIncluirLideranca) return
    const alvo = municipioAtivo || (cidade && cidade !== RESUMO_TODAS_CIDADES ? cidade : null)
    const prefill = menuIncluirLideranca.prefill
    setMenuIncluirLideranca(null)
    if (!alvo) return
    void abrirLiderancasCidade(alvo, prefill)
  }

  const afterLiderancasCrudChanged = async () => {
    const alvo = cidadeLiderancasModal
    if (!alvo) return
    const resumo = await buscarResumoCidadeDetalhe(alvo)
    setResumoCidade(resumo)
    const cityKey = normalizeCityName(alvo)
    if (cityKey) {
      setResumosCidadeMap((prev) => ({
        ...prev,
        [cityKey]: {
          expectativaVotos: resumo.votos2026,
          promessaVotos: resumo.promessa2026,
          expectativaLegadoVotos: resumo.legado2026,
          votacaoFinal2022: resumo.votacaoFinal2022,
          liderancas: resumo.liderancas,
        },
      }))
    }
  }

  const fecharModalPesquisas = () => {
    setShowPesquisaHistoricoModal(false)
  }

  const fecharModalDemandasCidade = () => {
    setShowCityDemands(false)
  }

  const fecharSeletorDemandas = () => {
    setShowDemandsLeaderSelector(false)
    setLoadingDemandasLiderancas(false)
    setSelectedDemandasLiderancas([])
    setLiderancasDemandasInicializadas(false)
  }

  const salvarSimulacaoCidade = async (): Promise<void> => {
    if (!cidade) return
    setSavingSimulacao(true)
    try {
      const res = await fetch('/api/resumo-eleicoes/simulacao-vereadores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cidade,
          mapeamento: sanitizarMapeamentoSimulacao(simulacaoMapeamento),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao salvar simulação')
      setSimulacaoMapeamento(sanitizarMapeamentoSimulacao(json.mapeamento))
      setFeedbackMarcacao('Simulação de vereadores salva com sucesso.')
      setMostrarFeedbackMarcacao(true)
    } catch {
      setFeedbackMarcacao('Não foi possível salvar a simulação agora.')
      setMostrarFeedbackMarcacao(true)
    } finally {
      setSavingSimulacao(false)
    }
  }

  const definirPresidenteCamara = async (vereadorNome: string) => {
    if (!cidade || savingPresidente) return

    const anterior = presidenteCamaraNome
    const nomeNormalizado = vereadorNome.trim()
    setPresidenteCamaraNome(nomeNormalizado)
    setSavingPresidente(true)
    try {
      const res = await fetch('/api/resumo-eleicoes/presidente-camara', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cidade,
          vereadorNome: nomeNormalizado,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao salvar presidente da câmara')
      setPresidenteCamaraNome(json.presidente || nomeNormalizado)
    } catch {
      setPresidenteCamaraNome(anterior)
    } finally {
      setSavingPresidente(false)
    }
  }

  useEffect(() => {
    const retornoDaPesquisa = searchParams.get('returnFromPesquisa') === '1'
    if (!retornoDaPesquisa || typeof window === 'undefined') return

    try {
      const raw = sessionStorage.getItem(RESUMO_STATE_SESSION_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as ResumoEleicoesSnapshot
      if (!parsed) return

      setCidade(parsed.cidade || '')
      setCidades(Array.isArray(parsed.cidades) ? parsed.cidades : [])
      setDados(Array.isArray(parsed.dados) ? parsed.dados : [])
      setBuscaIniciada(Boolean(parsed.buscaIniciada))
      setPresidenteCamaraNome(parsed.presidenteCamaraNome || null)
      setFiltroPartidoAtivo(parsed.filtroPartidoAtivo || null)
      const cidadeRestaurada = String(parsed.cidade || '').trim()
      const eleitoresRestaurados =
        cidadeRestaurada && cidadeRestaurada !== RESUMO_TODAS_CIDADES
          ? getEleitoradoByCity(cidadeRestaurada)
          : parsed.resumoCidade?.eleitores ?? null
      setResumoCidade(
        parsed.resumoCidade
          ? {
              ...parsed.resumoCidade,
              eleitores: eleitoresRestaurados,
              legado2026: Number(parsed.resumoCidade.legado2026 || 0),
              liderancasDetalhe: Array.isArray(parsed.resumoCidade.liderancasDetalhe)
                ? parsed.resumoCidade.liderancasDetalhe.map((item) => ({
                    ...item,
                    projecaoLegado: Number(item.projecaoLegado || 0),
                    emDialogo: Boolean(item.emDialogo),
                  }))
                : [],
            }
          : null
      )
      setResumosCidadeMap(parsed.resumosCidadeMap || {})
      setPesquisaRecenteCidade(parsed.pesquisaRecenteCidade || null)
      setPesquisaCitiesMap(parsed.pesquisaCitiesMap || {})
      setCandidatoPadraoPesquisa(parsed.candidatoPadraoPesquisa || '')
      setCenarioVotos('legado_anterior')
      setSimulacaoMapeamento(sanitizarMapeamentoSimulacao(parsed.simulacaoMapeamento))
      setLoadingCidades(false)
      setRestaurouEstadoRetorno(true)
    } catch {
      // Se falhar a restauração, segue fluxo padrão.
    }
  }, [searchParams])

  useEffect(() => {
    if (!showDemandsLeaderSelector || loadingDemandasLiderancas || liderancasDemandasInicializadas) return
    setSelectedDemandasLiderancas(liderancasDisponiveisDemandas)
    setLiderancasDemandasInicializadas(true)
  }, [
    showDemandsLeaderSelector,
    loadingDemandasLiderancas,
    liderancasDemandasInicializadas,
    liderancasDisponiveisDemandas,
  ])

  useEffect(() => {
    if (restaurouEstadoRetorno && cidades.length > 0) return
    let mounted = true

    const hydrateCitiesFromCache = (): boolean => {
      if (typeof window === 'undefined') return false
      try {
        const raw = localStorage.getItem(RESUMO_CIDADES_CACHE_KEY)
        if (!raw) return false
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return false
        const cidadesCache = parsed
          .map((item) => String(item || '').trim())
          .filter((item) => item.length > 0)
        if (cidadesCache.length === 0) return false
        setCidades(cidadesCache)
        setLoadingCidades(false)
        return true
      } catch {
        return false
      }
    }

    const loadCities = async () => {
      const loadedFromCache = hydrateCitiesFromCache()
      if (loadedFromCache) return
      setLoadingCidades(true)
      try {
        const res = await fetch('/api/resumo-eleicoes')
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || 'Erro ao carregar municípios')
        if (!mounted) return
        const cidadesApi = Array.isArray(json.cidades)
          ? json.cidades
              .map((item: unknown) => String(item || '').trim())
              .filter((item: string) => item.length > 0)
          : []
        setCidades(cidadesApi)
        if (typeof window !== 'undefined' && cidadesApi.length > 0) {
          localStorage.setItem(RESUMO_CIDADES_CACHE_KEY, JSON.stringify(cidadesApi))
        }
      } catch (e) {
        if (!mounted) return
        setError(e instanceof Error ? e.message : 'Erro ao carregar municípios')
      } finally {
        if (mounted) setLoadingCidades(false)
      }
    }

    loadCities()
    return () => {
      mounted = false
    }
  }, [restaurouEstadoRetorno, cidades.length])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const candidatoSalvo = localStorage.getItem('candidatoPadraoPesquisa') || ''
    setCandidatoPadraoPesquisa(candidatoSalvo)
  }, [])

  useEffect(() => {
    let active = true

    const preloadPesquisaCities = async () => {
      try {
        const res = await fetch('/api/campo/cities')
        const json = await res.json()
        if (!res.ok || !Array.isArray(json) || !active) return

        const nextMap: PesquisaCitiesMap = {}
        json.forEach((city: { id?: string; name?: string }) => {
          if (!city?.id || !city?.name) return
          nextMap[normalizeCityName(city.name)] = city.id
        })
        setPesquisaCitiesMap(nextMap)
      } catch {
        // fallback silencioso
      }
    }

    preloadPesquisaCities()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (cidades.length === 0) return
    let active = true

    const preloadResumos = async () => {
      try {
        const res = await fetch('/api/territorio/expectativa-por-cidade')
        const json = await res.json()
        if (!res.ok || !active) return
        const summaries = (json.summaries || {}) as ResumosCidadeMap
        if (Object.keys(summaries).length > 0) {
          setResumosCidadeMap(summaries)
        }
      } catch {
        // fallback silencioso: o POST por cidade continua funcionando
      }
    }

    preloadResumos()
    return () => {
      active = false
    }
  }, [cidades.length])

  useEffect(() => {
    let active = true

    const preloadVotosTse2022 = async () => {
      try {
        const result = await fetchJadyelFederal2022VotosPorMunicipioPI()
        if (!active || !result) return
        const mapa: Record<string, number> = {}
        for (const [key, votos] of result.mapaNormalizado.entries()) {
          mapa[key] = votos
        }
        setVotosTse2022PorCidade(mapa)
        setVotosTse2022Total(result.totalVotos)
      } catch {
        // mantém fallback da planilha/DB até o TSE carregar
      }
    }

    const preloadVotosTse2026 = async () => {
      try {
        const result = await fetchJadyelFederal2026VotosPorMunicipioPI()
        if (!active || !result) return
        setVotosTse2026PorCidade(Object.fromEntries(result.mapaNormalizado))
        setVotosTse2026Total(result.totalVotos)
      } catch {
        // sem resultado 2026 o card mostra "—"
      }
    }

    void preloadVotosTse2022()
    const preloadHistoricoCandidatos2026 = async () => {
      try {
        const chaves = await fetchCandidatos2026ComHistorico()
        if (active && chaves) setCandidatos2026ComHistorico(chaves)
      } catch {
        // sem o histórico do estado a lista de estreantes fica vazia
      }
    }

    void preloadVotosTse2026()
    void preloadHistoricoCandidatos2026()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (votosTse2022Total === null || !buscaIniciada) return

    if (visaoTodasCidades && !cidadeFiltroLista) {
      setResumoCidade((prev) => {
        if (!prev) return prev
        if (prev.votacaoFinal2022 === votosTse2022Total) return prev
        return { ...prev, votacaoFinal2022: votosTse2022Total }
      })
      return
    }

    const alvo = municipioAtivo
    if (!alvo) return
    const votos = votosNoMapaMunicipio(votosTse2022PorCidade, alvo)
    setResumoCidade((prev) => {
      if (!prev || prev.votacaoFinal2022 === votos) return prev
      return { ...prev, votacaoFinal2022: votos }
    })
  }, [
    votosTse2022Total,
    votosTse2022PorCidade,
    buscaIniciada,
    visaoTodasCidades,
    cidadeFiltroLista,
    municipioAtivo,
  ])

  const syncCidadeHub = useCallback(
    (novaCidade: string, opts?: { buscaIniciada?: boolean }) => {
      const limpa = String(novaCidade || '').trim()
      const cidadeUrl = limpa && limpa !== RESUMO_TODAS_CIDADES ? limpa : ''

      persistResumoEleicoesCidade(limpa || null, {
        ...(opts?.buscaIniciada !== undefined ? { buscaIniciada: opts.buscaIniciada } : {}),
      })

      const params = new URLSearchParams(searchParams.toString())
      if (cidadeUrl) params.set('cidade', cidadeUrl)
      else params.delete('cidade')

      const qs = params.toString()
      const next = qs ? `/dashboard/resumo-eleicoes?${qs}` : '/dashboard/resumo-eleicoes'
      const currentQs = searchParams.toString()
      const current = currentQs
        ? `/dashboard/resumo-eleicoes?${currentQs}`
        : '/dashboard/resumo-eleicoes'
      if (next !== current) {
        router.replace(next, { scroll: false })
      }
    },
    [router, searchParams],
  )

  useEffect(() => {
    if (cidades.length === 0) return
    const cidadeParam = searchParams.get('cidade')?.trim()
    const persistida = readResumoEleicoesHubPersist().cidade?.trim()
    const alvo = cidadeParam || persistida
    if (!alvo) return

    if (alvo === RESUMO_TODAS_CIDADES) {
      setCidade(RESUMO_TODAS_CIDADES)
      return
    }

    const cidadeNormalizada = normalizeCityName(alvo)
    const encontrada = cidades.find((item) => normalizeCityName(item) === cidadeNormalizada)
    if (encontrada) {
      setCidade(encontrada)
    }
  }, [cidades, searchParams])

  useEffect(() => {
    if (autoBuscaPersistRef.current) return
    if (cidades.length === 0 || restaurouEstadoRetorno) return
    if (searchParams.get('jarvisBuscar') === '1') return
    if (searchParams.get('returnFromPesquisa') === '1') return

    const persist = readResumoEleicoesHubPersist()
    if (!persist.buscaIniciada) return

    const cidadeParam = searchParams.get('cidade')?.trim()
    const alvoRaw = cidadeParam || persist.cidade?.trim()
    if (!alvoRaw) return

    autoBuscaPersistRef.current = true

    if (alvoRaw === RESUMO_TODAS_CIDADES) {
      void buscarDadosTodasCidades()
      return
    }

    const encontrada = cidades.find(
      (item) => normalizeCityName(item) === normalizeCityName(alvoRaw),
    )
    if (encontrada) {
      void buscarDadosParaCidade(encontrada)
    }
    // Funções de busca são recriadas a cada render; dispara só uma vez via ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cidades, restaurouEstadoRetorno, searchParams])

  useEffect(() => {
    if (!buscaIniciada || dados.length === 0) return
    if (Object.keys(pesquisaCitiesMap).length === 0) return
    const alvoPesquisa =
      visaoTodasCidades ? cidadeFiltroLista : cidade && cidade !== RESUMO_TODAS_CIDADES ? cidade : null
    if (!alvoPesquisa) {
      if (visaoTodasCidades && !cidadeFiltroLista) setPesquisaRecenteCidade(null)
      return
    }
    void carregarPesquisaRecenteCidade(alvoPesquisa)
  }, [
    buscaIniciada,
    cidade,
    cidadeFiltroLista,
    visaoTodasCidades,
    dados.length,
    pesquisaCitiesMap,
    candidatoPadraoPesquisa,
  ])

  const limparFiltroCidadeLista = () => {
    setCidadeFiltroLista(null)
    setDadosCidadeFiltro([])
    setLoadingCidadeFiltro(false)
    setSelectedVotes(EMPTY_SELECTIONS)
    setPresidenteCamaraNome(null)
    setPesquisaRecenteCidade(null)
    setCandidatoDistribuicao(null)
    setFiltroPartidoAtivo(null)
    if (visaoTodasCidades && buscaIniciada) {
      setResumoCidade(montarResumoAgregado())
    }
  }

  const buscarDadosParaCidade = async (nomeCidade: string) => {
    const alvo = String(nomeCidade || '').trim()
    if (!alvo || alvo === RESUMO_TODAS_CIDADES) return
    setCidadeFiltroLista(null)
    setDadosCidadeFiltro([])
    setCidade(alvo)
    syncCidadeHub(alvo, { buscaIniciada: true })
    setBuscaIniciada(true)
    setLoadingDados(true)
    setError(null)
    setDados([])
    setSelectedVotes(EMPTY_SELECTIONS)
    setPresidenteCamaraNome(null)
    setFiltroPartidoAtivo(null)
    setResumoCidade(null)
    setShowLiderancasModal(false)
    setCidadeLiderancasModal(null)
    setPrefillLiderancaModal(null)
    setFeedbackMarcacao(null)
    setMostrarFeedbackMarcacao(false)
    setPesquisaRecenteCidade(null)
    setCurrentPage({
      deputado_estadual: 1,
      deputado_federal: 1,
      prefeito_2024: 1,
      vereador_2024: 1,
      partido_2026: 1,
    })

    try {
      const res = await fetch(`/api/resumo-eleicoes?cidade=${encodeURIComponent(alvo)}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao buscar resultados')
      setDados(Array.isArray(json.resultados) ? json.resultados : [])
      await carregarPresidenteCamara(alvo)
      void carregarResumoCidade(alvo)
      void carregarPesquisaRecenteCidade(alvo)
      void carregarSimulacaoCidade(alvo)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao buscar resultados')
    } finally {
      setLoadingDados(false)
    }
  }

  const buscarDadosTodasCidades = async () => {
    setCidadeFiltroLista(null)
    setDadosCidadeFiltro([])
    setCidade(RESUMO_TODAS_CIDADES)
    syncCidadeHub(RESUMO_TODAS_CIDADES, { buscaIniciada: true })
    setBuscaIniciada(true)
    setLoadingDados(true)
    setError(null)
    setDados([])
    setSelectedVotes(EMPTY_SELECTIONS)
    setPresidenteCamaraNome(null)
    setFiltroPartidoAtivo(null)
    setShowLiderancasModal(false)
    setCidadeLiderancasModal(null)
    setPrefillLiderancaModal(null)
    setFeedbackMarcacao(null)
    setMostrarFeedbackMarcacao(false)
    setPesquisaRecenteCidade(null)
    setCandidatoDistribuicao(null)
    setCurrentPage({
      deputado_estadual: 1,
      deputado_federal: 1,
      prefeito_2024: 1,
      vereador_2024: 1,
      partido_2026: 1,
    })

    try {
      const res = await fetch('/api/resumo-eleicoes?aggregado=true')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao buscar resultados agregados')
      setDados(Array.isArray(json.resultados) ? json.resultados : [])
      setResumoCidade(montarResumoAgregado())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao buscar resultados agregados')
      setResumoCidade(null)
    } finally {
      setLoadingDados(false)
    }
  }

  const buscarDados = async () => {
    if (!cidade) return
    if (cidade === RESUMO_TODAS_CIDADES) {
      await buscarDadosTodasCidades()
      return
    }
    await buscarDadosParaCidade(cidade)
  }

  const selecionarCidadeDaLista = async (nomeCidade: string) => {
    if (!visaoTodasCidades || !buscaIniciada) return

    if (cidadeFiltroLista === nomeCidade) {
      limparFiltroCidadeLista()
      return
    }

    setCidadeFiltroLista(nomeCidade)
    setDadosCidadeFiltro([])
    setLoadingCidadeFiltro(true)
    setError(null)
    setSelectedVotes(EMPTY_SELECTIONS)
    setCandidatoDistribuicao(null)
    setCurrentPage({
      deputado_estadual: 1,
      deputado_federal: 1,
      prefeito_2024: 1,
      vereador_2024: 1,
      partido_2026: 1,
    })

    try {
      const res = await fetch(`/api/resumo-eleicoes?cidade=${encodeURIComponent(nomeCidade)}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Erro ao buscar resultados da cidade')
      setDadosCidadeFiltro(Array.isArray(json.resultados) ? json.resultados : [])
      await carregarPresidenteCamara(nomeCidade)
      void carregarResumoCidade(nomeCidade)
      void carregarPesquisaRecenteCidade(nomeCidade)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao buscar resultados da cidade')
      setDadosCidadeFiltro([])
    } finally {
      setLoadingCidadeFiltro(false)
    }
  }

  useEffect(() => {
    if (cidades.length === 0) return

    const jarvisBuscar = searchParams.get('jarvisBuscar') === '1'
    const pending = consumeJarvisResumoPendingBusca()
    const cidadeParam = searchParams.get('cidade')?.trim()

    const alvo =
      (pending?.cidade &&
        cidades.find((c) => normalizeCityName(c) === normalizeCityName(pending.cidade))) ||
      (cidadeParam &&
        (cidades.find((c) => normalizeCityName(c) === normalizeCityName(cidadeParam)) || cidadeParam)) ||
      pending?.cidade ||
      cidadeParam

    if (!alvo) return
    if (!jarvisBuscar && !pending) return

    void buscarDadosParaCidade(alvo)
  }, [cidades, searchParams])

  const dadosFiltradosPorPartido = useMemo(() => {
    if (!filtroPartidoAtivo) return dadosAtivos
    return dadosAtivos.filter((item) => partidosIguais(item.partido, filtroPartidoAtivo))
  }, [dadosAtivos, filtroPartidoAtivo])

  const chaveTabelasResultado = `${cidadeFiltroLista ?? cidade}|${filtroPartidoAtivo ?? 'todos'}|${dadosAtivos.length}`

  const deputadoEstadual2026 = useMemo(
    () =>
      dadosFiltradosPorPartido
        .filter((item) => includesNormalized(item.cargo, 'estadual') && item.anoEleicao === '2026')
        .sort((a, b) => parseVotos(b.quantidadeVotosNominais) - parseVotos(a.quantidadeVotosNominais)),
    [dadosFiltradosPorPartido]
  )

  const deputadoFederal2026 = useMemo(
    () =>
      dadosFiltradosPorPartido
        .filter((item) => includesNormalized(item.cargo, 'federal') && item.anoEleicao === '2026')
        .sort((a, b) => parseVotos(b.quantidadeVotosNominais) - parseVotos(a.quantidadeVotosNominais)),
    [dadosFiltradosPorPartido]
  )

  const prefeito2024 = useMemo(
    () =>
      dadosFiltradosPorPartido
        .filter((item) => includesNormalized(item.cargo, 'prefeito') && item.anoEleicao === '2024')
        .sort((a, b) => parseVotos(b.quantidadeVotosNominais) - parseVotos(a.quantidadeVotosNominais)),
    [dadosFiltradosPorPartido]
  )

  const vereador2024 = useMemo(
    () =>
      dadosFiltradosPorPartido
        .filter((item) => includesNormalized(item.cargo, 'vereador') && item.anoEleicao === '2024')
        .sort((a, b) => parseVotos(b.quantidadeVotosNominais) - parseVotos(a.quantidadeVotosNominais)),
    [dadosFiltradosPorPartido]
  )

  // Base completa da cidade para simulação (não depende do filtro de partido)
  const vereador2024Completo = useMemo(
    () =>
      dadosAtivos
        .filter((item) => includesNormalized(item.cargo, 'vereador') && item.anoEleicao === '2024')
        .sort((a, b) => parseVotos(b.quantidadeVotosNominais) - parseVotos(a.quantidadeVotosNominais)),
    [dadosAtivos]
  )

  const movimentosMunicipio = useMemo<MovimentosCandidatos | null>(
    () =>
      municipioAtivo
        ? movimentosCandidatos(dadosAtivos, { jaDisputaramNoEstado: candidatos2026ComHistorico })
        : null,
    [municipioAtivo, dadosAtivos, candidatos2026ComHistorico],
  )

  const partidoQuadro = useMemo<PartidoResumo[]>(() => {
    const grouped = new Map<string, PartidoResumo>()

    for (const item of dadosAtivos) {
      const cargo = item.cargo
      const entra =
        anoPartido === '2026'
          ? item.anoEleicao === '2026' && includesNormalized(cargo, 'deputado')
          : item.anoEleicao === '2024' &&
            (includesNormalized(cargo, 'vereador') ||
              (includesNormalized(cargo, 'prefeito') && !includesNormalized(cargo, 'vice')))
      if (!entra) continue
      const key = item.partido || '-'
      const current = grouped.get(key) || { partido: key, votos: 0, eleitos: 0 }
      current.votos += parseVotos(item.quantidadeVotosNominais)
      if (isSituacaoEleito(item.situacao)) {
        current.eleitos += 1
      }
      grouped.set(key, current)
    }

    return Array.from(grouped.values()).sort((a, b) => b.votos - a.votos)
  }, [dadosAtivos, anoPartido])

  const linhasCidadesResumo = useMemo((): ResumoEleicoesCidadeLinha[] => {
    if (!visaoTodasCidades) return []

    return cidades
      .map((nome) => {
        const fromMap = getResumoFromMap(nome)
        if (!fromMap) return null
        const expectativa2026 =
          cenarioVotos === 'promessa_lideranca'
            ? fromMap.promessaVotos
            : cenarioVotos === 'legado_anterior'
              ? fromMap.expectativaLegadoVotos
              : fromMap.expectativaVotos
        const votacao2022 =
          votosTse2022Total === null ? null : fromMap.votacaoFinal2022
        const eleitores = getEleitoradoByCity(nome)
        const percentualExpectativaEleitorado =
          eleitores !== null && eleitores > 0 ? (expectativa2026 / eleitores) * 100 : null
        return {
          nome,
          eleitores,
          votacao2022,
          votacao2026:
            votosTse2026Total === null ? null : votosNoMapaMunicipio(votosTse2026PorCidade, nome),
          liderancas: fromMap.liderancas,
          expectativa2026,
          percentualExpectativaEleitorado,
          variacao: votacao2022 === null ? null : expectativa2026 - votacao2022,
        }
      })
      .filter((row): row is ResumoEleicoesCidadeLinha => row != null)
  }, [
    visaoTodasCidades,
    cidades,
    resumosCidadeMap,
    cenarioVotos,
    votosTse2022PorCidade,
    votosTse2022Total,
    votosTse2026PorCidade,
    votosTse2026Total,
  ])

  useEffect(() => {
    if (!visaoTodasCidades || !buscaIniciada) return
    if (cidadeFiltroLista) {
      const fromMap = getResumoFromMap(cidadeFiltroLista)
      if (!fromMap) return
      const eleitores = getEleitoradoByCity(cidadeFiltroLista)
      setResumoCidade((prev) => ({
        eleitores,
        votos2026: fromMap.expectativaVotos,
        promessa2026: fromMap.promessaVotos || 0,
        legado2026: fromMap.expectativaLegadoVotos || 0,
        votacaoFinal2022: fromMap.votacaoFinal2022,
        liderancas: fromMap.liderancas,
        liderancasDetalhe: prev?.liderancasDetalhe ?? [],
      }))
      return
    }
    setResumoCidade(montarResumoAgregado())
  }, [cenarioVotos, visaoTodasCidades, buscaIniciada, cidades, resumosCidadeMap, cidadeFiltroLista])

  const rankingSimulacaoFederal = useMemo(() => {
    const mapaFederal = new Map<string, { nome: string; votosEstimados: number; vereadores: number }>()

    vereador2024Completo.forEach((vereador) => {
      const vereadorKey = vereadorSimulacaoKey(vereador)
      const entry = simulacaoMapeamento[vereadorKey]
      const federalNome = limparNomeSimulacaoFederal(entry?.federal || '')
      if (!federalNome) return
      const federalKey = normalizeText(federalNome)
      if (!federalKey) return

      const votosBase = parseVotos(vereador.quantidadeVotosNominais)
      const votosVereador = entry?.expec2026 != null ? entry.expec2026 : votosBase
      const atual = mapaFederal.get(federalKey) || {
        nome: federalNome,
        votosEstimados: 0,
        vereadores: 0,
      }
      atual.votosEstimados += votosVereador
      atual.vereadores += 1
      mapaFederal.set(federalKey, atual)
    })

    return Array.from(mapaFederal.values()).sort(
      (a, b) => b.votosEstimados - a.votosEstimados || a.nome.localeCompare(b.nome, 'pt-BR')
    )
  }, [simulacaoMapeamento, vereador2024Completo])

  const depEstadualLiderancaCidade = useMemo(
    () => resolverDepEstadualLiderancaCidade(resumoCidade?.liderancasDetalhe ?? []),
    [resumoCidade?.liderancasDetalhe],
  )

  const scoreCorrespondencia = (nomeCandidato: string, alvo: string): number => {
    const candidato = normalizeText(nomeCandidato)
    if (!candidato) return 0

    const aliases = extrairAliases(alvo)
    let melhorScore = 0

    for (const alias of aliases) {
      const aliasNorm = normalizeText(alias)
      if (!aliasNorm) continue

      if (candidato === aliasNorm) {
        melhorScore = Math.max(melhorScore, 100)
        continue
      }

      const tokensAlias = tokensSignificativos(aliasNorm)
      const primeiroToken = tokensAlias[0]

      if (tokensAlias.length >= 2 && tokensAlias.every((token) => candidato.includes(token))) {
        melhorScore = Math.max(melhorScore, 90)
        continue
      }

      if (primeiroToken && candidato.includes(primeiroToken)) {
        melhorScore = Math.max(melhorScore, 75)
        continue
      }
    }

    return melhorScore
  }

  const selecionarMelhorCandidato = (
    itens: ResultadoEleicao[],
    alvos: string[]
  ): ResultadoEleicao | null => {
    let melhor: ResultadoEleicao | null = null
    let melhorScore = 0

    for (const item of itens) {
      let scoreItem = 0
      for (const alvo of alvos) {
        scoreItem = Math.max(scoreItem, scoreCorrespondencia(item.nomeUrnaCandidato, alvo))
      }
      if (scoreItem > melhorScore) {
        melhorScore = scoreItem
        melhor = item
      }
    }

    // corte mínimo para evitar match fraco/genérico por sobrenome
    return melhorScore >= 75 ? melhor : null
  }

  const tabelasPorCargo = (cargo: string): Array<'deputado_estadual' | 'prefeito_2024' | 'vereador_2024'> => {
    const cargoNormalizado = normalizeText(cargo)
    const tabelas: Array<'deputado_estadual' | 'prefeito_2024' | 'vereador_2024'> = []
    if (cargoNormalizado.includes('vereador')) tabelas.push('vereador_2024')
    if (cargoNormalizado.includes('prefeito')) tabelas.push('prefeito_2024')
    if (cargoNormalizado.includes('deputado estadual') || cargoNormalizado.includes('dep estadual')) {
      tabelas.push('deputado_estadual')
    }
    return tabelas
  }

  const extrairNomeDoCargo = (cargoTexto: string, padrao: RegExp): string | null => {
    const match = cargoTexto.match(padrao)
    const nome = match?.[1]?.trim()
    return nome ? nome : null
  }

  const obterAlvosPorTabela = (lideranca: { nome: string; cargo: string; depEstadual?: string }) => {
    const cargoBruto = String(lideranca.cargo || '')
    const tabelasAlvo = tabelasPorCargo(cargoBruto)
    const alvos: Record<'deputado_estadual' | 'prefeito_2024' | 'vereador_2024', string[]> = {
      deputado_estadual: [],
      prefeito_2024: [],
      vereador_2024: [],
    }

    const depColuna = String(lideranca.depEstadual || '').trim()
    if (depColuna) alvos.deputado_estadual.push(depColuna)

    const depNome = extrairNomeDoCargo(
      cargoBruto,
      /(?:dep\.?\s*estadual|deputad[oa]\s*estadual)\s*:?\s*([^|;·]+?)(?=\s{2,}|[|;·]|$)/i
    )
    const prefNome = extrairNomeDoCargo(
      cargoBruto,
      /(?:prefeit[oa])\s*:?\s*([^|;·]+?)(?=\s{2,}|[|;·]|$)/i
    )
    const verNome = extrairNomeDoCargo(
      cargoBruto,
      /(?:vereador(?:a)?)\s*:?\s*([^|;·]+?)(?=\s{2,}|[|;·]|$)/i
    )

    if (depNome) alvos.deputado_estadual.push(depNome)
    if (prefNome) alvos.prefeito_2024.push(prefNome)
    if (verNome) alvos.vereador_2024.push(verNome)

    // Fallback: quando o cargo indica a tabela, mas não trouxe nome explícito.
    if (tabelasAlvo.includes('deputado_estadual') && alvos.deputado_estadual.length === 0) {
      alvos.deputado_estadual.push(lideranca.nome)
    }
    if (tabelasAlvo.includes('prefeito_2024') && alvos.prefeito_2024.length === 0) {
      alvos.prefeito_2024.push(lideranca.nome)
    }
    if (tabelasAlvo.includes('vereador_2024') && alvos.vereador_2024.length === 0) {
      alvos.vereador_2024.push(lideranca.nome)
    }

    return { tabelasAlvo, alvos }
  }

  const selecionarLiderancaNasTabelas = (lideranca: { nome: string; cargo: string }) => {
    const { tabelasAlvo, alvos } = obterAlvosPorTabela(lideranca)
    if (tabelasAlvo.length === 0) {
      setFeedbackMarcacao(`"${lideranca.nome}": cargo sem correspondência com as tabelas eleitorais.`)
      return
    }

    const aplicarMarcacao = (
      next: Record<TableKey, Record<string, number>>
    ): { novosMarcados: number; porTabela: { deputado_estadual: number; prefeito_2024: number; vereador_2024: number } } => {
      let novosMarcados = 0
      const porTabela = {
        deputado_estadual: 0,
        prefeito_2024: 0,
        vereador_2024: 0,
      }

      if (tabelasAlvo.includes('deputado_estadual')) {
        const melhor = selecionarMelhorCandidato(deputadoEstadual2026, alvos.deputado_estadual)
        if (melhor) {
          const rowId = `deputado_estadual:${melhor.nomeUrnaCandidato}:${melhor.numeroUrna}`
          if (next.deputado_estadual[rowId] === undefined) {
            next.deputado_estadual[rowId] = parseVotos(melhor.quantidadeVotosNominais)
            novosMarcados += 1
            porTabela.deputado_estadual += 1
          }
        }
      }

      if (tabelasAlvo.includes('prefeito_2024')) {
        const melhor = selecionarMelhorCandidato(prefeito2024, alvos.prefeito_2024)
        if (melhor) {
          const rowId = `prefeito_2024:${melhor.nomeUrnaCandidato}:${melhor.numeroUrna}`
          if (next.prefeito_2024[rowId] === undefined) {
            next.prefeito_2024[rowId] = parseVotos(melhor.quantidadeVotosNominais)
            novosMarcados += 1
            porTabela.prefeito_2024 += 1
          }
        }
      }

      if (tabelasAlvo.includes('vereador_2024')) {
        const melhor = selecionarMelhorCandidato(vereador2024, alvos.vereador_2024)
        if (melhor) {
          const rowId = `vereador_2024:${melhor.nomeUrnaCandidato}:${melhor.numeroUrna}`
          if (next.vereador_2024[rowId] === undefined) {
            next.vereador_2024[rowId] = parseVotos(melhor.quantidadeVotosNominais)
            novosMarcados += 1
            porTabela.vereador_2024 += 1
          }
        }
      }

      return { novosMarcados, porTabela }
    }

    let resultado = {
      novosMarcados: 0,
      porTabela: { deputado_estadual: 0, prefeito_2024: 0, vereador_2024: 0 },
    }

    const next = {
      ...selectedVotes,
      deputado_estadual: { ...selectedVotes.deputado_estadual },
      prefeito_2024: { ...selectedVotes.prefeito_2024 },
      vereador_2024: { ...selectedVotes.vereador_2024 },
    }
    resultado = aplicarMarcacao(next)
    setSelectedVotes(next)
    const penetracao = formatarResumoPenetracao(next)

    if (resultado.novosMarcados > 0) {
      const detalhes: string[] = []
      if (resultado.porTabela.deputado_estadual > 0) detalhes.push(`Dep. Estadual: ${resultado.porTabela.deputado_estadual}`)
      if (resultado.porTabela.prefeito_2024 > 0) detalhes.push(`Prefeito: ${resultado.porTabela.prefeito_2024}`)
      if (resultado.porTabela.vereador_2024 > 0) detalhes.push(`Vereador: ${resultado.porTabela.vereador_2024}`)
      setFeedbackMarcacao(
        `"${lideranca.nome}": ${resultado.novosMarcados} marcação(ões). ${detalhes.join(' | ')}. ${penetracao}`
      )
    } else {
      setFeedbackMarcacao(`"${lideranca.nome}": nenhum novo candidato marcado. ${penetracao}`)
    }
  }

  const marcarLiderancasDoCard = () => {
    setMostrarFeedbackMarcacao(true)

    if (!resumoCidade || resumoCidade.liderancasDetalhe.length === 0) {
      setFeedbackMarcacao('Nenhuma liderança disponível para marcação automática.')
      return
    }

    let totalMarcacoes = 0
    let liderancasComMatch = 0

    const next = {
      ...selectedVotes,
      deputado_estadual: { ...selectedVotes.deputado_estadual },
      prefeito_2024: { ...selectedVotes.prefeito_2024 },
      vereador_2024: { ...selectedVotes.vereador_2024 },
    }

    resumoCidade.liderancasDetalhe.forEach((lideranca) => {
      const { tabelasAlvo, alvos } = obterAlvosPorTabela(lideranca)
      if (tabelasAlvo.length === 0) return

      let marcacoesDaLideranca = 0

      if (tabelasAlvo.includes('deputado_estadual')) {
        const melhor = selecionarMelhorCandidato(deputadoEstadual2026, alvos.deputado_estadual)
        if (melhor) {
          const rowId = `deputado_estadual:${melhor.nomeUrnaCandidato}:${melhor.numeroUrna}`
          if (next.deputado_estadual[rowId] === undefined) {
            next.deputado_estadual[rowId] = parseVotos(melhor.quantidadeVotosNominais)
            marcacoesDaLideranca += 1
          }
        }
      }

      if (tabelasAlvo.includes('prefeito_2024')) {
        const melhor = selecionarMelhorCandidato(prefeito2024, alvos.prefeito_2024)
        if (melhor) {
          const rowId = `prefeito_2024:${melhor.nomeUrnaCandidato}:${melhor.numeroUrna}`
          if (next.prefeito_2024[rowId] === undefined) {
            next.prefeito_2024[rowId] = parseVotos(melhor.quantidadeVotosNominais)
            marcacoesDaLideranca += 1
          }
        }
      }

      if (tabelasAlvo.includes('vereador_2024')) {
        const melhor = selecionarMelhorCandidato(vereador2024, alvos.vereador_2024)
        if (melhor) {
          const rowId = `vereador_2024:${melhor.nomeUrnaCandidato}:${melhor.numeroUrna}`
          if (next.vereador_2024[rowId] === undefined) {
            next.vereador_2024[rowId] = parseVotos(melhor.quantidadeVotosNominais)
            marcacoesDaLideranca += 1
          }
        }
      }

      if (marcacoesDaLideranca > 0) {
        liderancasComMatch += 1
        totalMarcacoes += marcacoesDaLideranca
      }
    })

    setSelectedVotes(next)
    const penetracao = formatarResumoPenetracao(next)

    if (totalMarcacoes > 0) {
      setFeedbackMarcacao(
        `Auto-marcação: ${totalMarcacoes} candidato(s) em ${liderancasComMatch} liderança(s). ${penetracao}.`
      )
    } else {
      setFeedbackMarcacao(`Nenhum novo candidato correspondente foi marcado. ${penetracao}.`)
    }
  }

  const atualizarMapeamentoVereador = (
    vereadorKey: string,
    patch: Partial<SimulacaoVereadorEntry>
  ) => {
    setSimulacaoMapeamento((prev) => {
      const atual = prev[vereadorKey] || entrySimulacaoVazia()
      const next: SimulacaoVereadorEntry = {
        federal:
          patch.federal !== undefined
            ? limparNomeSimulacaoFederal(patch.federal)
            : atual.federal,
        depEstadual:
          patch.depEstadual !== undefined
            ? limparNomeSimulacaoFederal(patch.depEstadual)
            : atual.depEstadual,
        expec2026: patch.expec2026 !== undefined ? patch.expec2026 : atual.expec2026,
      }
      if (!entrySimulacaoTemDados(next)) {
        const { [vereadorKey]: _, ...rest } = prev
        return rest
      }
      return {
        ...prev,
        [vereadorKey]: next,
      }
    })
  }

  const limparSimulacao = () => {
    setSimulacaoMapeamento({})
  }

  const vereadoresMapeadosCount = vereador2024Completo.reduce((acc, vereador) => {
    const vereadorKey = vereadorSimulacaoKey(vereador)
    const entry = simulacaoMapeamento[vereadorKey]
    return entry && entrySimulacaoTemDados(entry) ? acc + 1 : acc
  }, 0)

  const votosCenarioAtivo =
    resumoCidade
      ? (cenarioVotos === 'promessa_lideranca'
        ? resumoCidade.promessa2026
        : cenarioVotos === 'legado_anterior'
          ? resumoCidade.legado2026
          : resumoCidade.votos2026)
      : 0
  const labelCenarioAtivo =
    cenarioVotos === 'promessa_lideranca'
      ? 'Promessa 2026'
      : cenarioVotos === 'legado_anterior'
        ? 'Expectativa 2026'
        : 'Aferido 2026'
  // Calculado na renderização: o resumo da cidade pode chegar antes do mapa TSE e ficar com o valor do banco.
  const votosJadyel2022: number =
    votosTse2022Total === null
      ? (resumoCidade?.votacaoFinal2022 ?? 0)
      : visaoTodasCidades && !cidadeFiltroLista
        ? votosTse2022Total
        : municipioAtivo
          ? votosNoMapaMunicipio(votosTse2022PorCidade, municipioAtivo)
          : (resumoCidade?.votacaoFinal2022 ?? 0)
  const votosJadyel2026: number | null =
    votosTse2026Total === null
      ? null
      : visaoTodasCidades && !cidadeFiltroLista
        ? votosTse2026Total
        : municipioAtivo
          ? votosNoMapaMunicipio(votosTse2026PorCidade, municipioAtivo)
          : null
  const percentualAlcance =
    eleitoresMunicipioAtivo && eleitoresMunicipioAtivo > 0
      ? (votosCenarioAtivo / eleitoresMunicipioAtivo) * 100
      : null
  const cidadePesquisaIdAtual = cidade ? pesquisaCitiesMap[normalizeCityName(cidade)] || null : null

  const resumoAgentActionsRef = useRef({
    buscarDadosParaCidade,
    prepararFiltroDemandas,
    fecharSeletorDemandas,
    confirmarDemandasTodasLiderancas,
    confirmarDemandasComLiderancasNomes,
    abrirDetalhesLiderancasDoCard,
    abrirDetalhesPesquisasDoCard,
    fecharModalLiderancas,
    fecharModalPesquisas,
    fecharModalDemandasCidade,
  })
  resumoAgentActionsRef.current = {
    buscarDadosParaCidade,
    prepararFiltroDemandas,
    fecharSeletorDemandas,
    confirmarDemandasTodasLiderancas,
    confirmarDemandasComLiderancasNomes,
    abrirDetalhesLiderancasDoCard,
    abrirDetalhesPesquisasDoCard,
    fecharModalLiderancas,
    fecharModalPesquisas,
    fecharModalDemandasCidade,
  }

  const resumoAgentPageActions = useMemo(
    () => ({
      selecionarCidadeEBuscar: (nomeCidade: string) =>
        resumoAgentActionsRef.current.buscarDadosParaCidade(nomeCidade),
      abrirFluxoDemandas: () => resumoAgentActionsRef.current.prepararFiltroDemandas(),
      fecharSeletorDemandas: () => resumoAgentActionsRef.current.fecharSeletorDemandas(),
      confirmarDemandasTodasLiderancas: () =>
        resumoAgentActionsRef.current.confirmarDemandasTodasLiderancas(),
      confirmarDemandasComLiderancasNomes: (nomes: string[]) =>
        resumoAgentActionsRef.current.confirmarDemandasComLiderancasNomes(nomes),
      abrirDetalhesLiderancasCard: () =>
        resumoAgentActionsRef.current.abrirDetalhesLiderancasDoCard(),
      abrirDetalhesPesquisasCard: () =>
        resumoAgentActionsRef.current.abrirDetalhesPesquisasDoCard(),
      fecharModalLiderancas: () => resumoAgentActionsRef.current.fecharModalLiderancas(),
      fecharModalPesquisas: () => resumoAgentActionsRef.current.fecharModalPesquisas(),
      fecharModalDemandasCidade: () =>
        resumoAgentActionsRef.current.fecharModalDemandasCidade(),
    }),
    []
  )

  const contextoAgenteResumoEleicoes = useMemo<AIAgentPageContext>(
    () => ({
      kind: 'resumo-eleicoes',
      cidades,
      cidadeAtual: cidade,
      buscaIniciada,
      loadingCidades,
      loadingDados,
      resumoTemDados: dados.length > 0,
      seletorDemandasAberto: showDemandsLeaderSelector,
      seletorDemandasCarregando: loadingDemandasLiderancas,
      liderancasDemandasDisponiveis: liderancasDisponiveisDemandas,
      painelResumoCardsVisivel,
      modalLiderancasAberto: showLiderancasModal,
      modalPesquisasAberto: showPesquisaHistoricoModal,
      modalDemandasCidadeAberto: showCityDemands,
      ...resumoAgentPageActions,
    }),
    [
      cidades,
      cidade,
      buscaIniciada,
      loadingCidades,
      loadingDados,
      dados.length,
      showDemandsLeaderSelector,
      showLiderancasModal,
      showPesquisaHistoricoModal,
      showCityDemands,
      loadingDemandasLiderancas,
      liderancasDisponiveisDemandas,
      painelResumoCardsVisivel,
      resumoAgentPageActions,
    ]
  )

  const jarvisHostProps = useMemo(
    () => ({
      pageContext: contextoAgenteResumoEleicoes,
      loadingKPIs: loadingDados || loadingCidades,
      loadingTerritorios: loadingDados,
      kpisCount: resumoCidade ? 5 : 0,
      expectativa2026: votosCenarioAtivo,
      presencaTerritorial:
        percentualAlcance !== null
          ? `${percentualAlcance.toFixed(1).replace('.', ',')}%`
          : undefined,
      pollsCount: pesquisaRecenteCidade ? 1 : 0,
      candidatoPadrao: candidatoPadraoPesquisa || CANDIDATO_FEDERAL_FIXO,
    }),
    [
      contextoAgenteResumoEleicoes,
      loadingDados,
      loadingCidades,
      resumoCidade,
      votosCenarioAtivo,
      percentualAlcance,
      pesquisaRecenteCidade,
      candidatoPadraoPesquisa,
    ]
  )

  useRegisterJarvisHostProps(jarvisHostProps)

  const secaoHref = resumoEleicoesHref(RESUMO_ELEICOES_TAB_SECAO, {
    cidade: cidade && !visaoTodasCidades ? cidade : undefined,
  })
  const nomeCandidato = (item: ResultadoEleicao) => (
    <BotaoNomeCandidatoDistribuicao
      item={item}
      candidatoAtivo={candidatoDistribuicao}
      onVerDistribuicao={alternarDistribuicaoCandidato}
      habilitado={Boolean(municipioAtivo)}
    />
  )
  const quadroProps = (tabela: Exclude<TableKey, 'partido_2026'>) => ({
    chaveTabela: tabela,
    pagina: currentPage[tabela],
    porPagina: ITEMS_PER_PAGE,
    onPagina: (pagina: number) => setPage(tabela, pagina),
    selecao: selectedVotes[tabela],
    onAlternar: (rowId: string, votos: number) => toggleSelection(tabela, rowId, votos),
    onLimpar: () => clearTableSelection(tabela),
    onIncluirLideranca: (event: ReactMouseEvent, item: ResultadoEleicao, votos: number) =>
      abrirMenuIncluirLideranca(event, { table: tabela, nome: item.nomeUrnaCandidato, situacao: item.situacao, votos }),
    renderNome: nomeCandidato,
    formatarPartido: labelPartidoCurto,
  })
  const ehPresidente = (item: ResultadoEleicao) =>
    Boolean(presidenteCamaraNome) &&
    item.nomeUrnaCandidato?.trim().toUpperCase() === presidenteCamaraNome?.trim().toUpperCase()

  const botaoIconeTopoClass =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--tse-muted)] transition-colors hover:bg-[#F5F5F2] hover:text-[var(--tse-text)] disabled:cursor-not-allowed disabled:opacity-35'

  const conteudo = (
    <>
      <section className="overflow-hidden rounded-[10px] border border-[#EAEAE5] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-2.5">
          <div className="min-w-0">
            <TseSelectGrande
              icone={MapPin}
              rotulo="Cidade"
              value={cidade}
              onChange={(e) => {
                const next = e.target.value
                setCidade(next)
                setCidadeFiltroLista(null)
                setDadosCidadeFiltro([])
                syncCidadeHub(next)
              }}
              disabled={loadingCidades}
            >
              <option value="">{loadingCidades ? 'Carregando municípios…' : 'Selecione um município'}</option>
              <option value={RESUMO_TODAS_CIDADES}>{RESUMO_TODAS_CIDADES_LABEL}</option>
              {cidades.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </TseSelectGrande>
            {dados.length > 0 && resumoCidade && (porteMunicipioAtivo || populacaoMunicipioAtivo !== null || eleitoresMunicipioAtivo !== null) ? (
              <p className="mt-0.5 pl-7 text-[12px] leading-tight text-[var(--tse-muted)]">
                {[
                  porteMunicipioAtivo,
                  populacaoMunicipioAtivo !== null
                    ? `${populacaoMunicipioAtivo.toLocaleString('pt-BR')} habitantes`
                    : null,
                  eleitoresMunicipioAtivo !== null
                    ? `${eleitoresMunicipioAtivo.toLocaleString('pt-BR')} eleitores`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
            <TsePillSelect
              rotulo="Visão de votos 2026"
              layout="linha"
              value={cenarioVotos}
              onChange={(e) => setCenarioVotos(e.target.value as CenarioVotos)}
            >
              <option value="legado_anterior">Anterior / Legado</option>
              <option value="aferido_jadyel">Aferido (Jadyel)</option>
              <option value="promessa_lideranca">Prometido (liderança)</option>
            </TsePillSelect>
            <span className="hidden h-5 w-px bg-[#ECECE6] sm:inline-block" aria-hidden />
            <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={buscarDados}
              disabled={!cidade || loadingDados}
              title="Buscar / atualizar dados"
              aria-label="Buscar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--tse-olive)] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshCw className={cn('h-4 w-4', loadingDados && 'animate-spin')} aria-hidden />
            </button>
            <span className="mx-1 h-4 w-px bg-[#ECECE6]" aria-hidden />
            <button
              type="button"
              onClick={prepararFiltroDemandas}
              disabled={!cidade || visaoTodasCidades || loadingDados || !buscaIniciada}
              title="Demandas"
              aria-label="Demandas"
              className={botaoIconeTopoClass}
            >
              <FileText className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setShowNoticiasModal(true)}
              disabled={!municipioAtivo || loadingDados || !buscaIniciada}
              title="Notícias"
              aria-label="Notícias"
              className={botaoIconeTopoClass}
            >
              <Newspaper className="h-4 w-4" aria-hidden />
            </button>
            <Link href={secaoHref} title="Por seção" aria-label="Por seção" className={botaoIconeTopoClass}>
              <MapPinned className="h-4 w-4" aria-hidden />
            </Link>
            </div>
          </div>
        </div>

        {dados.length > 0 && resumoCidade ? (
          <AtendimentoDadosGerais
            rendaPerCapita={rendaPerCapitaAtivo}
            taxaUrbana={taxaUrbanaAtivo}
            taxaRural={taxaRuralAtivo}
            votos2022={votosJadyel2022}
            votos2026={votosJadyel2026}
            rotuloCenario={labelCenarioAtivo}
            votosCenario={votosCenarioAtivo}
            cenarioOculto={labelCenarioAtivo === 'Expectativa 2026'}
            liderancas={resumoCidade.liderancas}
            acoesLiderancas={
              visaoTodasCidades ? (
                <span className="text-[11px] text-[var(--tse-muted)]">Total cadastrado</span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={marcarLiderancasDoCard}
                    className={cn(tseLinkAcaoClass, 'inline-flex items-center gap-1.5')}
                  >
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden />
                    Marcar
                  </button>
                  <button
                    type="button"
                    onClick={abrirDetalhesLiderancasDoCard}
                    className={cn(tseLinkAcaoClass, 'inline-flex items-center gap-1.5')}
                  >
                    <Info className="h-3.5 w-3.5" aria-hidden />
                    Detalhes
                  </button>
                </>
              )
            }
          />
        ) : null}
      </section>

      {dados.length > 0 && resumoCidade ? (
        <AtendimentoPerfilIbgeCard indicadoresIbge={indicadoresIbgeAtivo} />
      ) : null}

      {error ? (
        <div className="mt-4">
          <TseErro>{error}</TseErro>
        </div>
      ) : null}

      {loadingDados && dados.length === 0 ? (
        <TseCarregando
          className="min-h-[30vh]"
          texto={visaoTodasCidades ? 'Consolidando dados de todas as cidades…' : 'Carregando resultados…'}
        />
      ) : null}

      {!loadingDados && !error && dados.length === 0 ? (
        <div className="mt-4">
          <TseVazio>
            {buscaIniciada
              ? visaoTodasCidades
                ? 'Nenhum resultado agregado disponível.'
                : `Nenhum resultado encontrado para ${cidade}.`
              : 'Escolha um município (ou todas as cidades) e clique em Buscar para montar o atendimento.'}
          </TseVazio>
        </div>
      ) : null}

      {dados.length > 0 ? (
        <>

          {municipioAtivo ? <AtendimentoNoticiasTicker municipio={municipioAtivo} /> : null}

          {visaoTodasCidades && buscaIniciada ? (
            <ResumoEleicoesCidadesTabela
              linhas={linhasCidadesResumo}
              cidadeAtiva={cidadeFiltroLista}
              labelExpectativa={labelCenarioAtivo}
              onSelecionarCidade={selecionarCidadeDaLista}
              onAbrirLiderancas={(nome) => void abrirLiderancasCidade(nome)}
            />
          ) : null}

          {mostrarFeedbackMarcacao && feedbackMarcacao ? (
            <p role="status" className="mt-3 rounded-xl bg-[var(--tse-yellow-soft)] px-4 py-2.5 text-[13px]">
              {feedbackMarcacao}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12px] text-[var(--tse-muted)]">
              <span>
                Simulação de vereadores: <strong className="text-[var(--tse-text)]">{vereadoresMapeadosCount}</strong> de{' '}
                <strong className="text-[var(--tse-text)]">{vereador2024Completo.length}</strong> mapeados
              </span>
              <span className="group relative inline-flex items-center">
                <button
                  type="button"
                  aria-label="Ajuda sobre interações da tabela"
                  title="Clique no nome para abrir detalhes no painel lateral · Botão direito na caixa inclui como liderança"
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--tse-muted)] transition-colors hover:bg-[#ECECE6] hover:text-[var(--tse-text)] focus:outline-none focus:ring-2 focus:ring-[var(--tse-yellow)]"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span
                  role="tooltip"
                  className="pointer-events-none invisible absolute left-0 top-full z-30 mt-1.5 w-72 rounded-lg border border-[#E5E5DF] bg-white px-3 py-2 text-[11px] leading-relaxed text-[var(--tse-text)] opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
                >
                  Clique no nome de qualquer candidato para abrir votação por seção e histórico no painel lateral. Botão
                  direito na caixa de seleção inclui como liderança.
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSimulacaoModal(true)}
              disabled={visaoTodasCidades}
              className={cn(tseLinkAcaoClass, 'disabled:opacity-40 disabled:no-underline')}
            >
              Abrir simulador
            </button>
          </div>

          <div
            key={chaveTabelasResultado}
            className="mt-3 grid items-stretch gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1.25fr)_minmax(0,1.05fr)_minmax(0,1.15fr)_minmax(11rem,0.78fr)]"
          >
            <QuadroCandidatos
              titulo="Deputado Estadual 2026"
              itens={deputadoEstadual2026}
              mostrarSituacao
              {...quadroProps('deputado_estadual')}
            />
            <QuadroCandidatos
              titulo="Deputado Federal 2026"
              itens={deputadoFederal2026}
              mostrarSituacao
              destacar={(item) => item.numeroUrna?.trim() === CANDIDATO_FEDERAL_NUMERO_2026}
              {...quadroProps('deputado_federal')}
            />
            <QuadroCandidatos titulo="Prefeito 2024" itens={prefeito2024} {...quadroProps('prefeito_2024')} />
            <QuadroCandidatos
              titulo="Vereador 2024"
              itens={vereador2024}
              mostrarSituacao
              destacar={ehPresidente}
              iconeDestaque={
                <Crown
                  className="h-3.5 w-3.5 shrink-0 fill-[var(--tse-yellow)] text-[var(--tse-gold-text)]"
                  aria-label="Presidente da Câmara"
                />
              }
              onDuploClique={(item) => definirPresidenteCamara(item.nomeUrnaCandidato)}
              dicaLinha="Duplo clique define o presidente da Câmara"
              {...quadroProps('vereador_2024')}
            />
            <QuadroPartidos
              itens={partidoQuadro}
              ano={anoPartido}
              onAno={definirAnoPartido}
              pagina={currentPage.partido_2026}
              porPagina={ITEMS_PER_PAGE}
              onPagina={(pagina) => setPage('partido_2026', pagina)}
              selecao={selectedVotes.partido_2026}
              onAlternar={(rowId, votos) => toggleSelection('partido_2026', rowId, votos)}
              onLimpar={() => clearTableSelection('partido_2026')}
              ativo={(partido) => partidosIguais(partido, filtroPartidoAtivo)}
              onFiltrar={toggleFiltroPartido}
            />
          </div>

          {movimentosMunicipio && municipioAtivo ? (
            <QuadroMovimentosCandidatos municipio={municipioAtivo} movimentos={movimentosMunicipio} />
          ) : null}

          {candidatoDistribuicao && municipioAtivo ? (
            <div
              className="fixed inset-0 z-50 flex justify-end"
              role="dialog"
              aria-modal="true"
              aria-label={`Detalhes de ${nomeCandidatoResumoExibicao(candidatoDistribuicao.nomeUrnaCandidato, candidatoDistribuicao.nomeCandidato)}`}
            >
              <div
                className="fixed inset-0 bg-black/20 backdrop-blur-[1px]"
                onClick={() => setCandidatoDistribuicao(null)}
                aria-hidden
              />
              <aside className="relative z-10 flex h-full w-full max-w-[1080px] flex-col border-l border-[#E5E5DF] bg-[var(--tse-bg)] shadow-2xl">
                <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#EAEAE5] bg-white px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--tse-muted)]">
                      Detalhes do candidato · {municipioAtivo}
                    </p>
                    <h2 className="truncate text-[15px] font-bold text-[var(--tse-text)]">
                      {nomeCandidatoResumoExibicao(
                        candidatoDistribuicao.nomeUrnaCandidato,
                        candidatoDistribuicao.nomeCandidato,
                      )}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCandidatoDistribuicao(null)}
                    aria-label="Fechar painel lateral"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--tse-muted)] transition-colors hover:bg-[#F4F4F0] hover:text-[var(--tse-text)]"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto px-4 pb-6 pt-1">
                  <HistoricoEleitoralCandidato
                    candidato={candidatoDistribuicao}
                    municipio={municipioAtivo}
                    dadosMunicipio={dados}
                  />
                  {resumoTemVotacaoSecao(candidatoDistribuicao) ? (
                    <PainelVotacaoCandidatoResumo
                      candidato={candidatoDistribuicao}
                      municipio={municipioAtivo}
                      depEstadualLideranca={depEstadualLiderancaCidade}
                      onClose={() => setCandidatoDistribuicao(null)}
                    />
                  ) : null}
                </div>
              </aside>
            </div>
          ) : null}
        </>
      ) : null}

      {showSimulacaoModal ? (
        <TseModal
          id="atendimento-simulacao-titulo"
          titulo="Simulação de votos por vereador"
          subtitulo={`Base: Vereador 2024 · ${cidade}`}
          largura="max-w-6xl"
          onClose={() => setShowSimulacaoModal(false)}
          rodape={
            <>
              <span className="text-[12px] text-[var(--tse-muted)]">
                {loadingSimulacao ? 'Carregando simulação salva…' : 'Salva por cidade no Supabase.'}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={limparSimulacao} className={tseBotaoNeutroClass}>
                  Limpar mapeamento
                </button>
                <button
                  type="button"
                  onClick={salvarSimulacaoCidade}
                  disabled={savingSimulacao || !cidade}
                  className={tseBotaoPrimarioClass}
                >
                  {savingSimulacao ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Salvar simulação
                </button>
              </div>
            </>
          }
        >
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="min-w-0 overflow-hidden rounded-xl bg-white shadow-sm">
              <p className="px-4 pt-3 text-[13px] font-bold">
                Vereador → Federal / Estadual{' '}
                <span className="font-semibold text-[var(--tse-muted)]">
                  ({vereadoresMapeadosCount}/{vereador2024Completo.length})
                </span>
              </p>
              <div className="mt-2 max-h-[52vh] overflow-auto">
                <table className={tseTabela.table} data-tse-tabela>
                  <thead className={cn(tseTabela.thead, 'sticky top-0 z-10')}>
                    <tr>
                      <th className={tseTabela.th}>Vereador 2024</th>
                      <th className={cn(tseTabela.th, 'text-right')}>Votos</th>
                      <th className={cn(tseTabela.th, 'text-right')}>Expec. 2026</th>
                      <th className={tseTabela.th}>Federal</th>
                      <th className={tseTabela.th}>Dep. Estadual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vereador2024Completo.map((vereador) => {
                      const vereadorKey = vereadorSimulacaoKey(vereador)
                      const entry = simulacaoMapeamento[vereadorKey] || entrySimulacaoVazia()
                      return (
                        <tr key={vereadorKey} className={tseTabela.tr}>
                          <td className={cn(tseTabela.td, 'text-[12px] font-semibold')}>
                            {nomeCandidatoResumoExibicao(vereador.nomeUrnaCandidato, vereador.numeroUrna)}
                          </td>
                          <td className={cn(tseTabela.td, 'text-right tabular-nums')}>
                            {parseVotos(vereador.quantidadeVotosNominais).toLocaleString('pt-BR')}
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={entry.expec2026 == null ? '' : String(entry.expec2026)}
                              onChange={(event) =>
                                atualizarMapeamentoVereador(vereadorKey, {
                                  expec2026: parseExpec2026Simulacao(event.target.value),
                                })
                              }
                              placeholder="0"
                              aria-label={`Expectativa 2026 de ${vereador.nomeUrnaCandidato}`}
                              className={cn(tseCampoClass, 'h-8 min-w-[4.5rem] text-right tabular-nums')}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={entry.federal}
                              onChange={(event) => atualizarMapeamentoVereador(vereadorKey, { federal: event.target.value })}
                              placeholder="Ex.: JADYEL ALENCAR"
                              aria-label={`Federal apoiado por ${vereador.nomeUrnaCandidato}`}
                              className={cn(tseCampoClass, 'h-8 min-w-[7rem]')}
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <input
                              value={entry.depEstadual}
                              onChange={(event) =>
                                atualizarMapeamentoVereador(vereadorKey, { depEstadual: event.target.value })
                              }
                              placeholder="Nome do estadual"
                              aria-label={`Dep. estadual apoiado por ${vereador.nomeUrnaCandidato}`}
                              className={cn(tseCampoClass, 'h-8 min-w-[7rem]')}
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="min-w-0 overflow-hidden rounded-xl bg-white shadow-sm">
              <p className="px-4 pt-3 text-[13px] font-bold">Ranking dos federais</p>
              <p className="px-4 text-[11px] text-[var(--tse-muted)]">
                Usa a Expec. 2026 quando preenchida; senão, os votos de 2024
              </p>
              <div className="mt-2 max-h-[52vh] overflow-auto">
                {rankingSimulacaoFederal.length === 0 ? (
                  <p className="px-4 pb-4 text-[12px] text-[var(--tse-muted)]">Nenhum vereador mapeado ainda.</p>
                ) : (
                  <table className={tseTabela.table} data-tse-tabela>
                    <thead className={cn(tseTabela.thead, 'sticky top-0 z-10')}>
                      <tr>
                        <th className={tseTabela.th}>Federal</th>
                        <th className={cn(tseTabela.th, 'text-right')}>Vereadores</th>
                        <th className={cn(tseTabela.th, 'text-right')}>Votos estimados</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankingSimulacaoFederal.map((item) => (
                        <tr key={item.nome} className={tseTabela.tr}>
                          <td className={cn(tseTabela.td, 'font-semibold')}>{item.nome}</td>
                          <td className={cn(tseTabela.td, 'text-right tabular-nums')}>{item.vereadores}</td>
                          <td className={cn(tseTabela.td, 'text-right font-bold tabular-nums')}>
                            {item.votosEstimados.toLocaleString('pt-BR')}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t border-[#DDDDDD] bg-[var(--tse-bar)] font-bold">
                        <td className={cn(tseTabela.td, 'text-[11px] uppercase tracking-wide')}>Total</td>
                        <td className={cn(tseTabela.td, 'text-right tabular-nums')}>
                          {rankingSimulacaoFederal.reduce((acc, item) => acc + item.vereadores, 0)}
                        </td>
                        <td className={cn(tseTabela.td, 'text-right tabular-nums')}>
                          {rankingSimulacaoFederal
                            .reduce((acc, item) => acc + item.votosEstimados, 0)
                            .toLocaleString('pt-BR')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </div>
        </TseModal>
      ) : null}

      {showLiderancasModal && cidadeLiderancasModal ? (
        <ResumoLiderancasCrudModal
          cidade={cidadeLiderancasModal}
          cenarioVotos={cenarioVotos}
          prefillNova={prefillLiderancaModal}
          onClose={fecharModalLiderancas}
          onChanged={() => {
            void afterLiderancasCrudChanged()
          }}
          onAbrirDemandas={(nomeLideranca) => {
            const cidadeAlvo = cidadeLiderancasModal
            setShowLiderancasModal(false)
            setPrefillLiderancaModal(null)
            abrirModalDemandasFiltrado([nomeLideranca], {
              voltarParaLiderancas: cidadeAlvo,
            })
          }}
        />
      ) : null}

      {menuIncluirLideranca && typeof document !== 'undefined'
        ? createPortal(
            <div style={TSE_TOKENS}>
              <button
                type="button"
                aria-label="Fechar menu"
                className="fixed inset-0 z-[1200] cursor-default bg-transparent"
                onClick={() => setMenuIncluirLideranca(null)}
                onContextMenu={(event) => {
                  event.preventDefault()
                  setMenuIncluirLideranca(null)
                }}
              />
              <div
                className="fixed z-[1210] min-w-[11.5rem] overflow-hidden rounded-lg bg-white py-1 text-[var(--tse-text)] shadow-xl ring-1 ring-black/5"
                style={{ left: menuIncluirLideranca.x, top: menuIncluirLideranca.y }}
                role="menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={confirmarIncluirComoLideranca}
                  className="block w-full px-3 py-2 text-left text-[13px] font-semibold hover:bg-[var(--tse-yellow-soft)]"
                >
                  Incluir como liderança
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}

      {showDemandsLeaderSelector ? (
        <TseModal
          id="atendimento-demandas-titulo"
          titulo="Filtrar demandas por liderança"
          subtitulo={`Cidade: ${cidade}`}
          largura="max-w-2xl"
          onClose={fecharSeletorDemandas}
          rodape={
            <>
              <span className="text-[12px] text-[var(--tse-muted)]">
                {loadingDemandasLiderancas
                  ? 'Pré-carregando lideranças…'
                  : `${selectedDemandasLiderancas.length} de ${liderancasDisponiveisDemandas.length} selecionadas`}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={fecharSeletorDemandas} className={tseBotaoNeutroClass}>
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => abrirModalDemandasFiltrado()}
                  disabled={loadingDemandasLiderancas || selectedDemandasLiderancas.length === 0}
                  className={tseBotaoPrimarioClass}
                >
                  Ver demandas
                </button>
              </div>
            </>
          }
        >
          <div className="flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={selecionarTodasLiderancasDemanda}
              disabled={loadingDemandasLiderancas || liderancasDisponiveisDemandas.length === 0}
              className={cn(tseLinkAcaoClass, 'disabled:opacity-40')}
            >
              Selecionar todas
            </button>
            <button
              type="button"
              onClick={limparLiderancasDemanda}
              disabled={loadingDemandasLiderancas || selectedDemandasLiderancas.length === 0}
              className={cn(tseLinkAcaoClass, 'disabled:opacity-40')}
            >
              Limpar
            </button>
          </div>
          {loadingDemandasLiderancas ? (
            <TseCarregando texto="Carregando lideranças…" className="min-h-[120px]" />
          ) : liderancasDisponiveisDemandas.length === 0 ? (
            <TseVazio>Nenhuma liderança disponível para esta cidade.</TseVazio>
          ) : (
            <ul className="divide-y divide-[#EEEEEE] overflow-hidden rounded-xl bg-white shadow-sm">
              {liderancasDisponiveisDemandas.map((nome) => (
                <li key={nome}>
                  <label className="flex cursor-pointer items-center gap-2.5 px-4 py-2.5 text-[13px] hover:bg-[var(--tse-bar)]">
                    <input
                      type="checkbox"
                      checked={selectedDemandasLiderancas.includes(nome)}
                      onChange={() => toggleLiderancaDemanda(nome)}
                      className="h-4 w-4 accent-[var(--tse-olive)]"
                    />
                    {nome}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </TseModal>
      ) : null}

      <CityDemandsModal
        isOpen={showCityDemands}
        onClose={() => {
          setShowCityDemands(false)
          setCidadeVoltarDemandasParaLiderancas(null)
          setCidadeLiderancasModal(null)
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('territorio_demands_liderancas')
          }
        }}
        onVoltar={
          cidadeVoltarDemandasParaLiderancas
            ? () => {
                const cidadeVolta = cidadeVoltarDemandasParaLiderancas
                setShowCityDemands(false)
                setCidadeVoltarDemandasParaLiderancas(null)
                if (typeof window !== 'undefined') {
                  sessionStorage.removeItem('territorio_demands_liderancas')
                }
                void abrirLiderancasCidade(cidadeVolta)
              }
            : undefined
        }
        cidade={cidade}
      />

      <PollReportsHistoryModal
        isOpen={showPesquisaHistoricoModal}
        onClose={() => setShowPesquisaHistoricoModal(false)}
        cidadeNome={cidade}
        cidadeId={cidadePesquisaIdAtual}
      />

      {showNoticiasModal && municipioAtivo ? (
        <AtendimentoNoticiasModal municipio={municipioAtivo} onClose={() => setShowNoticiasModal(false)} />
      ) : null}
    </>
  )

  if (embutido) {
    return (
      <div style={TSE_TOKENS} className="w-full min-w-0 text-[var(--tse-text)]">
        {conteudo}
      </div>
    )
  }

  return <TsePage>{conteudo}</TsePage>
}
