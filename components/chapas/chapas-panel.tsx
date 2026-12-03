'use client'

import React, { useEffect, useState, useRef, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Trash2, Plus, RefreshCw, Check, Printer, Info, Eye, EyeOff, X, Maximize2, Minimize2, ArrowRightLeft, PenSquare, ChevronLeft, ChevronRight } from 'lucide-react'
import { Cenario, CenarioCompleto, PartidoCenario } from '@/lib/chapasService'
import { gerarRelatorioChapasPdf } from '@/lib/chapas-pdf-report'
import * as chapasFederalService from '@/lib/chapasService'
import * as chapasEstaduaisService from '@/lib/chapas-estaduais-service'
import { ChapasCenariosBarra } from '@/components/chapas/chapas-cenarios-barra'
import { ChapasEleitosCompacto } from '@/components/chapas/chapas-eleitos-compacto'
import { ChapasMargensCompactas } from '@/components/chapas/chapas-margens-compactas'
import { ChapasSobrasTabela } from '@/components/chapas/chapas-sobras-tabela'
import {
  encontrarPartidoRepublicanos,
  nomePartidoEhRepublicanos,
} from '@/lib/chapas-republicanos-match'
import {
  buildSegundaVagaFeedbackLabel,
  calcularDistanciaProximaVagaPartido,
  type SegundaVagaPartidoResult,
} from '@/lib/chapas-segunda-vaga-republicanos'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { sidebarPrimaryCTAButtonClass } from '@/lib/sidebar-menu-active-style'
import { CHAPA_ESTADUAL_HREF, CHAPA_FEDERAL_HREF } from '@/lib/resumo-eleicoes-hub-route'
import {
  corPartidoHex,
  corTextoSobrePartido,
  estiloCabecalhoPartido,
} from '@/lib/partido-cores'
import {
  tseBotaoAmareloClass,
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
  tseCardClass,
} from '@/components/tse/tse-ui'

/** Mesmo gradiente do item ativo da sidebar / KPIs (Republicanos no mapa). */
const COR_REPUBLICANOS_GRADIENTE =
  'border border-white/15 bg-[linear-gradient(135deg,#0b4f6c_0%,#0ea5b7_52%,#2dd4bf_100%)]'

const coresPartidosFederais = {
  'PT': { cor: 'bg-accent-gold', corTexto: 'text-white' },
  'PSD/MDB': { cor: 'bg-accent-gold-soft', corTexto: 'text-text-primary' },
  'PP': { cor: 'bg-text-secondary', corTexto: 'text-white' },
  'REPUBLICANOS': { cor: COR_REPUBLICANOS_GRADIENTE, corTexto: 'text-white' },
  REPUB: { cor: COR_REPUBLICANOS_GRADIENTE, corTexto: 'text-white' },
  'PODEMOS': { cor: 'bg-accent-gold', corTexto: 'text-white' },
}

const coresPartidosEstaduais = {
  'PT': { cor: 'bg-accent-gold', corTexto: 'text-white' },
  'MDB': { cor: 'bg-accent-gold-soft', corTexto: 'text-text-primary' },
  'PP': { cor: 'bg-text-secondary', corTexto: 'text-white' },
  'REPUBLICANOS': { cor: COR_REPUBLICANOS_GRADIENTE, corTexto: 'text-white' },
  REPUB: { cor: COR_REPUBLICANOS_GRADIENTE, corTexto: 'text-white' },
}

// Interface para partido local
interface PartidoLocal {
  nome: string
  cor: string
  corTexto: string
  candidatos: Array<{
    nome: string
    votos: number
    genero?: string
  }>
}

// Função para criar estrutura inicial de partidos
const criarPartidosIniciais = (coresPartidosAtivos: Record<string, { cor: string; corTexto: string }>): PartidoLocal[] => {
  return Object.keys(coresPartidosAtivos).map(nome => ({
    nome,
    ...coresPartidosAtivos[nome as keyof typeof coresPartidosAtivos],
    candidatos: []
  }))
}

const NOMES_FEMININOS_COMUNS = [
  'ANA',
  'ANYARA',
  'ALINE',
  'JANAINA',
  'ELIZANGELA',
  'EUZUILA',
  'TERESA',
  'SIMONE',
  'GRACINHA',
  'DRAGA ALANA',
  'RAIMUNDINHA',
  'PASTORA',
  'MELKA',
  'KARLA',
  'DIANA',
  'FIDELIS',
  'GABRIELA',
  'SAMANTA',
  'MARINA',
  'RAISSA',
]

const normalizarNomeGenero = (nome: string) =>
  nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()

const inferirGeneroCandidatoInicial = (nome: string, generoInformado?: string): 'homem' | 'mulher' | undefined => {
  if (generoInformado === 'mulher') return 'mulher'
  if (generoInformado === 'homem') return 'homem'

  const nomeNormalizado = normalizarNomeGenero(nome)
  if (nomeNormalizado.includes('MULHER')) return 'mulher'
  if (NOMES_FEMININOS_COMUNS.some((token) => nomeNormalizado.includes(token))) return 'mulher'
  return undefined
}

export type ChapasEscopo = 'federal' | 'estadual'

type ChapasPanelProps = {
  escopoOverride?: ChapasEscopo
  embedded?: boolean
}

