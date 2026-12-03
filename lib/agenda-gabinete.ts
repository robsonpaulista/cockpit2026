import type { TerritorioDesenvolvimentoPI } from '@/lib/piaui-territorio-desenvolvimento'

export type PapelLideranca =
  | 'Deputado estadual'
  | 'Prefeito'
  | 'Vice-prefeito'
  | 'Vereador'
  | 'Ex-prefeito'
  | 'Liderança'
export type NivelGabinete = 'A' | 'B' | 'C'

export type LiderancaGabinete = {
  id: number
  nome: string
  municipio: string
  territorio: TerritorioDesenvolvimentoPI | 'Outros'
  papel: PapelLideranca
  cargoOriginal: string | null
  votosJadyel2026: number
  /** Eleitorado do município (tamanho da cidade). */
  eleitorado: number
  pctProporcional: number
  emDialogo: boolean
  /** Nível em uso (ajustado manualmente, se houver). */
  nivel: NivelGabinete
  /** Nível calculado automaticamente pelas regras. */
  nivelPadrao: NivelGabinete
  nivelAjustado: boolean
  motivoNivel: string
}

export type LiderancaBase = Omit<
  LiderancaGabinete,
  'nivel' | 'nivelPadrao' | 'nivelAjustado' | 'motivoNivel'
>

/** Capacidade útil: quinta 6h + sexta 6h + segunda 2h (16h–18h fica para encaixes). */
export const CAPACIDADE_MENSAL_HORAS = 60

export type PeriodoFrequenciaGabinete = 'semanal' | 'quinzenal' | 'mensal' | 'bimestral' | 'trimestral'

export type RegraNivelGabinete = {
  titulo: string
  periodo: PeriodoFrequenciaGabinete
  minutos: number
}

export type RegrasFrequenciaGabinete = Record<NivelGabinete, RegraNivelGabinete>

export type FrequenciaNivelResolvida = {
  titulo: string
  frequencia: string
  minutos: number
  visitasPorMes: number
  intervaloDias: number
}

export const PERIODO_FREQUENCIA_META: Record<
  PeriodoFrequenciaGabinete,
  { label: string; dias: number; visitasPorMes: number }
> = {
  semanal: { label: 'Semanal', dias: 7, visitasPorMes: 4 },
  quinzenal: { label: 'Quinzenal', dias: 14, visitasPorMes: 2 },
  mensal: { label: 'Mensal', dias: 30, visitasPorMes: 1 },
  bimestral: { label: 'Bimestral', dias: 60, visitasPorMes: 0.5 },
  trimestral: { label: 'Trimestral', dias: 90, visitasPorMes: 1 / 3 },
}

export const REGRAS_FREQUENCIA_PADRAO: RegrasFrequenciaGabinete = {
  A: { titulo: 'Núcleo', periodo: 'quinzenal', minutos: 30 },
  B: { titulo: 'Atenção', periodo: 'mensal', minutos: 30 },
  C: { titulo: 'Base', periodo: 'trimestral', minutos: 20 },
}

export function resolverFrequenciaNivel(regra: RegraNivelGabinete): FrequenciaNivelResolvida {
  const meta = PERIODO_FREQUENCIA_META[regra.periodo]
  return {
    titulo: regra.titulo,
    frequencia: meta.label,
    minutos: regra.minutos,
    visitasPorMes: meta.visitasPorMes,
    intervaloDias: meta.dias,
  }
}

export function resolverFrequencias(
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): Record<NivelGabinete, FrequenciaNivelResolvida> {
  return {
    A: resolverFrequenciaNivel(regras.A),
    B: resolverFrequenciaNivel(regras.B),
    C: resolverFrequenciaNivel(regras.C),
  }
}

/** Compatível com telas que ainda leem `FREQUENCIA[nivel].frequencia`. */
export const FREQUENCIA: Record<NivelGabinete, FrequenciaNivelResolvida> =
  resolverFrequencias(REGRAS_FREQUENCIA_PADRAO)

