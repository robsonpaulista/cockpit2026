import type { TerritorioDesenvolvimentoPI } from '@/lib/piaui-territorio-desenvolvimento'

export type NotaCriterio = 1 | 2 | 3
export type NivelGabinete = 'A' | 'B' | 'C'
export type PapelLideranca =
  | 'Prefeito'
  | 'Vice-prefeito'
  | 'Vereador'
  | 'Ex-prefeito'
  | 'Liderança'

export type LiderancaGabineteBase = {
  id: number
  nome: string
  municipio: string
  territorio: TerritorioDesenvolvimentoPI | 'Outros'
  papel: PapelLideranca
  cargoOriginal: string | null
  votosReferencia: number
  votos2022: number
  expectativa2026: number
  votosValidosEstimados: number
  pctProporcional: number
  emDialogo: boolean
  notaVotacaoInicial: NotaCriterio
  notaSensibilidadeInicial: NotaCriterio
  notaPesoRegionalInicial: NotaCriterio
}

export type OverrideLiderancaGabinete = {
  notaVotacao?: NotaCriterio
  notaSensibilidade?: NotaCriterio
  notaPesoRegional?: NotaCriterio
  pedidosConsecutivosC?: number
  ultimoAtendimentoIso?: string | null
}

export type LiderancaGabineteClassificada = LiderancaGabineteBase & {
  notaVotacao: NotaCriterio
  notaSensibilidade: NotaCriterio
  notaPesoRegional: NotaCriterio
  pontuacaoTotal: number
  nivel: NivelGabinete
  promovidoPorRegraC: boolean
  pedidosConsecutivosC: number
  ultimoAtendimentoIso: string | null
  frequenciaLabel: string
  duracaoMin: number
}

export type BlocoDiaSemana =
  | 'qui-manha'
  | 'qui-tarde'
  | 'sex-manha'
  | 'sex-tarde'
  | 'seg-tarde'
  | 'seg-encaixe'

export type SlotGabinete = {
  horario: string
  duracaoMin: number
  lideranca: LiderancaGabineteClassificada | null
  observacao?: string
}

export type BlocoGradeGabinete = {
  id: BlocoDiaSemana
  diaLabel: string
  periodoLabel: string
  horarioRange: string
  focoLabel: string
  regioes: string[]
  ehEncaixe?: boolean
  slots: SlotGabinete[]
}

export const CAPACIDADE_SEMANAL_HORAS = 16
export const CAPACIDADE_MENSAL_BRUTA_HORAS = 68
export const CAPACIDADE_MENSAL_RODIZIO_HORAS = 60

export const CONFIG_NIVEL: Record<
  NivelGabinete,
  {
    titulo: string
    subtitulo: string
    frequenciaLabel: string
    visitasPorMes: number
    duracaoMin: number
    descricao: string
  }
> = {
  A: {
    titulo: 'A – Núcleo',
    subtitulo: 'Prefeitos e formadores regionais',
    frequenciaLabel: 'A cada 15 dias',
    visitasPorMes: 2,
    duracaoMin: 30,
    descricao: 'Prefeitos e formadores de líderes por região. Atendimento quinzenal de 30 min.',
  },
  B: {
    titulo: 'B – Atenção',
    subtitulo: 'Vices, sensíveis e alta votação',
    frequenciaLabel: 'Mensal',
    visitasPorMes: 1,
    duracaoMin: 30,
    descricao: 'Vice-prefeitos, lideranças sensíveis (nota 3) ou alta votação proporcional. Mensal de 30 min.',
  },
  C: {
    titulo: 'C – Base',
    subtitulo: 'Demais vereadores, ex-prefeitos e lideranças',
    frequenciaLabel: 'A cada 3 meses',
    visitasPorMes: 1 / 3,
    duracaoMin: 20,
    descricao: 'Atendimento trimestral de 20 min, preferencialmente reunindo o grupo do mesmo município.',
  },
}