export function ChapasPanel({
  escopoOverride,
  embedded = false,
}: ChapasPanelProps = {}) {
  const { user } = useAuth()
  const isCockpit = false
  const pathname = usePathname()
  const isChapasEstaduais =
    escopoOverride === 'estadual' ||
    (escopoOverride !== 'federal' && pathname === '/dashboard/chapas-estaduais')
  const isFederalCockpit = isCockpit && !isChapasEstaduais
  const pageShellClass = 'bg-[var(--tse-bg)]'
  const sectionShellClass = cn(tseCardClass, 'p-3')
  const innerPanelClass = cn(tseCardClass, 'p-3')
  const fullscreenShellClass = 'rounded-[10px] border border-[#EAEAE5] bg-white p-4 sm:p-5'
  const controlButtonClass = tseBotaoCinzaClass
  const accentTextClass = 'text-[var(--tse-gold-text)]'
  const accentHoverTextClass = 'hover:text-[var(--tse-gold-text)]'
  const accentSoftBgClass = 'bg-[var(--tse-yellow-soft)]'
  const accentSoftActionClass =
    'border-[var(--tse-yellow)]/40 bg-[var(--tse-yellow-soft)] hover:bg-[var(--tse-yellow-soft)]'
  const accentBorderFocusClass = 'focus:border-[var(--tse-yellow)]'
  const accentRingFocusClass = 'focus:ring-[var(--tse-yellow)]/35'
  const service = isChapasEstaduais ? chapasEstaduaisService : chapasFederalService
  const coresPartidosAtivos = isChapasEstaduais ? coresPartidosEstaduais : coresPartidosFederais
  const ordemPartidosPadrao = isChapasEstaduais
    ? ['PT', 'MDB', 'PP', 'REPUBLICANOS']
    : ['PT', 'PSD/MDB', 'PP', 'REPUBLICANOS', 'PODEMOS']
  const initialQuociente = isChapasEstaduais ? 67000 : 190000
  const initialNumVagas = isChapasEstaduais ? 30 : 10
  const userIdRef = useRef<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [modoImpressao, setModoImpressao] = useState(false)
  const [exportandoPdf, setExportandoPdf] = useState(false)

  const [partidos, setPartidos] = useState<PartidoLocal[]>(criarPartidosIniciais(coresPartidosAtivos))
  const [quociente, setQuociente] = useState(initialQuociente)
  const [quocienteCarregado, setQuocienteCarregado] = useState(false)
  const [cenarioAtivo, setCenarioAtivo] = useState<CenarioCompleto | null>(null)

  const [editVoto, setEditVoto] = useState<{ partidoIdx: number; candidatoIdx: number } | null>(null)
  const [hoveredRow, setHoveredRow] = useState<{ partidoIdx: number; candidatoIdx: number } | null>(null)
  const [editingName, setEditingName] = useState<{ partidoIdx: number; candidatoIdx: number; tempValue: string } | null>(null)
  const [votosLegenda, setVotosLegenda] = useState<{ [partido: string]: number }>({})

  // Estados para adicionar novo candidato
  const [dialogAberto, setDialogAberto] = useState<number | null>(null)
  const [novoCandidato, setNovoCandidato] = useState({ nome: '', votos: 0, genero: 'homem' as 'homem' | 'mulher' })
  const [salvandoCandidato, setSalvandoCandidato] = useState(false)
  
  // Estados para adicionar novo partido
  const [dialogNovoPartidoAberto, setDialogNovoPartidoAberto] = useState(false)
  const [novoPartido, setNovoPartido] = useState({ nome: '', cor: 'bg-border-card', corTexto: 'text-text-primary' })
  const [salvandoPartido, setSalvandoPartido] = useState(false)
  const [dialogEditarPartidoAberto, setDialogEditarPartidoAberto] = useState<string | null>(null)
  const [nomePartidoEdicao, setNomePartidoEdicao] = useState('')
  const [salvandoEdicaoPartido, setSalvandoEdicaoPartido] = useState(false)

  // Adicionar estado para edição temporária dos votos de legenda
  const [votosLegendaTemp, setVotosLegendaTemp] = useState<{ [partido: string]: string }>({})
  const [salvandoMudancas, setSalvandoMudancas] = useState(false)
  const [notificacaoAutoSave, setNotificacaoAutoSave] = useState<string | null>(null)
  const [carregandoCenario, setCarregandoCenario] = useState(false)
  const [dadosCarregados, setDadosCarregados] = useState(false)
  const [numVagas, setNumVagas] = useState(initialNumVagas)
  const [openAnaliseRepublicanos, setOpenAnaliseRepublicanos] = useState(false)
  const [mostrarDetalhesSobras, setMostrarDetalhesSobras] = useState(false)
  
  // Estado para gerenciar partidos ocultos
  const [partidosOcultos, setPartidosOcultos] = useState<{ [partidoNome: string]: boolean }>({})
  const [ordemPartidosManual, setOrdemPartidosManual] = useState<{ [partidoNome: string]: number }>({})
  const [isFullscreen, setIsFullscreen] = useState(false)
  const fullscreenRef = useRef<HTMLDivElement>(null)
  
  // Estado para cenários (compartilhado com CenariosTabs para evitar fetch duplicado)
  const [cenariosLista, setCenariosLista] = useState<Cenario[]>([])
  const [cenariosCarregados, setCenariosCarregados] = useState(false)
  
  // Controle simples de save
  const saveEmAndamentoRef = useRef(false)

  const mostrarNotificacaoAutoSave = (mensagem: string) => {
    setNotificacaoAutoSave(mensagem)
    setTimeout(() => setNotificacaoAutoSave(null), 3000)
  }

  const construirMapaOrdem = <T extends { nome: string }>(listaPartidos: T[]) => {
    const mapa: { [partidoNome: string]: number } = {}
    listaPartidos.forEach((partido, idx) => {
      mapa[partido.nome] = idx + 1
    })
    return mapa
  }

  // Função para alternar visibilidade de partido
  const togglePartidoVisibilidade = (partidoNome: string) => {
    setPartidosOcultos(prev => {
      if (prev[partidoNome]) {
        const proximo = { ...prev }
        delete proximo[partidoNome]
        return proximo
      }

      return {
        ...prev,
        [partidoNome]: true
      }
    })
  }

  // Função para toggle fullscreen
  const toggleFullscreen = async () => {
    try {
      if (!isFullscreen) {
        if (fullscreenRef.current?.requestFullscreen) {
          await fullscreenRef.current.requestFullscreen()
          setIsFullscreen(true)
        }
      } else {
        if (document.fullscreenElement) {
          await document.exitFullscreen()
          setIsFullscreen(false)
        }
      }
    } catch (err) {
      console.error('Erro ao alternar fullscreen:', err)
    }
  }

  // Listener para detectar saída de fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Função para carregar dados do cenário base
  const carregarDadosSupabase = async () => {
    try {
      // Tentar carregar do cenário base
      const cenarioBase = await service.carregarCenario('base')
      if (cenarioBase) {
        setCenarioAtivo(cenarioBase)
        const partidosOrdenados = ordenarPartidos(cenarioBase.partidos)
        setPartidos(partidosOrdenados)
        setOrdemPartidosManual(construirMapaOrdem(cenarioBase.partidos))
        if (!quocienteCarregado) {
          setQuociente(cenarioBase.quocienteEleitoral)
          setQuocienteCarregado(true)
        }
        const votosLegendaTemp: { [partido: string]: number } = {}
        cenarioBase.partidos.forEach(partido => {
          if (partido.votosLegenda) {
            votosLegendaTemp[partido.nome] = partido.votosLegenda
          }
        })
        setVotosLegenda(votosLegendaTemp)
        // Sincroniza a barra de cenários (evita "Nenhum cenário encontrado" após criar base)
        const listaAtualizada = await service.listarCenarios()
        setCenariosLista(listaAtualizada)
        setCenariosCarregados(true)
        mostrarNotificacaoAutoSave('Dados carregados com sucesso')
      } else {
        // Se não existe cenário base, criar um com dados iniciais
        const partidosIniciais = criarPartidosIniciais(coresPartidosAtivos)
        // Popular com dados iniciais
        service.dadosIniciais.forEach((item: { partido: string; nome: string; votos: number; genero?: string }) => {
          const partido = partidosIniciais.find(p => p.nome === item.partido)
          if (partido) {
            partido.candidatos.push({
              nome: item.nome,
              votos: item.votos,
              genero: inferirGeneroCandidatoInicial(item.nome, item.genero)
            })
          }
        })
        const partidosConvertidos: PartidoCenario[] = partidosIniciais.map(p => ({
          nome: p.nome,
          cor: p.cor,
          corTexto: p.corTexto,
          candidatos: p.candidatos,
          votosLegenda: 0
        }))
        await service.criarCenarioBase(partidosConvertidos, initialQuociente)
        await carregarDadosSupabase()
      }
    } catch (error: any) {
      const errorMessage = error?.message || 'Erro desconhecido'
      console.error('Erro ao carregar dados:', error)
      alert(`Erro ao carregar dados: ${errorMessage}. Verifique se as tabelas foram criadas no banco de dados.`)
    }
  }

  // Estado para erro de carregamento (permite retry)
  const [erroCarregamento, setErroCarregamento] = useState<string | null>(null)
  const carregandoRef = useRef(false)

  // Função de carregamento com retry automático
  const carregarDadosIniciais = async (tentativa: number = 1) => {
    if (carregandoRef.current) return
    carregandoRef.current = true
    setErroCarregamento(null)
    
    // Garantir cache do userId em TODA tentativa (ref sobrevive a closures)
    if (userIdRef.current) {
      service.preWarmUserIdCache(userIdRef.current)
    }
    
    try {
      console.log(`[Chapas] Carregando dados... (tentativa ${tentativa})`)
      
      // Uma única chamada que busca cenários + cenário ativo com partidos
      const { cenarios: listaCenarios, cenarioAtivo: cenarioAtivoData } = await service.listarCenariosComAtivo()
      
      console.log(`[Chapas] Dados carregados: ${listaCenarios.length} cenários`)
      
      // Compartilhar cenários com CenariosTabs (evita fetch duplicado)
      setCenariosLista(listaCenarios)
      setCenariosCarregados(true)
      setDadosCarregados(true)
      
      if (cenarioAtivoData) {
        setCenarioAtivo(cenarioAtivoData)
        const partidosOrdenados = ordenarPartidos(cenarioAtivoData.partidos)
        setPartidos(partidosOrdenados)
        setOrdemPartidosManual(construirMapaOrdem(cenarioAtivoData.partidos))
        setQuociente(cenarioAtivoData.quocienteEleitoral)
        setQuocienteCarregado(true)
        
        const votosLegendaTemp: { [partido: string]: number } = {}
        cenarioAtivoData.partidos.forEach(partido => {
          if (partido.votosLegenda) {
            votosLegendaTemp[partido.nome] = partido.votosLegenda
          }
        })
        setVotosLegenda(votosLegendaTemp)
      } else {
        // Se não há cenário ativo, carregar o cenário base
        await carregarDadosSupabase()
      }
    } catch (error: unknown) {
      const err = error as Error
      const errorMessage = err?.message || 'Erro desconhecido'
      console.error(`[Chapas] Erro na tentativa ${tentativa}:`, errorMessage)
      
      // Retry automático (até 2 tentativas)
      if (tentativa < 2) {
        console.log(`[Chapas] Retry automático em 1s...`)
        carregandoRef.current = false
        await new Promise(resolve => setTimeout(resolve, 1000))
        return carregarDadosIniciais(tentativa + 1)
      }
      
      // Após 2 tentativas, mostrar erro com opção de retry manual
      setErroCarregamento(errorMessage)
    } finally {
      carregandoRef.current = false
    }
  }

  // Manter ref do userId sempre atualizado (sobrevive a closures e retries)
  useEffect(() => {
    if (user?.id) {
      userIdRef.current = user.id
      service.preWarmUserIdCache(user.id)
    }
  }, [user?.id])

  // Carregar dados do Supabase ao abrir a página (só quando user estiver disponível)
  useEffect(() => {
    if (dadosCarregados) return
    if (!user?.id) return
    carregarDadosIniciais()
  }, [dadosCarregados, user?.id])

  // Função para ordenar partidos na ordem fixa
  const ordenarPartidos = <T extends { nome: string }>(partidosParaOrdenar: T[]): T[] => {
    const indexMap = new Map<string, number>()
    partidosParaOrdenar.forEach((partido, index) => {
      indexMap.set(partido.nome, index)
    })

    const resolverOrdem = (nome: string) => {
      const manual = ordemPartidosManual[nome]
      if (typeof manual === 'number' && Number.isFinite(manual) && manual > 0) {
        return manual
      }

      const idxPadrao = ordemPartidosPadrao.indexOf(nome)
      if (idxPadrao >= 0) return idxPadrao + 1

      const idxAtual = indexMap.get(nome) ?? 0
      return ordemPartidosPadrao.length + idxAtual + 1
    }

    return [...partidosParaOrdenar].sort((a, b) => {
      const ordemA = resolverOrdem(a.nome)
      const ordemB = resolverOrdem(b.nome)
      if (ordemA !== ordemB) return ordemA - ordemB

      const idxA = indexMap.get(a.nome) ?? 0
      const idxB = indexMap.get(b.nome) ?? 0
      return idxA - idxB
    })
  }

  const handleMoverPartido = (partidoNome: string, direcao: 'esquerda' | 'direita') => {
    const nomesOrdenados = ordenarPartidos(partidos).map((partido) => partido.nome)
    const indiceAtual = nomesOrdenados.findIndex((nome) => nome === partidoNome)
    if (indiceAtual < 0) return

    const delta = direcao === 'esquerda' ? -1 : 1
    const indiceDestino = indiceAtual + delta
    if (indiceDestino < 0 || indiceDestino >= nomesOrdenados.length) return

    const [movido] = nomesOrdenados.splice(indiceAtual, 1)
    nomesOrdenados.splice(indiceDestino, 0, movido)

    const novaOrdem: { [partidoNome: string]: number } = {}
    nomesOrdenados.forEach((nome, idx) => {
      novaOrdem[nome] = idx + 1
    })

    setOrdemPartidosManual(novaOrdem)
  }

  const partidosOcultosLista = ordenarPartidos(partidos)
    .filter(partido => partidosOcultos[partido.nome])
    .map(partido => partido.nome)

  const mostrarTodosPartidos = () => {
    setPartidosOcultos({})
  }

  // Função para converter partidos para o formato do cenário
  const converterPartidosParaCenario = (): PartidoCenario[] => {
    const partidosOrdenados = ordenarPartidos(partidos)
    return partidosOrdenados.map(partido => ({
      nome: partido.nome,
      cor: partido.cor,
      corTexto: partido.corTexto,
      candidatos: partido.candidatos
        .filter(c => c.nome !== 'VOTOS LEGENDA')
        .map(c => ({
          nome: c.nome,
          votos: c.votos,
          genero: (c as any).genero
        })),
      votosLegenda: votosLegenda[partido.nome] || 0
    }))
  }

  // Função para salvar mudanças no cenário ativo (simples e direta)
  const salvarMudancasCenario = async () => {
    if (!cenarioAtivo) {
      alert('Nenhum cenário ativo encontrado. Tente selecionar um cenário primeiro.')
      return
    }
    
    // Evitar duplo-clique
    if (saveEmAndamentoRef.current) return
    saveEmAndamentoRef.current = true
    setSalvandoMudancas(true)
    
    // Garantir cache do userId antes de salvar
    if (userIdRef.current) service.preWarmUserIdCache(userIdRef.current)
    
    try {
      const partidosConvertidos = converterPartidosParaCenario()
      await service.atualizarCenario(cenarioAtivo.id, partidosConvertidos, quociente)
      
      setCenarioAtivo(prev => prev ? { ...prev, atualizadoEm: new Date().toISOString(), quocienteEleitoral: quociente } : null)
      mostrarNotificacaoAutoSave(`Mudanças salvas no cenário "${cenarioAtivo.nome}"`)
    } catch (error: unknown) {
      const err = error as Error
      if (err?.message?.includes('Timeout')) {
        alert('O salvamento demorou muito. Verifique sua conexão e tente novamente.')
      } else {
        alert('Erro ao salvar mudanças. Tente novamente.')
      }
    } finally {
      saveEmAndamentoRef.current = false
      setSalvandoMudancas(false)
    }
  }

  // Função para atualizar apenas o estado local
  const updateLocalState = (partidoIdx: number, candidatoIdx: number, field: 'nome' | 'votos', value: string) => {
    setPartidos(prev => prev.map((p, i) => {
      if (i !== partidoIdx) return p
      const candidatos = p.candidatos.map((c, idx) => {
        if (idx !== candidatoIdx) return c
        if (field === 'nome') {
          return { ...c, nome: value }
        }
        let votos = parseInt(value.replace(/\D/g, ''), 10) || 0
        if (votos < 0) votos = 0
        return { ...c, votos }
      })
      return { ...p, candidatos }
    }))
  }

  // Função para iniciar edição de nome
  const startEditingName = (partidoIdx: number, candidatoIdx: number) => {
    const candidato = partidos[partidoIdx]?.candidatos[candidatoIdx]
    if (candidato) {
      setEditingName({ partidoIdx, candidatoIdx, tempValue: candidato.nome })
      setHoveredRow({ partidoIdx, candidatoIdx })
    }
  }

  // Função para salvar nome (só atualiza estado local + agenda auto-save)
  const saveNameChange = (partidoIdx: number, candidatoIdx: number) => {
    if (!editingName || editingName.partidoIdx !== partidoIdx || editingName.candidatoIdx !== candidatoIdx) {
      setEditingName(null)
      setHoveredRow(null)
      return
    }

    const oldNome = partidos[partidoIdx]?.candidatos[candidatoIdx]?.nome ?? ''
    const newNome = editingName.tempValue.trim()
    
    if (newNome && newNome !== oldNome) {
      setPartidos(prev => prev.map((p, i) => {
        if (i !== partidoIdx) return p
        return {
          ...p,
          candidatos: p.candidatos.map((c, idx) => idx === candidatoIdx ? { ...c, nome: newNome } : c)
        }
      }))
    }
    
    setEditingName(null)
    setHoveredRow(null)
  }

  // Função para salvar votos (só atualiza estado local - salva via botão "Salvar Mudanças")
  const saveVotosChange = (partidoIdx: number, candidatoIdx: number, votos: number) => {
    setPartidos(prev => prev.map((p, i) => {
      if (i !== partidoIdx) return p
      return {
        ...p,
        candidatos: p.candidatos.map((c, idx) => idx === candidatoIdx ? { ...c, votos } : c)
      }
    }))
  }

  // Soma dos votos e cálculo da projeção
  const getVotosProjetados = (candidatos: { votos: number; nome: string }[], partidoNome: string) => {
    const votosLegendaPartido = votosLegenda[partidoNome] || 0
    return candidatos
      .filter(c => c.nome !== 'VOTOS LEGENDA')
      .reduce((acc, c) => acc + c.votos, 0) + votosLegendaPartido
  }

  // Calcular 80% do Quociente Eleitoral
  const getQuocienteMinimo = () => {
    return quociente * 0.8
  }

  // Verificar se partido atingiu o mínimo de 80% do quociente
  const partidoAtingiuMinimo = (partidoNome: string) => {
    const votosProjetados = getVotosProjetados(
      partidos.find(p => p.nome === partidoNome)?.candidatos || [], 
      partidoNome
    )
    const quocienteMinimo = getQuocienteMinimo()
    return votosProjetados >= quocienteMinimo
  }

  const getProjecaoEleitos = (votosTotal: number) => (votosTotal / quociente).toFixed(2)

  const indicadoresSobraPorPartido = useMemo(() => {
    const rows = partidos.map((partido) => ({
      nome: partido.nome,
      votosTotal: getVotosProjetados(partido.candidatos, partido.nome),
      atingiuMinimo: partidoAtingiuMinimo(partido.nome),
    }))
    const escopo = isChapasEstaduais ? 'estadual' : 'federal'
    const labels: Record<string, NonNullable<ReturnType<typeof buildSegundaVagaFeedbackLabel>>> = {}
    const rawMap: Record<string, SegundaVagaPartidoResult> = {}
    for (const p of partidos) {
      const raw = calcularDistanciaProximaVagaPartido(rows, quociente, numVagas, (nome) => nome === p.nome)
      rawMap[p.nome] = raw
      const label = buildSegundaVagaFeedbackLabel(raw, {
        escopo,
        simulacao: {
          partidosRows: rows,
          quociente,
          numVagas,
          nomePartidoAlvo: p.nome,
        },
      })
      if (label) labels[p.nome] = label
    }
    return { labels, rawMap }
  }, [partidos, votosLegenda, quociente, numVagas, isChapasEstaduais])

  const feedbackSegundaVagaPorPartido = indicadoresSobraPorPartido.labels
  const margemSobraRawPorPartido = indicadoresSobraPorPartido.rawMap

  // Calcular vagas diretas
  const calcularVagasDiretas = (votosTotal: number) => {
    return Math.floor(votosTotal / quociente)
  }

  // MÉTODO D'HONDT CORRETO
  const calcularDistribuicaoDHondt = () => {
    const VAGAS_TOTAIS = numVagas
    
    const partidosElegiveis = partidos.filter(partido => partidoAtingiuMinimo(partido.nome))
    
    const partidosComVagas = partidosElegiveis.map(partido => {
      const votosTotal = getVotosProjetados(partido.candidatos, partido.nome)
      const vagasDiretas = calcularVagasDiretas(votosTotal)
      
      return {
        partido: partido.nome,
        votosTotal,
        vagasObtidas: vagasDiretas,
        vagasDiretas: vagasDiretas
      }
    })
    
    const vagasDistribuidas = partidosComVagas.reduce((total, p) => total + p.vagasObtidas, 0)
    const vagasRestantes = VAGAS_TOTAIS - vagasDistribuidas
    
    const historicoSobras = []
    
    for (let i = 0; i < vagasRestantes; i++) {
      const quocientesPartidarios = partidosComVagas.map(p => ({
        partido: p.partido,
        quocientePartidario: p.votosTotal / (p.vagasObtidas + 1)
      }))
      
      quocientesPartidarios.sort((a, b) => b.quocientePartidario - a.quocientePartidario)
      
      const ganhador = quocientesPartidarios[0]
      
      if (ganhador && ganhador.partido) {
        historicoSobras.push({
          rodada: i + 1,
          partido: ganhador.partido,
          quocientePartidario: ganhador.quocientePartidario,
          vaga: vagasDistribuidas + i + 1
        })
        
        const partidoGanhador = partidosComVagas.find(p => p.partido === ganhador.partido)
        if (partidoGanhador) {
          partidoGanhador.vagasObtidas++
        }
      } else {
        break
      }
    }
    
    return {
      partidosComVagas,
      vagasDistribuidas,
      vagasRestantes,
      historicoSobras,
      totalVagas: VAGAS_TOTAIS
    }
  }

  // Calcular sobras
  const calcularSobras = () => {
    const partidosElegiveis = partidos.filter(partido => partidoAtingiuMinimo(partido.nome) && !partidosOcultos[partido.nome])
    
    const resultados = partidos
      .filter(partido => !partidosOcultos[partido.nome])
      .map(partido => {
        const votosTotal = getVotosProjetados(partido.candidatos, partido.nome)
        const vagasDiretas = calcularVagasDiretas(votosTotal)
        const divisao = votosTotal / quociente
        const atingiuMinimo = partidoAtingiuMinimo(partido.nome)
        
        const quocientePartidario = atingiuMinimo ? votosTotal / (vagasDiretas + 1) : 0
        
        return {
          partido: partido.nome,
          votosTotal,
          vagasDiretas,
          sobra: quocientePartidario,
          divisao,
          projecaoEleitos: divisao.toFixed(2),
          atingiuMinimo,
          quocientePartidario
        }
      })

    const ordenadosPorSobras = resultados
      .filter(r => r.atingiuMinimo && r.quocientePartidario !== undefined)
      .sort((a, b) => (b.quocientePartidario || 0) - (a.quocientePartidario || 0))
    
    return {
      resultados,
      ordenadosPorSobras,
      maiorSobra: ordenadosPorSobras[0]?.quocientePartidario || 0
    }
  }

  // Simular distribuição completa
  const simularDistribuicaoCompleta = () => {
    return calcularDistribuicaoDHondt()
  }

  // Função genérica para separar candidatos por gênero
  const separarCandidatosPorGenero = (candidatos: { nome: string; votos: number; genero?: string }[]) => {
    const candidatosFiltrados = candidatos.filter(c => c.nome !== 'VOTOS LEGENDA')
    
    const homens = candidatosFiltrados
      .filter(c => c.genero !== 'mulher')
      .sort((a, b) => b.votos - a.votos)
    
    const mulheres = candidatosFiltrados
      .filter(c => c.genero === 'mulher')
      .sort((a, b) => b.votos - a.votos)
    
    return { homens, mulheres }
  }

  // Funções específicas
  const separarCandidatosPT = (candidatos: { nome: string; votos: number; genero?: string }[]) => {
    return separarCandidatosPorGenero(candidatos)
  }

  const separarCandidatosPSDMDB = (candidatos: { nome: string; votos: number; genero?: string }[]) => {
    return separarCandidatosPorGenero(candidatos)
  }

  const separarCandidatosPP = (candidatos: { nome: string; votos: number; genero?: string }[]) => {
    return separarCandidatosPorGenero(candidatos)
  }

  const separarCandidatosRepublicanos = (candidatos: { nome: string; votos: number; genero?: string }[]) => {
    return separarCandidatosPorGenero(candidatos)
  }

  const separarCandidatosPodemos = (candidatos: { nome: string; votos: number; genero?: string }[]) => {
    return separarCandidatosPorGenero(candidatos)
  }

  // Função para excluir candidato
  const handleExcluirCandidato = async (partidoIdx: number, candidatoIdx: number) => {
    try {
      if (!cenarioAtivo) {
        throw new Error('Cenário base não encontrado')
      }
      
      setPartidos(prev => prev.map((p, i) => {
        if (i !== partidoIdx) return p
        return {
          ...p,
          candidatos: p.candidatos.filter((_, idx) => idx !== candidatoIdx)
        }
      }))

      const partidosConvertidos = converterPartidosParaCenario()
      await service.atualizarCenario(cenarioAtivo.id, partidosConvertidos, cenarioAtivo.quocienteEleitoral)
      mostrarNotificacaoAutoSave('Candidato excluído com sucesso')
    } catch (error) {
      await carregarDadosSupabase()
      alert('Candidato não encontrado. Dados foram recarregados automaticamente.')
    }
  }

  // Função para excluir partido completo
  const handleExcluirPartido = async (partidoNome: string) => {
    try {
      if (!cenarioAtivo) {
        throw new Error('Cenário base não encontrado')
      }
      
      setPartidos(prev => prev.filter(p => p.nome !== partidoNome))
      setOrdemPartidosManual(prev => {
        const proximo = { ...prev }
        delete proximo[partidoNome]
        return proximo
      })
      
      setVotosLegenda(prev => {
        const novo = { ...prev }
        delete novo[partidoNome]
        return novo
      })

      const partidosConvertidos = converterPartidosParaCenario().filter(p => p.nome !== partidoNome)
      await service.atualizarCenario(cenarioAtivo.id, partidosConvertidos, cenarioAtivo.quocienteEleitoral)
      mostrarNotificacaoAutoSave(`Partido ${partidoNome} excluído com sucesso`)
    } catch (error) {
      await carregarDadosSupabase()
      alert('Erro ao excluir partido. Dados foram recarregados automaticamente.')
    }
  }

  // Função para adicionar novo partido
  const handleAdicionarPartido = async () => {
    if (!novoPartido.nome.trim()) {
      alert('Por favor, digite o nome do partido')
      return
    }

    const partidoExistente = partidos.find(p => p.nome === novoPartido.nome)
    if (partidoExistente) {
      alert('Este partido já existe!')
      return
    }

    setSalvandoPartido(true)
    
    try {
      if (!cenarioAtivo) {
        throw new Error('Cenário base não encontrado')
      }
      
      const novoPartidoObj: PartidoLocal = {
        nome: novoPartido.nome,
        cor: novoPartido.cor,
        corTexto: novoPartido.corTexto,
        candidatos: []
      }
      
      const partidosAtualizados = [...partidos, novoPartidoObj]
      const partidosOrdenados = ordenarPartidos(partidosAtualizados)
      const partidosConvertidos = partidosOrdenados.map(partido => ({
        nome: partido.nome,
        cor: partido.cor,
        corTexto: partido.corTexto,
        candidatos: partido.candidatos.map(c => ({
          nome: c.nome,
          votos: c.votos,
          genero: (c as any).genero
        })),
        votosLegenda: votosLegenda[partido.nome] || 0
      }))
      
      setPartidos(partidosAtualizados)
      setOrdemPartidosManual(construirMapaOrdem(ordenarPartidos(partidosAtualizados)))
      
      await service.atualizarCenario(cenarioAtivo.id, partidosConvertidos, cenarioAtivo.quocienteEleitoral)
      
      setNovoPartido({ nome: '', cor: 'bg-border-card', corTexto: 'text-text-primary' })
      setDialogNovoPartidoAberto(false)
      
      mostrarNotificacaoAutoSave(`Partido ${novoPartido.nome} adicionado com sucesso`)
    } catch (error) {
      await carregarDadosSupabase()
      alert('Erro ao adicionar partido. Dados foram recarregados automaticamente.')
    } finally {
      setSalvandoPartido(false)
    }
  }

  const handleAbrirEditarPartido = (nomeAtual: string) => {
    setDialogEditarPartidoAberto(nomeAtual)
    setNomePartidoEdicao(nomeAtual)
  }

  const handleSalvarEdicaoPartido = () => {
    if (!dialogEditarPartidoAberto) return

    const nomeAtual = dialogEditarPartidoAberto
    const novoNome = nomePartidoEdicao.trim()

    if (!novoNome) {
      alert('Digite um nome válido para o partido.')
      return
    }

    if (novoNome === nomeAtual) {
      setDialogEditarPartidoAberto(null)
      setNomePartidoEdicao('')
      return
    }

    const duplicado = partidos.some(
      (p) => p.nome.toUpperCase() === novoNome.toUpperCase() && p.nome !== nomeAtual
    )
    if (duplicado) {
      alert('Já existe um partido com esse nome.')
      return
    }

    const partidosAtualizados = partidos.map((partido) =>
      partido.nome === nomeAtual ? { ...partido, nome: novoNome } : partido
    )

    const votosLegendaAtualizados = { ...votosLegenda }
    if (Object.prototype.hasOwnProperty.call(votosLegendaAtualizados, nomeAtual)) {
      votosLegendaAtualizados[novoNome] = votosLegendaAtualizados[nomeAtual]
      delete votosLegendaAtualizados[nomeAtual]
    }

    const votosLegendaTempAtualizados = { ...votosLegendaTemp }
    if (Object.prototype.hasOwnProperty.call(votosLegendaTempAtualizados, nomeAtual)) {
      votosLegendaTempAtualizados[novoNome] = votosLegendaTempAtualizados[nomeAtual]
      delete votosLegendaTempAtualizados[nomeAtual]
    }

    const partidosOcultosAtualizados = { ...partidosOcultos }
    if (Object.prototype.hasOwnProperty.call(partidosOcultosAtualizados, nomeAtual)) {
      partidosOcultosAtualizados[novoNome] = partidosOcultosAtualizados[nomeAtual]
      delete partidosOcultosAtualizados[nomeAtual]
    }

    setPartidos(partidosAtualizados)
    setOrdemPartidosManual(prev => {
      const proximo = { ...prev }
      const ordemAtual = proximo[nomeAtual]
      delete proximo[nomeAtual]
      if (typeof ordemAtual === 'number' && Number.isFinite(ordemAtual)) {
        proximo[novoNome] = ordemAtual
      }
      return proximo
    })
    setVotosLegenda(votosLegendaAtualizados)
    setVotosLegendaTemp(votosLegendaTempAtualizados)
    setPartidosOcultos(partidosOcultosAtualizados)

    setDialogEditarPartidoAberto(null)
    setNomePartidoEdicao('')
    mostrarNotificacaoAutoSave(`Nome alterado para ${novoNome}. Clique em "Salvar Mudanças" para persistir.`)
  }

  // Função para adicionar novo candidato
  const handleAdicionarCandidato = async (partidoIdx: number) => {
    if (!novoCandidato.nome.trim()) {
      alert('Por favor, digite o nome do candidato')
      return
    }

    setSalvandoCandidato(true)
    const partido = partidos[partidoIdx]
    
    try {
      const candidatoExistente = partido.candidatos.find(c => c.nome === novoCandidato.nome)
      if (candidatoExistente) {
        alert('Este candidato já existe no partido!')
        return
      }

      if (!cenarioAtivo) {
        throw new Error('Cenário base não encontrado')
      }
      
      setPartidos(prev => prev.map((p, i) => {
        if (i !== partidoIdx) return p
        
        const candidatosAtuais = [...p.candidatos]
        
        const candidatoComGenero = { 
          nome: novoCandidato.nome, 
          votos: novoCandidato.votos,
          genero: novoCandidato.genero 
        }
        
        if (novoCandidato.genero === 'mulher') {
          const ultimaMulherIndex = candidatosAtuais.findLastIndex(c => c.genero === 'mulher')
          
          if (ultimaMulherIndex === -1) {
            candidatosAtuais.push(candidatoComGenero)
          } else {
            candidatosAtuais.splice(ultimaMulherIndex + 1, 0, candidatoComGenero)
          }
        } else {
          const primeiraMulherIndex = candidatosAtuais.findIndex(c => c.genero === 'mulher')
          
          if (primeiraMulherIndex === -1) {
            candidatosAtuais.push(candidatoComGenero)
          } else {
            candidatosAtuais.splice(primeiraMulherIndex, 0, candidatoComGenero)
          }
        }
        
        return {
          ...p,
          candidatos: candidatosAtuais
        }
      }))

      const partidosConvertidos = converterPartidosParaCenario()
      await service.atualizarCenario(cenarioAtivo.id, partidosConvertidos, cenarioAtivo.quocienteEleitoral)

      setNovoCandidato({ nome: '', votos: 0, genero: 'homem' })
      setDialogAberto(null)
      
      mostrarNotificacaoAutoSave('Candidato adicionado com sucesso')
    } catch (error) {
      alert('Erro ao adicionar candidato. Tente novamente.')
    } finally {
      setSalvandoCandidato(false)
    }
  }

  // Função para verificar se o candidato atingiu 20% do quociente
  const candidatoAtingiuMinimo = (votos: number) => {
    return votos >= (quociente * 0.2)
  }

  // Função para calcular os candidatos eleitos
  const calcularCandidatosEleitos = () => {
    try {
      const simulacao = simularDistribuicaoCompleta()
      const candidatosEleitos: Array<{
        partido: string
        nome: string
        votos: number
        posicao: number
        tipoEleicao: 'direta' | 'sobra'
        atingiuMinimo: boolean
      }> = []

      if (!simulacao || !simulacao.partidosComVagas) {
        return []
      }

      simulacao.partidosComVagas.forEach(partidoInfo => {
        if (!partidoInfo || !partidoInfo.partido || typeof partidoInfo.vagasObtidas !== 'number') {
          return
        }

        const partido = partidos.find(p => p.nome === partidoInfo.partido)
        if (!partido || partidoInfo.vagasObtidas === 0) return

        const candidatosValidos = partido.candidatos.filter(c => c.nome !== 'VOTOS LEGENDA')
        
        const candidatosComMinimo = candidatosValidos.filter(c => candidatoAtingiuMinimo(c.votos))
        const candidatosSemMinimo = candidatosValidos.filter(c => !candidatoAtingiuMinimo(c.votos))
        
        const candidatosComMinimoOrdenados = [...candidatosComMinimo].sort((a, b) => b.votos - a.votos)
        const candidatosSemMinimoOrdenados = [...candidatosSemMinimo].sort((a, b) => b.votos - a.votos)
        
        let candidatosSelecionados: Array<{candidato: any, atingiuMinimo: boolean}> = []
        
        for (let i = 0; i < partidoInfo.vagasObtidas && i < candidatosComMinimoOrdenados.length; i++) {
          candidatosSelecionados.push({
            candidato: candidatosComMinimoOrdenados[i],
            atingiuMinimo: true
          })
        }
        
        const vagasRestantes = partidoInfo.vagasObtidas - candidatosSelecionados.length
        if (vagasRestantes > 0) {
          for (let i = 0; i < vagasRestantes && i < candidatosSemMinimoOrdenados.length; i++) {
            candidatosSelecionados.push({
              candidato: candidatosSemMinimoOrdenados[i],
              atingiuMinimo: false
            })
          }
        }
        
        candidatosSelecionados.forEach((selecao, index) => {
          const candidato = selecao.candidato
          if (candidato && candidato.nome) {
            candidatosEleitos.push({
              partido: partido.nome,
              nome: candidato.nome,
              votos: candidato.votos || 0,
              posicao: index + 1,
              tipoEleicao: index < calcularVagasDiretas(partidoInfo.votosTotal || 0) ? 'direta' : 'sobra',
              atingiuMinimo: selecao.atingiuMinimo
            })
          }
        })
      })

      return candidatosEleitos.sort((a, b) => {
        if (a.partido !== b.partido) return a.partido.localeCompare(b.partido)
        return b.votos - a.votos
      })
    } catch (error) {
      return []
    }
  }

  // Análise simples do Republicanos (REPUBLICANOS, REPUB, coligações)
  const analisarRepublicanos = () => {
    const partido = encontrarPartidoRepublicanos(partidos)
    const partidoNome = partido?.nome ?? 'REPUBLICANOS'
    const votos = partido ? getVotosProjetados(partido.candidatos, partido.nome) : 0
    const minimo80 = getQuocienteMinimo()
    const atingiuMinimo = votos >= minimo80
    const vagasDiretas = calcularVagasDiretas(votos)

    const simulacao = simularDistribuicaoCompleta()
    const infoPartidoSim = simulacao.partidosComVagas.find((p) =>
      nomePartidoEhRepublicanos(p.partido)
    )
    const vagasTotaisPrevistas = infoPartidoSim?.vagasObtidas || 0
    const vagasSobra = vagasTotaisPrevistas - vagasDiretas

    const cenarios = {
      atual: {
        votos,
        vagasDiretas,
        vagasSobra,
        vagasTotais: vagasTotaisPrevistas,
        elegivel: atingiuMinimo
      }
    }

    const riscos: Array<{
      partido: string
      votosAtuais: number
      deltaParaDireta: number
      deltaParaSobra: number
      deltaMinimo: number
      elegivel: boolean
    }> = []
    const adversarios = partidos.filter((p) => !nomePartidoEhRepublicanos(p.nome))

    adversarios.forEach(adversario => {
      const votosAdv = getVotosProjetados(adversario.candidatos, adversario.nome)
      const vagasDiretasAdv = calcularVagasDiretas(votosAdv)
      const minimo80Adv = getQuocienteMinimo()
      const atingiuMinimoAdv = votosAdv >= minimo80Adv

      const deltaParaDireta = Math.max(0, Math.ceil(quociente - votosAdv))

      let deltaParaSobra = Infinity
      if (atingiuMinimoAdv && vagasSobra > 0) {
        const qRepublicanos = votos / (vagasDiretas + 1)
        const qAdversario = votosAdv / (vagasDiretasAdv + 1)
        if (qAdversario < qRepublicanos) {
          deltaParaSobra = Math.max(0, Math.ceil(qRepublicanos * (vagasDiretasAdv + 1) - votosAdv))
        } else {
          deltaParaSobra = 0
        }
      }

      riscos.push({
        partido: adversario.nome,
        votosAtuais: votosAdv,
        deltaParaDireta,
        deltaParaSobra,
        deltaMinimo: Math.min(deltaParaDireta, deltaParaSobra),
        elegivel: atingiuMinimoAdv
      })
    })

    riscos.sort((a, b) => a.deltaMinimo - b.deltaMinimo)

    return {
      cenarios,
      riscos,
      conclusao:
        vagasTotaisPrevistas > 0
          ? `${partidoNome} elege ${vagasTotaisPrevistas} candidato(s) (${vagasDiretas} diretas + ${vagasSobra} sobras)`
          : `${partidoNome} não elege ninguém`,
    }
  }

  const handleGerarPdf = () => {
    if (!dadosCarregados || exportandoPdf) return

    setExportandoPdf(true)
    try {
      const partidosVis = ordenarPartidos(partidos).filter((p) => !partidosOcultos[p.nome])
      const sim = simularDistribuicaoCompleta()
      const eleitos = calcularCandidatosEleitos()
      const { ordenadosPorSobras } = calcularSobras()
      const qMin = getQuocienteMinimo()

      const totalVotos = partidosVis.reduce(
        (s, p) => s + getVotosProjetados(p.candidatos, p.nome),
        0
      )
      const numElegiveis = partidosVis.filter((p) => partidoAtingiuMinimo(p.nome)).length

      const partidosDetalhe = partidosVis.map((p) => {
        const { homens, mulheres } = separarCandidatosPorGenero(p.candidatos)
        const chip = feedbackSegundaVagaPorPartido[p.nome]
        const notas = chip?.notaImpacto
          ? chip.notaImpacto.split('\n').map((l) => l.trim()).filter(Boolean)
          : []
        const vp = getVotosProjetados(p.candidatos, p.nome)
        return {
          nome: p.nome,
          elegivel: partidoAtingiuMinimo(p.nome),
          votosProjetados: vp,
          projecaoEleitos: getProjecaoEleitos(vp),
          votosLegenda: votosLegenda[p.nome] || 0,
          homens: homens.map((c, i) => ({ ordem: i + 1, nome: c.nome, votos: c.votos })),
          mulheres: mulheres.map((c, i) => ({ ordem: i + 1, nome: c.nome, votos: c.votos })),
          disputaLinha1: chip?.text ?? 'Sem indicador de disputa de sobra para este partido.',
          disputaLinha2: chip?.segundaLinha,
          disputaNotasLinhas: notas,
        }
      })

      const tabelaSobras = ordenadosPorSobras.map((r) => ({
        partido: r.partido,
        votosTotal: r.votosTotal,
        vagasDiretas: r.vagasDiretas,
        projecaoEleitos: r.projecaoEleitos,
        qp: (r.quocientePartidario ?? 0).toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
      }))

      const eleitosLinhas = eleitos.map((e) => ({
        partido: e.partido,
        posicao: e.posicao,
        nome: e.nome,
        votos: e.votos,
        tipoEleicao: e.tipoEleicao,
      }))

      gerarRelatorioChapasPdf(
        {
          tipo: isChapasEstaduais ? 'estaduais' : 'federais',
          cenarioNome: cenarioAtivo?.nome ?? 'Sem nome',
          quociente,
          quocienteMinimo: qMin,
          numVagas,
          totalVotos,
          numElegiveis,
          numPartidosVisiveis: partidosVis.length,
          partidosDetalhe,
          tabelaSobras,
          eleitos: eleitosLinhas,
          distribuicao: {
            vagasDiretas: sim.vagasDistribuidas,
            vagasSobras: sim.vagasRestantes,
            vagasPorPartido: sim.partidosComVagas.map((x) => ({
              partido: x.partido,
              vagas: x.vagasObtidas,
            })),
          },
        },
        `Chapas-Relatorio-${new Date().toISOString().slice(0, 10)}`
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao gerar PDF.'
      alert(`Falha ao gerar PDF: ${message}`)
    } finally {
      setExportandoPdf(false)
    }
  }

  return (
    <div className={cn('w-full', embedded ? 'min-w-0' : cn('min-h-screen', pageShellClass))}>
      <div className={`w-full py-4 ${modoImpressao ? 'px-3 sm:px-5' : embedded ? 'px-0' : 'px-4 sm:px-6 lg:px-8'}`}>
        {/* Notificação de auto-save */}
        {notificacaoAutoSave && (
          <div className="fixed top-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-status-success px-4 py-2 text-white shadow-lg">
            <Check className="h-4 w-4" />
            <span className="text-sm">{notificacaoAutoSave}</span>
          </div>
        )}

        {/* Indicador de carregamento / erro com retry */}
        {!dadosCarregados && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-surface rounded-lg p-6 flex flex-col items-center gap-4 max-w-sm">
              {erroCarregamento ? (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-status-error/15">
                    <span className="text-xl font-bold text-status-error">!</span>
                  </div>
                  <span className="text-text-primary text-center text-sm">
                    Não foi possível carregar os dados.<br/>
                    <span className="text-muted text-xs">{erroCarregamento}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setErroCarregamento(null)
                      carregarDadosIniciais()
                    }}
                    className={sidebarPrimaryCTAButtonClass(isCockpit, 'text-sm')}
                  >
                    Tentar novamente
                  </button>
                </>
              ) : (
                <>
                  <RefreshCw className={cn('h-8 w-8 animate-spin', accentTextClass)} />
                  <span className="text-text-primary">Carregando dados...</span>
                </>
              )}
            </div>
          </div>
        )}
        
        <div
          ref={fullscreenRef}
          className={cn(
            isFullscreen ? cn('max-h-screen overflow-y-auto', fullscreenShellClass) : 'bg-transparent',
            'transition-all duration-300'
          )}
        >
          <div id="chapas-pdf-content" className={cn('w-full space-y-3', isFullscreen ? 'py-1' : 'py-1')}>
            {/* Toolbar compacta: cenários + ações (1 linha) */}
            <div
              data-chapas-pdf-toolbar
              className="flex flex-col gap-2 rounded-[10px] border border-[#EAEAE5] bg-white px-3 py-2 shadow-sm lg:flex-row lg:items-center lg:justify-between"
            >
              <div
                data-chapas-cenarios-wrap
                data-cenario-ativo={cenarioAtivo?.nome ?? '—'}
                className="min-w-0 flex-1"
              >
                <ChapasCenariosBarra
                  escopoLabel={isChapasEstaduais ? 'Estadual' : 'Federal'}
                  service={service}
                  cenariosIniciais={cenariosCarregados ? cenariosLista : undefined}
                  cenarioAtivoId={cenarioAtivo?.id}
                  carregandoExterno={!cenariosCarregados}
                  onListaAlterada={setCenariosLista}
                  onCenarioChange={(cenario) => {
                    setCenarioAtivo(cenario)
                    const partidosOrdenados = ordenarPartidos(cenario.partidos)
                    setPartidos(partidosOrdenados)
                    setOrdemPartidosManual(construirMapaOrdem(cenario.partidos))
                    setQuociente(cenario.quocienteEleitoral)
                    const votosLegendaTemp: { [partido: string]: number } = {}
                    cenario.partidos.forEach((partido) => {
                      if (partido.votosLegenda) {
                        votosLegendaTemp[partido.nome] = partido.votosLegenda
                      }
                    })
                    setVotosLegenda(votosLegendaTemp)
                  }}
                  onCenarioDeleted={() => {
                    void carregarDadosSupabase()
                  }}
                  onCenarioClick={async (cenarioId) => {
                    if (carregandoCenario) return
                    setCarregandoCenario(true)
                    try {
                      const novoCenario = await service.carregarCenario(cenarioId)
                      if (novoCenario) {
                        setCenarioAtivo(novoCenario)
                        const partidosOrdenados = ordenarPartidos(novoCenario.partidos)
                        setPartidos(partidosOrdenados)
                        setOrdemPartidosManual(construirMapaOrdem(novoCenario.partidos))
                        setQuociente(novoCenario.quocienteEleitoral)
                        const votosLegendaTemp: { [partido: string]: number } = {}
                        novoCenario.partidos.forEach((partido) => {
                          if (partido.votosLegenda) {
                            votosLegendaTemp[partido.nome] = partido.votosLegenda
                          }
                        })
                        setVotosLegenda(votosLegendaTemp)
                        mostrarNotificacaoAutoSave(`Cenário "${novoCenario.nome}" carregado`)
                      }
                    } catch {
                      alert('Erro ao carregar cenário. Tente novamente.')
                    } finally {
                      setCarregandoCenario(false)
                    }
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                <button
                  type="button"
                  onClick={handleGerarPdf}
                  disabled={exportandoPdf || !dadosCarregados}
                  title="Baixar relatório em PDF"
                  className={controlButtonClass}
                >
                  {exportandoPdf ? (
                    <RefreshCw className={cn(tseBotaoIconeClass, 'animate-spin')} />
                  ) : (
                    <Printer className={tseBotaoIconeClass} />
                  )}
                  {exportandoPdf ? 'Gerando…' : 'Gerar PDF'}
                </button>
                <Link
                  href={isChapasEstaduais ? CHAPA_FEDERAL_HREF : CHAPA_ESTADUAL_HREF}
                  title={isChapasEstaduais ? 'Ir para Chapa Federal' : 'Ir para Chapa Estadual'}
                  className={controlButtonClass}
                >
                  <ArrowRightLeft className={tseBotaoIconeClass} />
                  {isChapasEstaduais ? 'Federal' : 'Estadual'}
                </Link>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Sair de tela cheia' : 'Expandir visualização'}
                  className={controlButtonClass}
                >
                  {isFullscreen ? (
                    <Minimize2 className={tseBotaoIconeClass} />
                  ) : (
                    <Maximize2 className={tseBotaoIconeClass} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={salvarMudancasCenario}
                  disabled={salvandoMudancas}
                  className={tseBotaoAmareloClass}
                >
                  {salvandoMudancas ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {salvandoMudancas ? 'Salvando…' : 'Salvar mudanças'}
                </button>
              </div>
            </div>

            {/* Resumo executivo — faixa única */}
            {(() => {
              const simulacaoResumo = calcularDistribuicaoDHondt()
              const partidosVisiveis = partidos.filter((p) => !partidosOcultos[p.nome])
              const elegiveis = partidosVisiveis.filter((p) => partidoAtingiuMinimo(p.nome)).length
              const totalVotos = partidosVisiveis.reduce(
                (total, partido) => total + getVotosProjetados(partido.candidatos, partido.nome),
                0,
              )
              const distOrdenada = [...simulacaoResumo.partidosComVagas].sort(
                (a, b) => b.vagasObtidas - a.vagasObtidas || a.partido.localeCompare(b.partido, 'pt-BR'),
              )
              return (
                <div className="flex flex-col gap-2 rounded-[10px] border border-[#EAEAE5] bg-white px-3 py-2.5 shadow-sm xl:flex-row xl:items-center xl:gap-0">
                  <div className="flex min-w-0 flex-1 flex-wrap items-stretch gap-y-2">
                    <div className="flex flex-col justify-center gap-0.5 px-2.5 py-0.5">
                      <span className="text-[10px] leading-none text-[var(--tse-muted)]">Vagas</span>
                      <input
                        type="number"
                        value={numVagas}
                        onChange={(e) => setNumVagas(Math.max(1, parseInt(e.target.value) || 10))}
                        className={cn(
                          'w-10 border-b border-[#E5E5DF] bg-transparent text-[16px] font-black leading-none tabular-nums outline-none',
                          accentBorderFocusClass,
                        )}
                        min="1"
                        max="40"
                      />
                    </div>
                    <span className="hidden w-px self-stretch bg-[#EEEEEE] sm:block" aria-hidden />
                    <div className="flex flex-col justify-center gap-0.5 px-2.5 py-0.5">
                      <span className="text-[10px] leading-none text-[var(--tse-muted)]">QE (2026)</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9.]*"
                        value={quociente.toLocaleString('pt-BR')}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\./g, '')
                          const num = Number(raw)
                          if (!isNaN(num) && num >= 0) setQuociente(num)
                        }}
                        className={cn(
                          'w-[5.5rem] border-b border-[#E5E5DF] bg-transparent text-[16px] font-black leading-none tabular-nums outline-none',
                          accentBorderFocusClass,
                        )}
                      />
                    </div>
                    <span className="hidden w-px self-stretch bg-[#EEEEEE] sm:block" aria-hidden />
                    <div className="flex flex-col justify-center gap-0.5 px-2.5 py-0.5">
                      <span className="text-[10px] leading-none text-[var(--tse-muted)]">Mínimo partidário</span>
                      <span className="text-[16px] font-black leading-none tabular-nums">
                        {getQuocienteMinimo().toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <span className="hidden w-px self-stretch bg-[#EEEEEE] sm:block" aria-hidden />
                    <div className="flex flex-col justify-center gap-0.5 px-2.5 py-0.5">
                      <span className="text-[10px] leading-none text-[var(--tse-muted)]">Partidos elegíveis</span>
                      <span className="text-[16px] font-black leading-none tabular-nums">
                        {elegiveis}/{partidosVisiveis.length}
                      </span>
                    </div>
                    <span className="hidden w-px self-stretch bg-[#EEEEEE] sm:block" aria-hidden />
                    <div className="flex flex-col justify-center gap-0.5 px-2.5 py-0.5">
                      <span className="text-[10px] leading-none text-[var(--tse-muted)]">Votos projetados</span>
                      <span className="text-[16px] font-black leading-none tabular-nums">
                        {totalVotos.toLocaleString('pt-BR')}
                      </span>
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1 border-t border-[#EEEEEE] pt-2 xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12px] font-semibold text-[var(--tse-text)]">
                          Distribuição projetada das vagas
                        </p>
                        <p className="text-[11px] text-[var(--tse-muted)]">
                          {simulacaoResumo.totalVagas} cadeiras · {simulacaoResumo.vagasDistribuidas}{' '}
                          diretas · {simulacaoResumo.vagasRestantes} por sobras
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={mostrarTodosPartidos}
                          disabled={partidosOcultosLista.length === 0}
                          className={cn(controlButtonClass, 'h-7 px-2 text-[11px]')}
                          title="Reexibir partidos ocultos"
                        >
                          <Eye className="h-3 w-3 text-[var(--tse-muted)]" />
                          Todos
                        </button>
                        <button
                          type="button"
                          onClick={() => setDialogNovoPartidoAberto(true)}
                          className={cn(controlButtonClass, 'h-7 px-2 text-[11px]')}
                        >
                          <Plus className="h-3 w-3 text-[var(--tse-muted)]" />
                          Partido
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {distOrdenada.map((p) => {
                        const accent = corPartidoHex(p.partido)
                        return (
                          <span
                            key={p.partido}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: accent,
                              color: corTextoSobrePartido(accent),
                            }}
                          >
                            {p.partido}
                            <span className="tabular-nums">{p.vagasObtidas}</span>
                          </span>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )
            })()}

          {partidosOcultosLista.length > 0 && (
            <div className={cn(innerPanelClass, 'mb-4', accentSoftBgClass)}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-text-primary">
                  Partidos ocultos ({partidosOcultosLista.length}):
                </span>
                {partidosOcultosLista.map((partidoNome) => (
                  <button
                    key={partidoNome}
                    type="button"
                    onClick={() => togglePartidoVisibilidade(partidoNome)}
                    className="inline-flex items-center gap-1 rounded-full border border-card bg-surface px-2 py-1 text-xs text-text-primary hover:bg-background"
                    title={`Mostrar ${partidoNome}`}
                  >
                    <Eye className="h-3 w-3" />
                    {partidoNome}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={mostrarTodosPartidos}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold text-text-primary',
                    accentSoftActionClass
                  )}
                >
                  Mostrar todos
                </button>
              </div>
            </div>
          )}

          {/* Grid de partidos */}
          {(() => {
            const distribuicaoGrid = calcularDistribuicaoDHondt()
            const vagasPorPartido = new Map(
              distribuicaoGrid.partidosComVagas.map((p) => [p.partido, p.vagasObtidas]),
            )
            let eleitosPorPartido = new Map<string, Set<string>>()
            try {
              eleitosPorPartido = calcularCandidatosEleitos().reduce((acc, c) => {
                if (!c?.partido || !c.nome) return acc
                const set = acc.get(c.partido) ?? new Set<string>()
                set.add(c.nome)
                acc.set(c.partido, set)
                return acc
              }, new Map<string, Set<string>>())
            } catch {
              eleitosPorPartido = new Map()
            }
            const partidosOrdenadosGrid = ordenarPartidos(partidos)
            return (
          <div
            data-chapas-partidos-grid
            className={`w-full grid gap-3 ${
              modoImpressao
                ? 'grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'
            }`}
          >
            {partidosOrdenadosGrid
              .filter(partido => !partidosOcultos[partido.nome])
              .map((partido) => {
                const partidoIdx = partidos.findIndex(p => p.nome === partido.nome)
                const posicaoAtualNaOrdem = partidosOrdenadosGrid.findIndex((p) => p.nome === partido.nome)
                
                const atingiuMinimo = partidoAtingiuMinimo(partido.nome)
                const quocienteMinimo = getQuocienteMinimo()
                const votosProjetados = getVotosProjetados(partido.candidatos, partido.nome)
                const feedbackVagasChip = feedbackSegundaVagaPorPartido[partido.nome]
                const margemRaw = margemSobraRawPorPartido[partido.nome] ?? null
                const vagasPartido = vagasPorPartido.get(partido.nome) ?? 0
                const projecaoDecimal = getProjecaoEleitos(votosProjetados)
                const eleitosSlugs = eleitosPorPartido.get(partido.nome) ?? new Set<string>()

                const estiloPartido = estiloCabecalhoPartido(partido.nome)

                return (
                  <div
                    key={partido.nome}
                    data-chapas-partido-card
                    className={cn(
                      innerPanelClass,
                      'overflow-hidden',
                      `w-full flex flex-col ${modoImpressao ? 'h-auto items-stretch' : 'h-full items-center'} ${
                        atingiuMinimo ? 'border-border-card' : 'border-status-error/50 bg-status-error/5'
                      }`
                    )}
                  >
                    {modoImpressao ? (
                      <div
                        data-chapas-partido-titulo-pdf
                        className="mb-3 w-full break-words whitespace-normal text-center text-base font-bold text-text-primary"
                      >
                        <span
                          className="inline-flex rounded-md px-2.5 py-1 text-[12px] font-bold tracking-wide"
                          style={{
                            backgroundColor: estiloPartido.accent,
                            color: corTextoSobrePartido(estiloPartido.accent),
                          }}
                        >
                          {partido.nome}
                        </span>
                      </div>
                    ) : (
                    <div
                      className={cn(
                        'mb-2 w-full px-1 py-1 text-center text-sm font-semibold',
                        atingiuMinimo ? 'text-text-primary' : 'rounded-md bg-status-error/10 text-status-error',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5 text-text-secondary">
                          <button
                            type="button"
                            onClick={() => handleMoverPartido(partido.nome, 'esquerda')}
                            className="rounded p-1 transition-colors hover:bg-black/5 hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
                            title="Mover partido para a esquerda"
                            disabled={posicaoAtualNaOrdem <= 0}
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoverPartido(partido.nome, 'direita')}
                            className="rounded p-1 transition-colors hover:bg-black/5 hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
                            title="Mover partido para a direita"
                            disabled={posicaoAtualNaOrdem >= partidos.length - 1}
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span
                          className="inline-flex max-w-[55%] truncate rounded-md px-2.5 py-1 text-[12px] font-bold tracking-wide"
                          style={{
                            backgroundColor: estiloPartido.accent,
                            color: corTextoSobrePartido(estiloPartido.accent),
                          }}
                        >
                          {partido.nome}
                        </span>
                        <div className="flex items-center gap-0.5 text-text-secondary">
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Tem certeza que deseja excluir o partido ${partido.nome} e todos os seus candidatos?`)) {
                                handleExcluirPartido(partido.nome)
                              }
                            }}
                            className="rounded p-1 text-status-error transition-colors hover:bg-status-error/10"
                            title="Remover partido"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAbrirEditarPartido(partido.nome)}
                            className="rounded p-1 transition-colors hover:bg-black/5 hover:text-text-primary"
                            title="Editar nome do partido"
                          >
                            <PenSquare className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePartidoVisibilidade(partido.nome)}
                            className="rounded p-1 transition-colors hover:bg-black/5 hover:text-text-primary"
                            title={partidosOcultos[partido.nome] ? 'Mostrar partido' : 'Ocultar partido'}
                          >
                            {partidosOcultos[partido.nome] ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {nomePartidoEhRepublicanos(partido.nome) && (
                            <button
                              type="button"
                              onClick={() => setOpenAnaliseRepublicanos(true)}
                              className="rounded p-1 transition-colors hover:bg-black/5 hover:text-text-primary"
                            >
                              <Info className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    )}
                    
                    {!atingiuMinimo && (
                      <div className="mb-2 w-full rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-center text-[11px] text-red-700">
                        <div className="font-semibold">Não atingiu o mínimo partidário</div>
                        <div className="mt-0.5 tabular-nums text-[10px]">
                          {votosProjetados.toLocaleString('pt-BR')} / {quocienteMinimo.toLocaleString('pt-BR')}
                        </div>
                      </div>
                    )}

                    <div className="mb-2 grid w-full grid-cols-2 gap-2 border-b border-[#F2F2EE] pb-2">
                      <div>
                        <p className="text-[10px] text-[var(--tse-muted)]">Votos projetados</p>
                        <p className="text-[18px] font-black leading-none tabular-nums text-[var(--tse-text)]">
                          {votosProjetados.toLocaleString('pt-BR')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-[var(--tse-muted)]">Vagas</p>
                        <p className="text-[22px] font-black leading-none tabular-nums text-[var(--tse-text)]">
                          {vagasPartido}
                        </p>
                        <p className="mt-0.5 text-[10px] tabular-nums text-[var(--tse-muted)]">
                          QP {projecaoDecimal}
                        </p>
                      </div>
                    </div>
                    
                    <div
                      data-chapas-partido-body
                      className={`w-full flex flex-col ${modoImpressao ? 'overflow-visible' : 'flex-1 overflow-y-auto'}`}
                    >
                      <div className="space-y-0.5">
                        <table className="w-full table-fixed text-xs">
                          <colgroup>
                            <col />
                            <col className="w-[4.75rem]" />
                            <col className="w-6" />
                          </colgroup>
                          <tbody>
                            {(() => {
                              const homens = partido.candidatos
                                .map((candidato, originalIdx) => ({ candidato, originalIdx }))
                                .filter(({ candidato }) => candidato.nome !== 'VOTOS LEGENDA' && candidato.genero !== 'mulher')
                                .sort((a, b) => b.candidato.votos - a.candidato.votos)
                              return homens.map(({ candidato: c, originalIdx: candidatoIdx }, idx) => {
                                const eleito = eleitosSlugs.has(c.nome)
                                return (
                                <tr 
                                  key={`homem-${c.nome}-${idx}`}
                                  className="group relative border-b border-[#F7F7F4] hover:bg-[var(--tse-bar)] transition-colors"
                                  onMouseEnter={() => setHoveredRow({ partidoIdx: partidoIdx, candidatoIdx })}
                                  onMouseLeave={() => {
                                    if (!(editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx)) {
                                      setHoveredRow(null)
                                    }
                                  }}
                                >
                                  <td className="max-w-0 py-0.5 pr-1 text-left align-middle font-normal">
                                    <div className="flex min-w-0 items-center gap-1">
                                      <span
                                        title={eleito ? 'Eleito' : undefined}
                                        className={cn(
                                          'inline-flex shrink-0 items-center justify-center text-[10px] tabular-nums',
                                          eleito
                                            ? 'h-4 min-w-4 rounded-full bg-[var(--tse-green)] px-1 font-bold text-white'
                                            : 'text-[var(--tse-muted)]',
                                        )}
                                      >
                                        {eleito ? idx + 1 : `${idx + 1}.`}
                                      </span>
                                      {modoImpressao ? (
                                        <span className="truncate text-[11px] font-medium" title={c.nome}>{c.nome}</span>
                                      ) : (
                                        <input
                                          type="text"
                                          title={c.nome}
                                          value={editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx 
                                            ? editingName.tempValue 
                                            : c.nome}
                                          onFocus={() => startEditingName(partidoIdx, candidatoIdx)}
                                          onChange={e => {
                                            if (editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx) {
                                              setEditingName({ ...editingName, tempValue: e.target.value })
                                            }
                                          }}
                                          onBlur={() => saveNameChange(partidoIdx, candidatoIdx)}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                              e.currentTarget.blur()
                                            } else if (e.key === 'Escape') {
                                              setEditingName(null)
                                              e.currentTarget.blur()
                                            }
                                          }}
                                          className={cn(
                                            'w-full min-w-0 truncate border-b border-transparent bg-transparent px-0.5 py-0.5 text-[11px] text-[var(--tse-text)] outline-none focus:border-[var(--tse-yellow)]',
                                          )}
                                        />
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-0.5 pl-1 text-right align-middle tabular-nums">
                                    {modoImpressao ? (
                                      <span className="text-[11px] font-medium">
                                        {Number(c.votos).toLocaleString('pt-BR')}
                                      </span>
                                    ) : (
                                      editVoto && editVoto.partidoIdx === partidoIdx && editVoto.candidatoIdx === candidatoIdx ? (
                                        <input
                                          type="number"
                                          min={0}
                                          value={c.votos}
                                          autoFocus
                                          onChange={e => {
                                            const value = e.target.value
                                            updateLocalState(partidoIdx, candidatoIdx, 'votos', value)
                                          }}
                                          onBlur={() => {
                                            saveVotosChange(partidoIdx, candidatoIdx, c.votos)
                                            setEditVoto(null)
                                          }}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                              saveVotosChange(partidoIdx, candidatoIdx, c.votos)
                                              setEditVoto(null)
                                            }
                                          }}
                                          className="w-full border-b border-[var(--tse-yellow)] bg-transparent py-0.5 text-right text-[11px] outline-none"
                                        />
                                      ) : (
                                        <span
                                          className="cursor-pointer select-text text-[11px]"
                                          onClick={() => setEditVoto({ partidoIdx: partidoIdx, candidatoIdx })}
                                        >
                                          {Number(c.votos).toLocaleString('pt-BR')}
                                        </span>
                                      )
                                    )}
                                  </td>
                                  <td className="w-6 py-0.5 pl-0.5 text-right align-middle">
                                    {(hoveredRow?.partidoIdx === partidoIdx && hoveredRow?.candidatoIdx === candidatoIdx) || 
                                     (editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx) ? (
                                      <button
                                        onClick={() => {
                                          if (confirm(`Tem certeza que deseja excluir o candidato ${c.nome}?`)) {
                                            handleExcluirCandidato(partidoIdx, candidatoIdx)
                                          }
                                        }}
                                        className="rounded p-0.5 text-red-600 hover:bg-red-50"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    ) : null}
                                  </td>
                                </tr>
                              )})
                            })()}
                          </tbody>
                        </table>

                        <div className="my-1 border-t border-[#EEEEEE]"></div>

                        <table className="w-full table-fixed text-xs">
                          <colgroup>
                            <col />
                            <col className="w-[4.75rem]" />
                            <col className="w-6" />
                          </colgroup>
                          <tbody>
                            {(() => {
                              const mulheres = partido.candidatos
                                .map((candidato, originalIdx) => ({ candidato, originalIdx }))
                                .filter(({ candidato }) => candidato.nome !== 'VOTOS LEGENDA' && candidato.genero === 'mulher')
                                .sort((a, b) => b.candidato.votos - a.candidato.votos)
                              return mulheres.map(({ candidato: c, originalIdx: candidatoIdx }, idx) => {
                                const eleito = eleitosSlugs.has(c.nome)
                                return (
                                <tr 
                                  key={`mulher-${c.nome}-${idx}`}
                                  className="group relative hover:bg-bg-app transition-colors"
                                  onMouseEnter={() => setHoveredRow({ partidoIdx: partidoIdx, candidatoIdx })}
                                  onMouseLeave={() => {
                                    if (!(editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx)) {
                                      setHoveredRow(null)
                                    }
                                  }}
                                >
                                  <td className="max-w-0 py-0.5 pr-1 text-left align-middle font-normal">
                                    <div className="flex min-w-0 items-center gap-1">
                                      <span
                                        title={eleito ? 'Eleito' : undefined}
                                        className={cn(
                                          'inline-flex shrink-0 items-center justify-center text-[10px] tabular-nums',
                                          eleito
                                            ? 'h-4 min-w-4 rounded-full bg-[var(--tse-green)] px-1 font-bold text-white'
                                            : 'text-[var(--tse-muted)]',
                                        )}
                                      >
                                        {eleito ? idx + 1 : `${idx + 1}.`}
                                      </span>
                                      {modoImpressao ? (
                                        <span className="truncate text-[11px] font-medium" title={c.nome}>{c.nome}</span>
                                      ) : (
                                        <input
                                          type="text"
                                          title={c.nome}
                                          value={editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx 
                                            ? editingName.tempValue 
                                            : c.nome}
                                          onFocus={() => startEditingName(partidoIdx, candidatoIdx)}
                                          onChange={e => {
                                            if (editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx) {
                                              setEditingName({ ...editingName, tempValue: e.target.value })
                                            }
                                          }}
                                          onBlur={() => saveNameChange(partidoIdx, candidatoIdx)}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                              e.currentTarget.blur()
                                            } else if (e.key === 'Escape') {
                                              setEditingName(null)
                                              e.currentTarget.blur()
                                            }
                                          }}
                                          className="w-full min-w-0 truncate border-b border-transparent bg-transparent px-0.5 py-0.5 text-[11px] text-[var(--tse-text)] outline-none focus:border-[var(--tse-yellow)]"
                                        />
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-0.5 pl-1 text-right align-middle tabular-nums">
                                    {modoImpressao ? (
                                      <span className="text-[11px] font-semibold">
                                        {Number(c.votos).toLocaleString('pt-BR')}
                                      </span>
                                    ) : (
                                      editVoto && editVoto.partidoIdx === partidoIdx && editVoto.candidatoIdx === candidatoIdx ? (
                                        <input
                                          type="number"
                                          min={0}
                                          value={c.votos}
                                          autoFocus
                                          onChange={e => {
                                            const value = e.target.value
                                            updateLocalState(partidoIdx, candidatoIdx, 'votos', value)
                                          }}
                                          onBlur={() => {
                                            saveVotosChange(partidoIdx, candidatoIdx, c.votos)
                                            setEditVoto(null)
                                          }}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                              saveVotosChange(partidoIdx, candidatoIdx, c.votos)
                                              setEditVoto(null)
                                            }
                                          }}
                                          className="w-full border-b border-[var(--tse-yellow)] bg-transparent py-0.5 text-right text-[11px] outline-none"
                                        />
                                      ) : (
                                        <span
                                          className="cursor-pointer select-text text-[11px] font-semibold"
                                          onClick={() => setEditVoto({ partidoIdx: partidoIdx, candidatoIdx })}
                                        >
                                          {Number(c.votos).toLocaleString('pt-BR')}
                                        </span>
                                      )
                                    )}
                                  </td>
                                  <td className="w-6 py-0.5 pl-0.5 text-right align-middle">
                                    {(hoveredRow?.partidoIdx === partidoIdx && hoveredRow?.candidatoIdx === candidatoIdx) || 
                                     (editingName?.partidoIdx === partidoIdx && editingName?.candidatoIdx === candidatoIdx) ? (
                                      <button
                                        onClick={() => {
                                          if (confirm(`Tem certeza que deseja excluir o candidato ${c.nome}?`)) {
                                            handleExcluirCandidato(partidoIdx, candidatoIdx)
                                          }
                                        }}
                                        className="rounded p-0.5 text-red-600 hover:bg-red-50"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    ) : null}
                                  </td>
                                </tr>
                              )})
                            })()}
                          </tbody>
                        </table>
                      </div>

                      {/* Input de Votos de Legenda */}
                      <div className="mt-2 border-t border-[#EEEEEE] pt-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[var(--tse-muted)]">Votos de legenda</span>
                          {modoImpressao ? (
                            <span className="text-xs font-semibold text-text-primary">
                              {(votosLegenda[partido.nome] || 0).toLocaleString('pt-BR')}
                            </span>
                          ) : (
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9.]*"
                              value={votosLegendaTemp[partido.nome] 
                                ? votosLegendaTemp[partido.nome] 
                                : (votosLegenda[partido.nome] || 0).toLocaleString('pt-BR')}
                              onChange={e => {
                                const raw = e.target.value.replace(/\./g, '')
                                const num = Number(raw)
                                if (!isNaN(num) && num >= 0) {
                                  setVotosLegendaTemp(prev => ({ ...prev, [partido.nome]: raw || '0' }))
                                } else if (raw === '') {
                                  setVotosLegendaTemp(prev => ({ ...prev, [partido.nome]: '0' }))
                                }
                              }}
                              onBlur={() => {
                                const raw = votosLegendaTemp[partido.nome]
                                if (raw) {
                                  const num = Number(raw.replace(/\./g, ''))
                                  if (!isNaN(num) && num >= 0) {
                                    setVotosLegenda(prev => ({ ...prev, [partido.nome]: num }))
                                    // Limpar temp removendo a chave
                                    setVotosLegendaTemp(prev => {
                                      const novo = { ...prev }
                                      delete novo[partido.nome]
                                      return novo
                                    })
                                    // Votos legenda salvos via botão "Salvar Mudanças"
                                  }
                                }
                              }}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.currentTarget.blur()
                                }
                              }}
                              className={cn(
                                'text-xs font-medium text-text-primary bg-transparent border-b border-card outline-none w-24 text-right px-1',
                                accentBorderFocusClass
                              )}
                            />
                          )}
                        </div>
                      </div>

                      {!modoImpressao ? (
                        <button
                          onClick={() => setDialogAberto(partidoIdx)}
                          className={cn(tseBotaoCinzaClass, 'mt-2 self-center')}
                        >
                          <Plus className={tseBotaoIconeClass} />
                          Adicionar candidato
                        </button>
                      ) : null}
                    </div>

                    <div
                      data-chapas-partido-rodape
                      className={cn(
                        'w-full border-t border-[#EEEEEE] pt-2',
                        modoImpressao ? 'mt-2' : 'mt-auto',
                      )}
                    >
                      {modoImpressao && feedbackVagasChip ? (
                        <div
                          data-chapas-feedback-print
                          className="mb-2 w-full rounded-md border border-[#EAEAE5] bg-[#FAFAF8] px-3 py-2 text-left text-[12px]"
                        >
                          <p className="m-0 font-semibold">{feedbackVagasChip.text}</p>
                          {feedbackVagasChip.segundaLinha ? (
                            <p className="m-0 mt-1 text-[11px] text-red-700">{feedbackVagasChip.segundaLinha}</p>
                          ) : null}
                          {feedbackVagasChip.notaImpacto ? (
                            <p className="m-0 mt-1 whitespace-pre-line text-[10px] text-[var(--tse-muted)]">
                              {feedbackVagasChip.notaImpacto}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <ChapasMargensCompactas
                          resultado={margemRaw}
                          detalheTecnico={
                            feedbackVagasChip
                              ? [
                                  feedbackVagasChip.text,
                                  feedbackVagasChip.segundaLinha,
                                  feedbackVagasChip.notaImpacto,
                                ]
                                  .filter(Boolean)
                                  .join('\n')
                              : undefined
                          }
                        />
                      )}
                    </div>
                  </div>
                )
              })}
          </div>
            )
          })()}

          {/* Distribuição das sobras + eleitos */}
          {(() => {
            const simulacao = calcularDistribuicaoDHondt()
            let gruposEleitos: Array<{
              partido: string
              candidatos: ReturnType<typeof calcularCandidatosEleitos>
            }> = []
            try {
              const candidatosEleitos = calcularCandidatosEleitos()
              const porPartido = candidatosEleitos.reduce((acc, candidato) => {
                if (!candidato?.partido) return acc
                if (!acc[candidato.partido]) acc[candidato.partido] = []
                acc[candidato.partido].push(candidato)
                return acc
              }, {} as Record<string, typeof candidatosEleitos>)
              gruposEleitos = ordenarPartidos(
                Object.keys(porPartido).map((nomePartido) => ({
                  nome: nomePartido,
                  candidatos: porPartido[nomePartido] || [],
                })),
              )
                .filter((item) => item.candidatos.length > 0)
                .map((item) => ({ partido: item.nome, candidatos: item.candidatos }))
            } catch {
              gruposEleitos = []
            }

            return (
              <div className="mt-1 flex w-full min-w-0 flex-col gap-3">
                <ChapasSobrasTabela
                  partidosComVagas={simulacao.partidosComVagas}
                  historicoSobras={simulacao.historicoSobras}
                  vagasDiretasTotal={simulacao.vagasDistribuidas}
                  vagasSobrasTotal={simulacao.vagasRestantes}
                  totalVagas={simulacao.totalVagas}
                />
                <ChapasEleitosCompacto grupos={gruposEleitos} />
              </div>
            )
          })()}
          </div>
        </div>

        {/* Modal para adicionar novo candidato */}
        {dialogAberto !== null && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-surface rounded-lg p-6 max-w-md w-full border border-card">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-text-primary">Adicionar Candidato</h2>
                <button
                  type="button"
                  onClick={() => {
                    setDialogAberto(null)
                    setNovoCandidato({ nome: '', votos: 0, genero: 'homem' })
                  }}
                  className="text-muted hover:text-text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium text-text-primary">Nome do Candidato</label>
                  <input
                    type="text"
                    placeholder="Nome do candidato"
                    value={novoCandidato.nome}
                    onChange={(e) => setNovoCandidato(prev => ({ ...prev, nome: e.target.value }))}
                    disabled={salvandoCandidato}
                    className={cn(
                      'w-full rounded-lg border border-card bg-surface px-3 py-2 text-text-primary focus:outline-none focus:ring-2',
                      accentRingFocusClass
                    )}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-text-primary">Votos</label>
                  <input
                    type="number"
                    placeholder="0"
                    min="0"
                    value={novoCandidato.votos}
                    onChange={(e) => setNovoCandidato(prev => ({ ...prev, votos: parseInt(e.target.value) || 0 }))}
                    disabled={salvandoCandidato}
                    className={cn(
                      'w-full rounded-lg border border-card bg-surface px-3 py-2 text-text-primary focus:outline-none focus:ring-2',
                      accentRingFocusClass
                    )}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-text-primary">Gênero</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm text-text-primary">
                      <input
                        type="radio"
                        name="genero"
                        value="homem"
                        checked={novoCandidato.genero === 'homem'}
                        onChange={(e) => setNovoCandidato(prev => ({ ...prev, genero: e.target.value as 'homem' | 'mulher' }))}
                        disabled={salvandoCandidato}
                        className={cn('w-4 h-4', accentTextClass)}
                      />
                      <span>Homem</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-text-primary">
                      <input
                        type="radio"
                        name="genero"
                        value="mulher"
                        checked={novoCandidato.genero === 'mulher'}
                        onChange={(e) => setNovoCandidato(prev => ({ ...prev, genero: e.target.value as 'homem' | 'mulher' }))}
                        disabled={salvandoCandidato}
                        className={cn('w-4 h-4', accentTextClass)}
                      />
                      <span>Mulher</span>
                    </label>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDialogAberto(null)
                      setNovoCandidato({ nome: '', votos: 0, genero: 'homem' })
                    }}
                    disabled={salvandoCandidato}
                    className="rounded-lg border border-card bg-surface px-4 py-2 text-sm text-text-primary hover:bg-background disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdicionarCandidato(dialogAberto)}
                    disabled={salvandoCandidato || !novoCandidato.nome.trim()}
                    className={sidebarPrimaryCTAButtonClass(isCockpit)}
                  >
                    {salvandoCandidato ? 'Salvando...' : 'Adicionar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal para adicionar novo partido */}
        {dialogNovoPartidoAberto && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="w-full max-w-md rounded-lg border border-card bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-text-primary">Adicionar Partido</h2>
                <button
                  type="button"
                  onClick={() => {
                    setDialogNovoPartidoAberto(false)
                    setNovoPartido({ nome: '', cor: 'bg-border-card', corTexto: 'text-text-primary' })
                  }}
                  className="text-muted hover:text-text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium text-text-primary">Nome do Partido</label>
                  <input
                    type="text"
                    placeholder="Nome do partido"
                    value={novoPartido.nome}
                    onChange={(e) => setNovoPartido(prev => ({ ...prev, nome: e.target.value }))}
                    disabled={salvandoPartido}
                    className={cn(
                      'w-full rounded-lg border border-card bg-surface px-3 py-2 text-text-primary focus:outline-none focus:ring-2',
                      accentRingFocusClass
                    )}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-text-primary">Cor</label>
                  <select
                    value={novoPartido.cor}
                    onChange={(e) => {
                      const cor = e.target.value
                      const corTextoClara =
                        cor.includes('yellow-400') ||
                        cor.includes('border-card') ||
                        cor.includes('gray-200') ||
                        cor.includes('accent-gold-soft')
                      const corTexto = cor.includes('linear-gradient') || !corTextoClara ? 'text-white' : 'text-text-primary'
                      setNovoPartido(prev => ({ ...prev, cor, corTexto }))
                    }}
                    disabled={salvandoPartido}
                    className={cn(
                      'w-full rounded-lg border border-card bg-surface px-3 py-2 text-text-primary focus:outline-none focus:ring-2',
                      accentRingFocusClass
                    )}
                  >
                    <option value="bg-border-card">Cinza</option>
                    <option value="bg-red-600">Vermelho</option>
                    <option value={COR_REPUBLICANOS_GRADIENTE}>Azul (Republicanos)</option>
                    <option value="bg-green-600">Verde</option>
                    <option value="bg-yellow-400">Amarelo</option>
                    <option value="bg-purple-500">Roxo</option>
                    <option value="bg-orange-500">Laranja</option>
                    <option value="bg-pink-500">Rosa</option>
                    <option value="bg-indigo-500">Índigo</option>
                    <option value="bg-teal-500">Verde-água</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDialogNovoPartidoAberto(false)
                      setNovoPartido({ nome: '', cor: 'bg-border-card', corTexto: 'text-text-primary' })
                    }}
                    disabled={salvandoPartido}
                    className="rounded-lg border border-card bg-surface px-4 py-2 text-sm text-text-primary hover:bg-background disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleAdicionarPartido}
                    disabled={salvandoPartido || !novoPartido.nome.trim()}
                    className={sidebarPrimaryCTAButtonClass(isCockpit)}
                  >
                    {salvandoPartido ? 'Salvando...' : 'Adicionar Partido'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal para editar nome do partido */}
        {dialogEditarPartidoAberto && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="w-full max-w-md rounded-lg border border-card bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-text-primary">Editar Partido</h2>
                <button
                  type="button"
                  onClick={() => {
                    setDialogEditarPartidoAberto(null)
                    setNomePartidoEdicao('')
                  }}
                  className="text-muted hover:text-text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium text-text-primary">Novo nome do partido</label>
                  <input
                    type="text"
                    placeholder="Nome do partido"
                    value={nomePartidoEdicao}
                    onChange={(e) => setNomePartidoEdicao(e.target.value)}
                    disabled={salvandoEdicaoPartido}
                    className={cn(
                      'w-full rounded-lg border border-card bg-surface px-3 py-2 text-text-primary focus:outline-none focus:ring-2',
                      accentRingFocusClass
                    )}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDialogEditarPartidoAberto(null)
                      setNomePartidoEdicao('')
                    }}
                    disabled={salvandoEdicaoPartido}
                    className="rounded-lg border border-card bg-surface px-4 py-2 text-sm text-text-primary hover:bg-background disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSalvarEdicaoPartido}
                    disabled={salvandoEdicaoPartido || !nomePartidoEdicao.trim()}
                    className={sidebarPrimaryCTAButtonClass(isCockpit)}
                  >
                    {salvandoEdicaoPartido ? 'Salvando...' : 'Salvar Nome'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Diálogo de Análise - REPUBLICANOS */}
        {openAnaliseRepublicanos && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-card bg-surface p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-text-primary">REPUBLICANOS — Análise</h2>
                <button
                  type="button"
                  onClick={() => setOpenAnaliseRepublicanos(false)}
                  className="text-muted hover:text-text-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {(() => {
                const a = analisarRepublicanos()
                return (
                  <div className="space-y-3 text-sm">
                    <div className="grid grid-cols-5 gap-2">
                      <div className="rounded border border-card bg-background p-2 text-center">
                        <div className="text-[11px] text-secondary">Votos</div>
                        <div className="text-sm font-bold">{a.cenarios.atual.votos.toLocaleString('pt-BR')}</div>
                      </div>
                      <div className="rounded border border-card bg-background p-2 text-center">
                        <div className="text-[11px] text-secondary">QE</div>
                        <div className="text-sm font-bold">{quociente.toLocaleString('pt-BR')}</div>
                      </div>
                      <div className="rounded border border-card bg-background p-2 text-center">
                        <div className="text-[11px] text-secondary">80% QE</div>
                        <div className="text-sm font-bold">{getQuocienteMinimo().toLocaleString('pt-BR')}</div>
                      </div>
                      <div className="rounded border border-card bg-background p-2 text-center">
                        <div className="text-[11px] text-secondary">Vagas</div>
                        <div className="text-sm font-bold">{a.cenarios.atual.vagasTotais}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-1 text-xs ${a.cenarios.atual.elegivel ? 'bg-status-success text-white' : 'bg-status-error text-white'}`}
                      >
                        {a.cenarios.atual.elegivel ? '≥ 80% do QE' : '< 80% do QE'}
                      </span>
                      <span className="px-2 py-1 rounded text-xs border border-card">
                        {a.cenarios.atual.vagasDiretas} diretas + {a.cenarios.atual.vagasSobra} sobras
                      </span>
                    </div>

                    <div className="rounded border border-card bg-background p-2 text-xs">
                      <div className="mb-2 font-medium text-text-primary">
                        Análise de Risco — Quanto cada adversário precisa crescer para nos tirar vagas:
                      </div>
                      
                      {a.riscos.map((risco, index) => (
                        <div key={risco.partido} className="mb-2 rounded border border-card bg-surface p-2">
                          <div className="font-medium text-text-primary">{risco.partido}</div>
                          <div className="grid grid-cols-2 gap-2 mt-1 text-[11px]">
                            <div>
                              <span className="text-secondary">Para vaga direta:</span>
                              <span className="font-semibold ml-1">+{risco.deltaParaDireta.toLocaleString('pt-BR')} votos</span>
                            </div>
                            <div>
                              <span className="text-secondary">Para sobra:</span>
                              <span className="font-semibold ml-1">
                                {risco.deltaParaSobra === Infinity ? '—' : `+${risco.deltaParaSobra.toLocaleString('pt-BR')}`}
                              </span>
                            </div>
                          </div>
                          <div className="mt-1 text-[10px] text-secondary">
                            Menor delta: <strong>+{risco.deltaMinimo.toLocaleString('pt-BR')} votos</strong>
                            {index === 0 && ' (MAIS PERIGOSO)'}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-xs text-text-primary font-medium">{a.conclusao}</div>
                  </div>
                )
              })()}
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setOpenAnaliseRepublicanos(false)}
                  className={sidebarPrimaryCTAButtonClass(isCockpit)}
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