export const STORAGE_REGRAS_FREQUENCIA = 'cockpit.agenda-gabinete.regras-frequencia'

export function normalizarRegrasFrequencia(raw: unknown): RegrasFrequenciaGabinete {
  const base = structuredClone(REGRAS_FREQUENCIA_PADRAO)
  if (!raw || typeof raw !== 'object') return base
  const obj = raw as Partial<Record<NivelGabinete, Partial<RegraNivelGabinete>>>
  for (const nivel of ['A', 'B', 'C'] as const) {
    const item = obj[nivel]
    if (!item) continue
    if (item.periodo && item.periodo in PERIODO_FREQUENCIA_META) {
      base[nivel].periodo = item.periodo
    }
    if (typeof item.minutos === 'number' && Number.isFinite(item.minutos)) {
      base[nivel].minutos = Math.min(90, Math.max(10, Math.round(item.minutos)))
    }
    if (typeof item.titulo === 'string' && item.titulo.trim()) {
      base[nivel].titulo = item.titulo.trim()
    }
  }
  return base
}

const VOTOS_FORMADOR_A = 2000
const VOTOS_RELEVANTE_B = 300
const VOTOS_CIDADE_PRIORITARIA = 300

/** Dep. estadual / Prefeito / formador = A; vice, em diálogo ou cidade com 300+ votos = B; demais = C. */
export function definirNivel(base: LiderancaBase): { nivel: NivelGabinete; motivoNivel: string } {
  if (base.papel === 'Deputado estadual') return { nivel: 'A', motivoNivel: 'Deputado estadual' }
  if (base.papel === 'Prefeito') return { nivel: 'A', motivoNivel: 'Prefeito' }
  if (base.votosJadyel2026 >= VOTOS_FORMADOR_A) return { nivel: 'A', motivoNivel: 'Formador (alta votação)' }
  if (base.papel === 'Vice-prefeito') return { nivel: 'B', motivoNivel: 'Vice-prefeito' }
  if (base.emDialogo) return { nivel: 'B', motivoNivel: 'Em diálogo' }
  if (base.votosJadyel2026 >= VOTOS_RELEVANTE_B) return { nivel: 'B', motivoNivel: 'Cidade com 300+ votos' }
  return { nivel: 'C', motivoNivel: 'Base' }
}

export function montarLideranca(
  base: LiderancaBase,
  nivelAjustado?: NivelGabinete | null,
): LiderancaGabinete {
  const padrao = definirNivel(base)
  if (nivelAjustado && nivelAjustado !== padrao.nivel) {
    return {
      ...base,
      nivel: nivelAjustado,
      nivelPadrao: padrao.nivel,
      nivelAjustado: true,
      motivoNivel: 'Ajustado manualmente',
    }
  }
  return {
    ...base,
    nivel: padrao.nivel,
    nivelPadrao: padrao.nivel,
    nivelAjustado: false,
    motivoNivel: padrao.motivoNivel,
  }
}

export function demandaMensalHoras(
  liderancas: LiderancaGabinete[],
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): number {
  const freqs = resolverFrequencias(regras)
  return liderancas.reduce((total, l) => {
    const cfg = freqs[l.nivel]
    return total + (cfg.visitasPorMes * cfg.minutos) / 60
  }, 0)
}

export function contarPorNivel(liderancas: LiderancaGabinete[]): Record<NivelGabinete, number> {
  const out: Record<NivelGabinete, number> = { A: 0, B: 0, C: 0 }
  for (const l of liderancas) out[l.nivel]++
  return out
}

const ORDEM_NIVEL: Record<NivelGabinete, number> = { A: 0, B: 1, C: 2 }

/** Hierarquia de cargo: Dep. Estadual > Prefeito > Vice > Vereador > Ex-prefeito > Liderança. */
const ORDEM_CARGO: Record<PapelLideranca, number> = {
  'Deputado estadual': 0,
  Prefeito: 1,
  'Vice-prefeito': 2,
  Vereador: 3,
  'Ex-prefeito': 4,
  Liderança: 5,
}