/** Classifica o cargo textual em um dos 5 papéis do gabinete. */
export function inferirPapelLideranca(cargo2024: string | null, cargo2020: string | null): PapelLideranca {
  const texto = `${cargo2024 ?? ''} ${cargo2020 ?? ''}`.toUpperCase()
  if (/\bEX[\s-]*PREFEIT/.test(texto)) return 'Ex-prefeito'
  if (/\bVICE[\s-]*PREFEIT/.test(texto)) return 'Vice-prefeito'
  if (/\bPREFEIT/.test(texto)) return 'Prefeito'
  if (/\bVEREADOR/.test(texto)) return 'Vereador'
  return 'Liderança'
}

/** Nota inicial (1-3) de votação proporcional. */
export function calcularNotaVotacaoInicial(pctProporcional: number, votosRef: number): NotaCriterio {
  if (pctProporcional >= 12 || votosRef >= 1200) return 3
  if (pctProporcional >= 4 || votosRef >= 350) return 2
  return 1
}

/** Nota inicial (1-3) de peso regional. */
export function calcularNotaPesoRegionalInicial(papel: PapelLideranca, votosRef: number): NotaCriterio {
  if (papel === 'Prefeito' || votosRef >= 2000) return 3
  if (papel === 'Vice-prefeito' || papel === 'Ex-prefeito' || votosRef >= 600) return 2
  return 1
}

/** Nota inicial (1-3) de sensibilidade. */
export function calcularNotaSensibilidadeInicial(papel: PapelLideranca, emDialogo: boolean): NotaCriterio {
  if (emDialogo) return 3
  if (papel === 'Prefeito' || papel === 'Vice-prefeito') return 2
  return 1
}

/** Aplica a matriz de classificação (A / B / C) + regra prática (2 pedidos seguidos no C sobe para B). */
export function classificarLideranca(
  base: LiderancaGabineteBase,
  override?: OverrideLiderancaGabinete,
): LiderancaGabineteClassificada {
  const notaVotacao = override?.notaVotacao ?? base.notaVotacaoInicial
  const notaSensibilidade = override?.notaSensibilidade ?? base.notaSensibilidadeInicial
  const notaPesoRegional = override?.notaPesoRegional ?? base.notaPesoRegionalInicial
  const pedidosConsecutivosC = override?.pedidosConsecutivosC ?? 0
  const pontuacaoTotal = notaVotacao + notaSensibilidade + notaPesoRegional

  let nivel: NivelGabinete = 'C'
  let promovidoPorRegraC = false

  if (
    base.papel === 'Prefeito' ||
    pontuacaoTotal >= 8 ||
    (notaPesoRegional === 3 && notaVotacao >= 2)
  ) {
    nivel = 'A'
  } else if (
    base.papel === 'Vice-prefeito' ||
    notaSensibilidade === 3 ||
    notaVotacao === 3 ||
    pontuacaoTotal >= 6
  ) {
    nivel = 'B'
  } else if (pedidosConsecutivosC >= 2) {
    nivel = 'B'
    promovidoPorRegraC = true
  } else {
    nivel = 'C'
  }

  const cfg = CONFIG_NIVEL[nivel]
  return {
    ...base,
    notaVotacao,
    notaSensibilidade,
    notaPesoRegional,
    pontuacaoTotal,
    nivel,
    promovidoPorRegraC,
    pedidosConsecutivosC,
    ultimoAtendimentoIso: override?.ultimoAtendimentoIso ?? null,
    frequenciaLabel: cfg.frequenciaLabel,
    duracaoMin: cfg.duracaoMin,
  }
}