/** Mesma liderança não volta antes deste prazo (evita repetir na mesma semana). */
const GAP_MINIMO_DIAS = 7

/** Início e fim do cronograma (fila de prioridade é simulada em ordem cronológica a partir daqui). */
const INICIO_CRONOGRAMA = new Date(2026, 11, 1)
const FIM_CRONOGRAMA = new Date(2028, 5, 30)

const REGIOES_QUINTA: string[] = [
  'Entre Rios',
  'Vale do Sambito',
  'Vale do Rio Guaribas',
  'Vale do Canindé',
]
const REGIOES_SEXTA: string[] = [
  'Chapada do Vale do Rio Itaim',
  'Planície Litorânea',
  'Carnaubais',
  'Serra da Capivara',
]
const REGIOES_SEGUNDA: string[] = [
  'Cocais',
  'Vale dos Rios Piauí e Itaueira',
  'Tabuleiros do Alto Parnaíba',
  'Chapada das Mangabeiras',
  'Outros',
]

export type CompromissoGabinete = {
  id: string
  dataIso: string
  inicio: string
  fim: string
  periodo: 'Manhã' | 'Tarde' | 'Encaixes'
  foco: string
  lideranca: LiderancaGabinete | null
  reserva?: boolean
  editado?: boolean
  nota?: string | null
}

export type SlotOverrideGabinete = {
  data: string
  inicio: string
  liderancaId: number | null
  nota: string | null
}

export type MapaSlotOverrides = ReadonlyMap<string, SlotOverrideGabinete>

export function chaveSlotOverride(dataIso: string, inicio: string): string {
  return `${dataIso}|${inicio}`
}

export type DiaCalendarioGabinete = {
  iso: string
  data: Date
  diaSemana: number
  semanaCiclo: 1 | 2
  ehDiaGabinete: boolean
  compromissos: CompromissoGabinete[]
}

function formatarIsoLocal(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Número da semana (alterna 1/2 a cada semana). Usado apenas como rótulo na interface. */
export function semanaCicloDaData(data: Date): 1 | 2 {
  const ref = new Date(data.getFullYear(), 0, 1)
  const diffDias = Math.floor((data.getTime() - ref.getTime()) / 86_400_000)
  const semanaAno = Math.floor((diffDias + ref.getDay()) / 7)
  return semanaAno % 2 === 0 ? 1 : 2
}

function gerarFaixas(inicioHora: number, qtd: number, duracaoMin = 30): Array<{ inicio: string; fim: string }> {
  const out: Array<{ inicio: string; fim: string }> = []
  let min = inicioHora * 60
  for (let i = 0; i < qtd; i++) {
    const h1 = String(Math.floor(min / 60)).padStart(2, '0')
    const m1 = String(min % 60).padStart(2, '0')
    const fim = min + duracaoMin
    const h2 = String(Math.floor(fim / 60)).padStart(2, '0')
    const m2 = String(fim % 60).padStart(2, '0')
    out.push({ inicio: `${h1}:${m1}`, fim: `${h2}:${m2}` })
    min = fim
  }
  return out
}

function hhmm(minutosDoDia: number): string {
  const h = String(Math.floor(minutosDoDia / 60)).padStart(2, '0')
  const m = String(minutosDoDia % 60).padStart(2, '0')
  return `${h}:${m}`
}

function diaIndice(d: Date): number {
  const ref = Date.UTC(INICIO_CRONOGRAMA.getFullYear(), INICIO_CRONOGRAMA.getMonth(), INICIO_CRONOGRAMA.getDate())
  const atual = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  return Math.round((atual - ref) / 86_400_000)
}

/**
 * Pesos de desempate (maior primeiro):
 * 1) tamanho da cidade (eleitorado)
 * 2) votos entregues (Jadyel 2026)
 * 3) cargo (Dep. Estadual > Prefeito > Vereador > Liderança)
 * 4) nível A/B/C
 */
function ordemPrioridade(a: LiderancaGabinete, b: LiderancaGabinete): number {
  return (
    b.eleitorado - a.eleitorado ||
    b.votosJadyel2026 - a.votosJadyel2026 ||
    ORDEM_CARGO[a.papel] - ORDEM_CARGO[b.papel] ||
    ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel] ||
    a.nome.localeCompare(b.nome, 'pt-BR')
  )
}

export type SlotCronograma = {
  inicio: string
  fim: string
  periodo: 'Manhã' | 'Tarde' | 'Encaixes'
  foco: string
  lideranca: LiderancaGabinete | null
  reserva: boolean
}

/** Intercala prefeitos e demais (P, D, P, D…) mantendo a ordem de importância dentro de cada lista. */
function intercalar(
  prefeitos: LiderancaGabinete[],
  demais: LiderancaGabinete[],
  limite: number,
): LiderancaGabinete[] {
  const out: LiderancaGabinete[] = []
  let i = 0
  let j = 0
  while (out.length < limite && (i < prefeitos.length || j < demais.length)) {
    if (i < prefeitos.length && out.length < limite) out.push(prefeitos[i++])
    if (j < demais.length && out.length < limite) out.push(demais[j++])
  }
  return out
}

/**
 * Simula, dia de gabinete a dia de gabinete, a fila de prioridade:
 * - prioridade = dias desde a última visita ÷ intervalo do nível (nunca visitada = primeiro);
 * - desempate: tamanho da cidade > votos entregues > cargo (Dep. Est. > Pref. > Ver. > Lid.);
 * - manhã (Qui/Sex): até 50% cargos altos (Dep. Estadual / Prefeito A) + 50% demais (A/B);
 * - tarde: rodízio por região do dia, até 50% cargos altos + restante demais;
 * - segunda: encaixes 16h–18h ficam reservados (sem sugestão automática).
 */