export function calcularDemandaMensalHoras(liderancas: LiderancaGabineteClassificada[]): {
  horasA: number
  horasB: number
  horasC: number
  totalHoras: number
  qtdA: number
  qtdB: number
  qtdC: number
} {
  let qtdA = 0
  let qtdB = 0
  let qtdC = 0
  for (const l of liderancas) {
    if (l.nivel === 'A') qtdA++
    else if (l.nivel === 'B') qtdB++
    else qtdC++
  }
  const horasA = (qtdA * CONFIG_NIVEL.A.visitasPorMes * CONFIG_NIVEL.A.duracaoMin) / 60
  const horasB = (qtdB * CONFIG_NIVEL.B.visitasPorMes * CONFIG_NIVEL.B.duracaoMin) / 60
  const horasC = (qtdC * CONFIG_NIVEL.C.visitasPorMes * CONFIG_NIVEL.C.duracaoMin) / 60
  return {
    horasA,
    horasB,
    horasC,
    totalHoras: horasA + horasB + horasC,
    qtdA,
    qtdB,
    qtdC,
  }
}

/** Blocos de regiões para o rodízio quinzenal (cobrindo os 12 Territórios de Desenvolvimento). */
const REGIOES_QUI_TARDE: string[] = [
  'Entre Rios',
  'Vale do Sambito',
  'Vale do Rio Guaribas',
  'Vale do Canindé',
]
const REGIOES_SEX_TARDE: string[] = [
  'Chapada do Vale do Rio Itaim',
  'Planície Litorânea',
  'Carnaubais',
  'Serra da Capivara',
]
const REGIOES_SEG_TARDE: string[] = [
  'Cocais',
  'Vale dos Rios Piauí e Itaueira',
  'Tabuleiros do Alto Parnaíba',
  'Chapada das Mangabeiras',
  'Outros',
]

function gerarHorarios(inicioHora: number, qtdSlots: number, duracaoMin = 30): string[] {
  const out: string[] = []
  let minutos = inicioHora * 60
  for (let i = 0; i < qtdSlots; i++) {
    const hIni = Math.floor(minutos / 60)
    const mIni = minutos % 60
    const fim = minutos + duracaoMin
    const hFim = Math.floor(fim / 60)
    const mFim = fim % 60
    out.push(
      `${String(hIni).padStart(2, '0')}:${String(mIni).padStart(2, '0')} – ${String(hFim).padStart(2, '0')}:${String(mFim).padStart(2, '0')}`,
    )
    minutos = fim
  }
  return out
}

function ordenarPrioridade(a: LiderancaGabineteClassificada, b: LiderancaGabineteClassificada): number {
  const pesoNivel = { A: 3, B: 2, C: 1 }
  if (pesoNivel[b.nivel] !== pesoNivel[a.nivel]) return pesoNivel[b.nivel] - pesoNivel[a.nivel]
  if (b.pontuacaoTotal !== a.pontuacaoTotal) return b.pontuacaoTotal - a.pontuacaoTotal
  if (b.notaSensibilidade !== a.notaSensibilidade) return b.notaSensibilidade - a.notaSensibilidade
  return b.votosReferencia - a.votosReferencia
}

/**
 * Monta a sugestão de grade semanal (Semana 1 ou Semana 2 da quinzena)
 * respeitando os horários reais do gabinete e o rodízio por região.
 */