function montarCronograma(
  liderancas: LiderancaGabinete[],
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): Map<string, SlotCronograma[]> {
  const out = new Map<string, SlotCronograma[]>()
  const ultimaVisita = new Map<number, number>()
  const municipiosVisitados = new Set<string>()
  const intervaloDias = resolverFrequencias(regras)

  const prioridade = (l: LiderancaGabinete, dia: number): number => {
    const ultima = ultimaVisita.get(l.id)
    if (ultima === undefined) return Number.POSITIVE_INFINITY
    return (dia - ultima) / intervaloDias[l.nivel].intervaloDias
  }

  const elegivel = (l: LiderancaGabinete, dia: number): boolean => {
    const ultima = ultimaVisita.get(l.id)
    return ultima === undefined || dia - ultima >= GAP_MINIMO_DIAS
  }

  /** Devido = já passou (ou atingiu) o intervalo do nível, ou nunca foi visitada. */
  const devido = (l: LiderancaGabinete, dia: number): boolean => prioridade(l, dia) >= 1

  const ehCidadePrioritaria = (l: LiderancaGabinete): boolean =>
    l.votosJadyel2026 >= VOTOS_CIDADE_PRIORITARIA

  const escolher = (
    pool: LiderancaGabinete[],
    qtd: number,
    dia: number,
    usadosNoDia: Set<number>,
    municipiosNoDia: Set<string>,
    soDevidos = false,
  ): LiderancaGabinete[] => {
    if (qtd <= 0) return []
    const escolhidos: LiderancaGabinete[] = []
    for (let k = 0; k < qtd; k++) {
      const candidatos = pool.filter(
        (l) => !usadosNoDia.has(l.id) && elegivel(l, dia) && (!soDevidos || devido(l, dia)),
      )
      if (candidatos.length === 0) break
      candidatos.sort((a, b) => {
        const pa = prioridade(a, dia)
        const pb = prioridade(b, dia)
        if (pa !== pb) return pb - pa
        // Entre empatados no tempo: município ainda sem nenhuma agenda sobe um degrau
        const aSemMun =
          !municipiosVisitados.has(a.municipio) && !municipiosNoDia.has(a.municipio) ? 1 : 0
        const bSemMun =
          !municipiosVisitados.has(b.municipio) && !municipiosNoDia.has(b.municipio) ? 1 : 0
        if (aSemMun !== bSemMun) return bSemMun - aSemMun
        // Pesos: tamanho da cidade > votos entregues > cargo
        return ordemPrioridade(a, b)
      })
      const escolhido = candidatos[0]
      usadosNoDia.add(escolhido.id)
      municipiosNoDia.add(escolhido.municipio)
      escolhidos.push(escolhido)
    }
    return escolhidos
  }

  const montarBloco = (
    prefPool: LiderancaGabinete[],
    demPool: LiderancaGabinete[],
    horarios: number,
    inicioHora: number,
    periodo: 'Manhã' | 'Tarde',
    foco: string,
    dia: number,
    usadosNoDia: Set<number>,
    municipiosNoDia: Set<string>,
    repescagem300?: LiderancaGabinete[],
  ): SlotCronograma[] => {
    // Cota de cargos altos é teto (50%), não obrigação: só entra quem já está devido pelo intervalo do nível
    const cota = Math.floor(horarios / 2)
    const altos = escolher(prefPool, cota, dia, usadosNoDia, municipiosNoDia, true)

    const vagasDemais = horarios - altos.length
    let demais: LiderancaGabinete[]
    if (repescagem300) {
      // Tarde regional: 1º cidades >= 300 votos da região; 2º repescagem de cidades >= 300 votos ainda sem visita; 3º cidades < 300 da região
      const dem300Reg = escolher(
        demPool.filter(ehCidadePrioritaria),
        vagasDemais,
        dia,
        usadosNoDia,
        municipiosNoDia,
      )
      const falta1 = vagasDemais - dem300Reg.length
      const dem300Rep =
        falta1 > 0
          ? escolher(
              repescagem300.filter((l) => !ultimaVisita.has(l.id)),
              falta1,
              dia,
              usadosNoDia,
              municipiosNoDia,
            )
          : []
      const falta2 = falta1 - dem300Rep.length
      const demMenoresReg =
        falta2 > 0
          ? escolher(
              demPool.filter((l) => !ehCidadePrioritaria(l)),
              falta2,
              dia,
              usadosNoDia,
              municipiosNoDia,
            )
          : []
      demais = [...dem300Reg, ...dem300Rep, ...demMenoresReg]
    } else {
      demais = escolher(demPool, vagasDemais, dia, usadosNoDia, municipiosNoDia)
    }

    // Se faltar demais lideranças elegíveis, completa com cargos altos devidos, sem passar do teto
    const faltam = horarios - altos.length - demais.length
    const extras = escolher(
      prefPool,
      Math.min(faltam, cota - altos.length),
      dia,
      usadosNoDia,
      municipiosNoDia,
      true,
    )
    const itens = intercalar([...altos, ...extras], demais, horarios)

    return Array.from({ length: horarios }, (_, i) => {
      const inicioMin = inicioHora * 60 + i * 30
      return {
        inicio: hhmm(inicioMin),
        fim: hhmm(inicioMin + 30),
        periodo,
        foco,
        lideranca: itens[i] ?? null,
        reserva: false,
      }
    })
  }

  /** Cota alta da manhã/tarde: Dep. Estadual ou Prefeito no núcleo A. */
  const cargoAlto = (l: LiderancaGabinete): boolean =>
    l.papel === 'Deputado estadual' || (l.papel === 'Prefeito' && l.nivel === 'A')
  const demais300Global = liderancas.filter((l) => !cargoAlto(l) && ehCidadePrioritaria(l))

  for (
    let d = new Date(INICIO_CRONOGRAMA);
    d.getTime() <= FIM_CRONOGRAMA.getTime();
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  ) {
    const dow = d.getDay()
    if (dow !== 1 && dow !== 4 && dow !== 5) continue

    const iso = formatarIsoLocal(d)
    const dia = diaIndice(d)
    const usadosNoDia = new Set<number>()
    const municipiosNoDia = new Set<string>()
    const slots: SlotCronograma[] = []

    if (dow === 4 || dow === 5) {
      // Manhã: 50% cargos altos (Dep. Est. / Prefeito A) + 50% demais lideranças de destaque (A/B)
      slots.push(
        ...montarBloco(
          liderancas.filter(cargoAlto),
          liderancas.filter((l) => !cargoAlto(l) && (l.nivel === 'A' || l.nivel === 'B')),
          4,
          10,
          'Manhã',
          '50% Dep. Est./Prefeitos · 50% Lideranças',
          dia,
          usadosNoDia,
          municipiosNoDia,
        ),
      )

      const regioes = dow === 4 ? REGIOES_QUINTA : REGIOES_SEXTA
      const daRegiao = liderancas.filter((l) => regioes.includes(l.territorio))
      slots.push(
        ...montarBloco(
          daRegiao.filter(cargoAlto),
          daRegiao.filter((l) => !cargoAlto(l)),
          8,
          14,
          'Tarde',
          regioes.join(' · '),
          dia,
          usadosNoDia,
          municipiosNoDia,
          demais300Global,
        ),
      )
    } else {
      const daRegiao = liderancas.filter((l) => REGIOES_SEGUNDA.includes(l.territorio))
      slots.push(
        ...montarBloco(
          daRegiao.filter(cargoAlto),
          daRegiao.filter((l) => !cargoAlto(l)),
          4,
          14,
          'Tarde',
          REGIOES_SEGUNDA.join(' · '),
          dia,
          usadosNoDia,
          municipiosNoDia,
          demais300Global,
        ),
      )
      // Encaixes e urgências 16h–18h: 4 × 30 min, sem sugestão automática
      for (let i = 0; i < 4; i++) {
        const inicioMin = 16 * 60 + i * 30
        slots.push({
          inicio: hhmm(inicioMin),
          fim: hhmm(inicioMin + 30),
          periodo: 'Encaixes',
          foco: 'Encaixe / urgência',
          lideranca: null,
          reserva: true,
        })
      }
    }

    for (const s of slots) {
      if (s.lideranca) {
        ultimaVisita.set(s.lideranca.id, dia)
        municipiosVisitados.add(s.lideranca.municipio)
      }
    }
    out.set(iso, slots)
  }

  return out
}