export function montarGradeQuinzenal(
  liderancas: LiderancaGabineteClassificada[],
  semana: 1 | 2,
): BlocoGradeGabinete[] {
  const usadas = new Set<number>()

  const prefeitos = liderancas
    .filter((l) => l.papel === 'Prefeito')
    .sort(ordenarPrioridade)

  const pegarPrefeitos = (qtd: number, offset: number): LiderancaGabineteClassificada[] => {
    const lista: LiderancaGabineteClassificada[] = []
    for (let i = offset; i < prefeitos.length && lista.length < qtd; i++) {
      const p = prefeitos[i]
      if (!usadas.has(p.id)) {
        usadas.add(p.id)
        lista.push(p)
      }
    }
    return lista
  }

  const pegarPorRegioes = (regioes: string[], qtd: number, offsetSemana: number): LiderancaGabineteClassificada[] => {
    const candidatas = liderancas
      .filter((l) => !usadas.has(l.id) && regioes.includes(l.territorio))
      .sort(ordenarPrioridade)

    const start = offsetSemana === 2 ? Math.min(qtd, Math.max(0, candidatas.length - qtd)) : 0
    const selecionadas = candidatas.slice(start, start + qtd)
    for (const s of selecionadas) usadas.add(s.id)
    return selecionadas
  }

  const offsetPrefQui = semana === 1 ? 0 : 8
  const offsetPrefSex = semana === 1 ? 4 : 12

  const prefQui = pegarPrefeitos(4, offsetPrefQui)
  const prefSex = pegarPrefeitos(4, offsetPrefSex)
  const tardeQui = pegarPorRegioes(REGIOES_QUI_TARDE, 8, semana)
  const tardeSex = pegarPorRegioes(REGIOES_SEX_TARDE, 8, semana)
  const tardeSeg = pegarPorRegioes(REGIOES_SEG_TARDE, 4, semana)

  const preencherSlots = (
    horarios: string[],
    itens: LiderancaGabineteClassificada[],
    obsVazio?: string,
  ): SlotGabinete[] =>
    horarios.map((horario, idx) => ({
      horario,
      duracaoMin: 30,
      lideranca: itens[idx] ?? null,
      observacao: itens[idx] ? undefined : obsVazio,
    }))

  return [
    {
      id: 'qui-manha',
      diaLabel: 'Quinta-feira',
      periodoLabel: 'Manhã',
      horarioRange: '10h às 12h',
      focoLabel: 'Prefeitos (Núcleo A)',
      regioes: ['Todas as regiões'],
      slots: preencherSlots(gerarHorarios(10, 4, 30), prefQui, 'Horário livre para prefeito ou formador regional'),
    },
    {
      id: 'qui-tarde',
      diaLabel: 'Quinta-feira',
      periodoLabel: 'Tarde',
      horarioRange: '14h às 18h',
      focoLabel: 'Rodízio Regional · Bloco 1',
      regioes: ['Entre Rios (Médio Parnaíba)', 'Vale do Sambito (Valença)', 'Guaribas', 'Canindé'],
      slots: preencherSlots(gerarHorarios(14, 8, 30), tardeQui, 'Disponível para liderança das regiões do bloco'),
    },
    {
      id: 'sex-manha',
      diaLabel: 'Sexta-feira',
      periodoLabel: 'Manhã',
      horarioRange: '10h às 12h',
      focoLabel: 'Prefeitos (Núcleo A)',
      regioes: ['Todas as regiões'],
      slots: preencherSlots(gerarHorarios(10, 4, 30), prefSex, 'Horário livre para prefeito ou formador regional'),
    },
    {
      id: 'sex-tarde',
      diaLabel: 'Sexta-feira',
      periodoLabel: 'Tarde',
      horarioRange: '14h às 18h',
      focoLabel: 'Rodízio Regional · Bloco 2',
      regioes: ['Vale do Itaim', 'Planície Litorânea', 'Carnaubais', 'Serra da Capivara'],
      slots: preencherSlots(gerarHorarios(14, 8, 30), tardeSex, 'Disponível para liderança das regiões do bloco'),
    },
    {
      id: 'seg-tarde',
      diaLabel: 'Segunda-feira',
      periodoLabel: 'Tarde (1º bloco)',
      horarioRange: '14h às 16h',
      focoLabel: 'Rodízio Regional · Bloco 3',
      regioes: ['Cocais', 'Piauí e Itaueira', 'Alto Parnaíba', 'Mangabeiras'],
      slots: preencherSlots(gerarHorarios(14, 4, 30), tardeSeg, 'Disponível para liderança das regiões do bloco'),
    },
    {
      id: 'seg-encaixe',
      diaLabel: 'Segunda-feira',
      periodoLabel: 'Tarde (reserva)',
      horarioRange: '16h às 18h',
      focoLabel: 'Encaixes e Urgências',
      regioes: ['Demandas sensíveis · Urgências'],
      ehEncaixe: true,
      slots: gerarHorarios(16, 4, 30).map((horario) => ({
        horario,
        duracaoMin: 30,
        lideranca: null,
        observacao: 'Reservado para encaixes, urgências e lideranças sensíveis',
      })),
    },
  ]
}