type CacheCronograma = {
  liderancas: LiderancaGabinete[]
  regrasKey: string
  cron: Map<string, SlotCronograma[]>
}

let cacheCronograma: CacheCronograma | null = null

function chaveRegras(regras: RegrasFrequenciaGabinete): string {
  return (['A', 'B', 'C'] as const)
    .map((n) => `${n}:${regras[n].periodo}:${regras[n].minutos}`)
    .join('|')
}

/** Cronograma calculado uma vez por lista de lideranças + regras (muda quando níveis/regras mudam). */
export function obterCronograma(
  liderancas: LiderancaGabinete[],
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): Map<string, SlotCronograma[]> {
  const regrasKey = chaveRegras(regras)
  if (cacheCronograma && cacheCronograma.liderancas === liderancas && cacheCronograma.regrasKey === regrasKey) {
    return cacheCronograma.cron
  }
  const cron = montarCronograma(liderancas, regras)
  cacheCronograma = { liderancas, regrasKey, cron }
  return cron
}

/** Monta os compromissos com horário exato para uma data específica, aplicando edições salvas. */
export function montarDiaCalendario(
  liderancas: LiderancaGabinete[],
  data: Date,
  overrides?: MapaSlotOverrides,
  porIdLideranca?: ReadonlyMap<number, LiderancaGabinete>,
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): DiaCalendarioGabinete {
  const d = new Date(data.getFullYear(), data.getMonth(), data.getDate())
  const diaSemana = d.getDay() // 0=Dom, 1=Seg, 4=Qui, 5=Sex
  const semanaCiclo = semanaCicloDaData(d)
  const iso = formatarIsoLocal(d)

  if (diaSemana !== 1 && diaSemana !== 4 && diaSemana !== 5) {
    return {
      iso,
      data: d,
      diaSemana,
      semanaCiclo,
      ehDiaGabinete: false,
      compromissos: [],
    }
  }

  const mapaLid =
    porIdLideranca ?? new Map<number, LiderancaGabinete>(liderancas.map((l) => [l.id, l]))

  const slots = obterCronograma(liderancas, regras).get(iso) ?? []

  const compromissos: CompromissoGabinete[] = slots.map((slot) => {
    const comp: CompromissoGabinete = {
      id: `${iso}-${slot.inicio}`,
      dataIso: iso,
      inicio: slot.inicio,
      fim: slot.fim,
      periodo: slot.periodo,
      foco: slot.foco,
      lideranca: slot.lideranca,
      reserva: slot.reserva || undefined,
    }
    const ov = overrides?.get(chaveSlotOverride(iso, slot.inicio))
    if (!ov) return comp
    return {
      ...comp,
      lideranca: ov.liderancaId != null ? (mapaLid.get(ov.liderancaId) ?? null) : null,
      editado: true,
      nota: ov.nota,
    }
  })

  return {
    iso,
    data: d,
    diaSemana,
    semanaCiclo,
    ehDiaGabinete: true,
    compromissos,
  }
}

/** Retorna todos os dias da grade mensal (incluindo preenchimento inicial/final de semana). */
export function montarGradeMensal(
  liderancas: LiderancaGabinete[],
  ano: number,
  mes: number,
  overrides?: MapaSlotOverrides,
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): Array<DiaCalendarioGabinete & { foraDoMes: boolean }> {
  const mapaLid = new Map<number, LiderancaGabinete>(liderancas.map((l) => [l.id, l]))
  const primeiro = new Date(ano, mes, 1)
  const inicioGrade = new Date(ano, mes, 1 - primeiro.getDay())
  const ultimo = new Date(ano, mes + 1, 0)
  const totalCelulas = Math.ceil((primeiro.getDay() + ultimo.getDate()) / 7) * 7

  const out: Array<DiaCalendarioGabinete & { foraDoMes: boolean }> = []
  for (let i = 0; i < totalCelulas; i++) {
    const dt = new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i)
    const dia = montarDiaCalendario(liderancas, dt, overrides, mapaLid, regras)
    out.push({ ...dia, foraDoMes: dt.getMonth() !== mes })
  }
  return out
}

/** Retorna os 3 dias de gabinete (Segunda, Quinta, Sexta) da semana da data informada. */
export function montarSemanaGabinete(
  liderancas: LiderancaGabinete[],
  dataRef: Date,
  overrides?: MapaSlotOverrides,
  regras: RegrasFrequenciaGabinete = REGRAS_FREQUENCIA_PADRAO,
): DiaCalendarioGabinete[] {
  const mapaLid = new Map<number, LiderancaGabinete>(liderancas.map((l) => [l.id, l]))
  const d = new Date(dataRef.getFullYear(), dataRef.getMonth(), dataRef.getDate())
  const diffParaSegunda = d.getDay() === 0 ? -6 : 1 - d.getDay()
  const segunda = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffParaSegunda)
  const quinta = new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + 3)
  const sexta = new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + 4)

  return [
    montarDiaCalendario(liderancas, segunda, overrides, mapaLid, regras),
    montarDiaCalendario(liderancas, quinta, overrides, mapaLid, regras),
    montarDiaCalendario(liderancas, sexta, overrides, mapaLid, regras),
  ]
}
