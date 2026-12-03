'use client'

import { useEffect, useMemo, useState, type ComponentType, type SVGProps } from 'react'
import {
  ArrowLeftRight,
  CalendarCheck2,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Target,
  UsersRound,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { TseSegmentado } from '@/components/tse/tse-ui'
import {
  CAPACIDADE_MENSAL_HORAS,
  REGRAS_FREQUENCIA_PADRAO,
  chaveSlotOverride,
  demandaMensalHoras,
  montarDiaCalendario,
  montarGradeMensal,
  montarSemanaGabinete,
  resolverFrequencias,
  type CompromissoGabinete,
  type DiaCalendarioGabinete,
  type LiderancaGabinete,
  type NivelGabinete,
  type RegrasFrequenciaGabinete,
  type SlotOverrideGabinete,
} from '@/lib/agenda-gabinete'

type IconeLucide = ComponentType<SVGProps<SVGSVGElement>>

const COR_NIVEL: Record<NivelGabinete, string> = {
  A: '#EBB402',
  B: '#4F6D28',
  C: '#3B82F6',
}

const REGRAS_APLICADAS = [
  'Níveis A, B e C',
  'Peso por cidade, cargo e votação',
  'Rodízio regional',
  'Fila por tempo sem visita',
  'Gap mínimo de 7 dias',
  'Segunda 16h–18h para encaixes',
] as const

type ModoCalendario = 'mes' | 'semana' | 'dia'

type SlotApiRow = {
  data: string
  inicio: string
  lideranca_id: number | null
  nota: string | null
}

const DIAS_SEMANA_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function mesmoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function ehAnteriorAHoje(d: Date, hoje: Date): boolean {
  return d.getTime() < hoje.getTime()
}

function capitalizar(texto: string): string {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto
}

function formatarMesAno(d: Date): string {
  return capitalizar(d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
}

function formatarDiaCompleto(d: Date): string {
  return capitalizar(
    d.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  )
}

function formatarCurto(d: Date): string {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function proximoDiaGabinete(aPartirDe: Date): Date {
  const d = new Date(aPartirDe.getFullYear(), aPartirDe.getMonth(), aPartirDe.getDate())
  for (let i = 1; i <= 7; i++) {
    const cand = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)
    const dow = cand.getDay()
    if (dow === 1 || dow === 4 || dow === 5) return cand
  }
  return d
}

function BadgeNivelMini({ nivel }: { nivel: NivelGabinete }) {
  const estilo: Record<NivelGabinete, string> = {
    A: 'bg-[#FFF8D6] text-[#7A5C00] ring-[#D9A502]/40',
    B: 'bg-[#EEF4E5] text-[#354B1A] ring-[#4F6D28]/30',
    C: 'bg-[#F5F6F8] text-[#4B5563] ring-[#E5E7EB]',
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1',
        estilo[nivel],
      )}
    >
      {nivel}
    </span>
  )
}

export function AgendaGabineteCalendario({
  liderancas,
  regras = REGRAS_FREQUENCIA_PADRAO,
}: {
  liderancas: LiderancaGabinete[]
  regras?: RegrasFrequenciaGabinete
}) {
  const frequencias = useMemo(() => resolverFrequencias(regras), [regras])
  const hoje = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  }, [])

  const [modo, setModo] = useState<ModoCalendario>('mes')
  const [dataRef, setDataRef] = useState<Date>(hoje)

  const [overridesMap, setOverridesMap] = useState<Map<string, SlotOverrideGabinete>>(
    () => new Map<string, SlotOverrideGabinete>(),
  )
  const [salvando, setSalvando] = useState<boolean>(false)
  const [erroSlot, setErroSlot] = useState<string | null>(null)

  // Modal de edição de horário
  const [editando, setEditando] = useState<{
    dia: DiaCalendarioGabinete
    slot: CompromissoGabinete
  } | null>(null)
  const [buscaLid, setBuscaLid] = useState<string>('')
  const [notaEdit, setNotaEdit] = useState<string>('')
  const [horarioTroca, setHorarioTroca] = useState<string>('')

  const carregarOverrides = async () => {
    try {
      const res = await fetch('/api/agenda-gabinete/slots', { cache: 'no-store' })
      if (!res.ok) return
      const json = (await res.json()) as { slots?: SlotApiRow[] }
      const next = new Map<string, SlotOverrideGabinete>()
      for (const s of json.slots ?? []) {
        const dataIso = String(s.data).slice(0, 10)
        next.set(chaveSlotOverride(dataIso, s.inicio), {
          data: dataIso,
          inicio: s.inicio,
          liderancaId: s.lideranca_id,
          nota: s.nota,
        })
      }
      setOverridesMap(next)
    } catch {
      // mantém estado atual em caso de falha silenciosa na leitura inicial
    }
  }

  useEffect(() => {
    void carregarOverrides()
  }, [])

  const gradeMensal = useMemo(
    () => montarGradeMensal(liderancas, dataRef.getFullYear(), dataRef.getMonth(), overridesMap, regras),
    [liderancas, dataRef, overridesMap, regras],
  )

  const diasSemana = useMemo(
    () => montarSemanaGabinete(liderancas, dataRef, overridesMap, regras),
    [liderancas, dataRef, overridesMap, regras],
  )

  const diaAtual = useMemo(
    () => montarDiaCalendario(liderancas, dataRef, overridesMap, undefined, regras),
    [liderancas, dataRef, overridesMap, regras],
  )

  const navegar = (delta: number) => {
    setDataRef((prev) => {
      if (modo === 'mes') return new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
      if (modo === 'semana') return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta * 7)
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta)
    })
  }

  const abrirEdicao = (dia: DiaCalendarioGabinete, slot: CompromissoGabinete) => {
    setErroSlot(null)
    setBuscaLid('')
    setNotaEdit(slot.nota ?? '')
    setHorarioTroca('')
    setEditando({ dia, slot })
  }

  const salvarSlots = async (
    slots: Array<{ data: string; inicio: string; liderancaId: number | null; nota?: string | null }>,
  ) => {
    setSalvando(true)
    setErroSlot(null)
    try {
      const res = await fetch('/api/agenda-gabinete/slots', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slots }),
      })
      const json = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? `Falha ao salvar (${res.status})`)

      setOverridesMap((prev) => {
        const next = new Map(prev)
        for (const s of slots) {
          next.set(chaveSlotOverride(s.data, s.inicio), {
            data: s.data,
            inicio: s.inicio,
            liderancaId: s.liderancaId,
            nota: s.nota?.trim() || null,
          })
        }
        return next
      })
      setEditando(null)
    } catch (e) {
      setErroSlot(e instanceof Error ? e.message : 'Erro ao salvar horário')
    } finally {
      setSalvando(false)
    }
  }

  const restaurarSlot = async (dataIso: string, inicio: string) => {
    setSalvando(true)
    setErroSlot(null)
    try {
      const res = await fetch('/api/agenda-gabinete/slots', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: dataIso, inicio }),
      })
      const json = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? `Falha ao restaurar (${res.status})`)

      setOverridesMap((prev) => {
        const next = new Map(prev)
        next.delete(chaveSlotOverride(dataIso, inicio))
        return next
      })
      setEditando(null)
    } catch (e) {
      setErroSlot(e instanceof Error ? e.message : 'Erro ao restaurar horário')
    } finally {
      setSalvando(false)
    }
  }

  const alternarPosicaoHorario = async () => {
    if (!editando || !horarioTroca) return
    const destino = editando.dia.compromissos.find((c) => c.inicio === horarioTroca)
    if (!destino) return
    const origem = editando.slot

    await salvarSlots([
      {
        data: origem.dataIso,
        inicio: origem.inicio,
        liderancaId: destino.lideranca?.id ?? null,
        nota: destino.nota ?? null,
      },
      {
        data: destino.dataIso,
        inicio: destino.inicio,
        liderancaId: origem.lideranca?.id ?? null,
        nota: notaEdit.trim() || origem.nota || null,
      },
    ])
  }

  const liderancasFiltradasModal = useMemo<LiderancaGabinete[]>(() => {
    const q = buscaLid.trim().toLowerCase()
    const lista = q
      ? liderancas.filter((l) => `${l.nome} ${l.municipio} ${l.papel}`.toLowerCase().includes(q))
      : liderancas
    return lista.slice(0, 30)
  }, [liderancas, buscaLid])

  const tituloPeriodo = useMemo(() => {
    if (modo === 'mes') return formatarMesAno(dataRef)
    if (modo === 'semana') {
      const seg = diasSemana[0]?.data ?? dataRef
      const sex = diasSemana[2]?.data ?? dataRef
      return `Semana de ${formatarCurto(seg)} a ${formatarCurto(sex)}`
    }
    return formatarDiaCompleto(dataRef)
  }, [modo, dataRef, diasSemana])

  const municipiosCount = useMemo(
    () => new Set(liderancas.map((l) => l.municipio.trim().toLowerCase()).filter(Boolean)).size,
    [liderancas],
  )
  const demanda = useMemo(() => demandaMensalHoras(liderancas, regras), [liderancas, regras])
  /** Parcela da demanda mensal que a capacidade de 1 mês consegue cobrir. */
  const coberturaDemandaPct =
    demanda > 0 ? Math.round((CAPACIDADE_MENSAL_HORAS / demanda) * 1000) / 10 : 100
  const compromissosMes = useMemo(
    () =>
      gradeMensal.reduce(
        (acc, celula) =>
          acc +
          (celula.foraDoMes ? 0 : celula.compromissos.filter((c) => c.lideranca && !c.reserva).length),
        0,
      ),
    [gradeMensal],
  )

  const fmtNum = (n: number) => Math.round(n).toLocaleString('pt-BR')
  const fmtHoras = (h: number) => `${h.toFixed(1).replace('.', ',')} h`
  const labelPeriodoSelect = capitalizar(
    dataRef.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', ''),
  )

  const kpis: {
    label: string
    valor: string
    Icone: IconeLucide
    alerta?: boolean
  }[] = [
    { label: 'Lideranças na base', valor: fmtNum(liderancas.length), Icone: UsersRound },
    { label: 'Municípios', valor: fmtNum(municipiosCount), Icone: MapPin },
    { label: 'Demanda mensal', valor: fmtHoras(demanda), Icone: Layers },
    { label: 'Capacidade mensal', valor: `${CAPACIDADE_MENSAL_HORAS} h`, Icone: Clock },
    {
      label: 'Demanda coberta em 1 mês',
      valor: `${coberturaDemandaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
      Icone: Target,
      alerta: coberturaDemandaPct < 100,
    },
    { label: 'Compromissos na agenda', valor: fmtNum(compromissosMes), Icone: CalendarCheck2 },
  ]

  return (
    <div className="space-y-4">
      <section
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
        aria-label="Indicadores da agenda de gabinete"
      >
        {kpis.map(({ label, valor, Icone, alerta }) => (
          <div
            key={label}
            className={cn(
              'flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 shadow-[0_2px_6px_rgba(16,24,40,0.025)]',
              alerta
                ? 'border-[#FECACA] bg-[#FEF2F2]'
                : 'border-[#E2E5E9] bg-white',
            )}
          >
            <span
              className={cn(
                'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                alerta ? 'bg-[#FEE2E2] text-[#B91C1C]' : 'bg-[#FFF5CF] text-[#9A7A00]',
              )}
              aria-hidden
            >
              <Icone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  'text-[24px] font-extrabold leading-none tabular-nums',
                  alerta ? 'text-[#991B1B]' : 'text-[#202328]',
                )}
              >
                {valor}
              </p>
              <p className="mt-1.5 text-[11px] font-medium leading-snug text-[#717780]">{label}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="space-y-3 rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-[0_2px_6px_rgba(16,24,40,0.025)]">
          <h3 className="text-[13.5px] font-bold text-[#022B3A]">Configuração da Agenda</h3>

          <label className="block text-[11.5px] font-semibold text-[#6B7280]">
            Período
            <select
              value={`${dataRef.getFullYear()}-${dataRef.getMonth()}`}
              onChange={(e) => {
                const [y, m] = e.target.value.split('-').map(Number)
                setDataRef(new Date(y, m, 1))
                setModo('mes')
              }}
              className="mt-1 h-9 w-full cursor-pointer rounded-md border border-[#E5E5DF] bg-[#FAFAF8] px-2.5 text-[13px] font-semibold text-[#111827] outline-none"
            >
              {[-1, 0, 1, 2].map((delta) => {
                const d = new Date(hoje.getFullYear(), hoje.getMonth() + delta, 1)
                return (
                  <option key={`${d.getFullYear()}-${d.getMonth()}`} value={`${d.getFullYear()}-${d.getMonth()}`}>
                    {capitalizar(
                      d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', ''),
                    )}
                  </option>
                )
              })}
              {![-1, 0, 1, 2].some((delta) => {
                const d = new Date(hoje.getFullYear(), hoje.getMonth() + delta, 1)
                return d.getFullYear() === dataRef.getFullYear() && d.getMonth() === dataRef.getMonth()
              }) ? (
                <option value={`${dataRef.getFullYear()}-${dataRef.getMonth()}`}>{labelPeriodoSelect}</option>
              ) : null}
            </select>
          </label>

          <label className="block text-[11.5px] font-semibold text-[#6B7280]">
            Horário de atendimento
            <select
              disabled
              className="mt-1 h-9 w-full cursor-not-allowed rounded-md border border-[#E5E5DF] bg-[#FAFAF8] px-2.5 text-[13px] font-semibold text-[#111827] opacity-90 outline-none"
              defaultValue="padrao"
            >
              <option value="padrao">Qui/Sex 10–18 · Seg 14–18</option>
            </select>
          </label>

          <label className="block text-[11.5px] font-semibold text-[#6B7280]">
            Duração padrão
            <select
              disabled
              className="mt-1 h-9 w-full cursor-not-allowed rounded-md border border-[#E5E5DF] bg-[#FAFAF8] px-2.5 text-[13px] font-semibold text-[#111827] opacity-90 outline-none"
              defaultValue="30"
            >
              <option value="30">30 minutos (A/B) · 20 min (C)</option>
            </select>
          </label>

          <label className="block text-[11.5px] font-semibold text-[#6B7280]">
            Intervalo entre atendimentos
            <select
              disabled
              className="mt-1 h-9 w-full cursor-not-allowed rounded-md border border-[#E5E5DF] bg-[#FAFAF8] px-2.5 text-[13px] font-semibold text-[#111827] opacity-90 outline-none"
              defaultValue="continuo"
            >
              <option value="continuo">Slots contínuos</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              setDataRef(hoje)
              setModo('mes')
              void carregarOverrides()
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#EBB402] px-3 py-2.5 text-[13px] font-bold text-[#333333] transition-opacity hover:opacity-90"
          >
            <CalendarPlus className="h-4 w-4" />
            Gerar agenda automática
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void carregarOverrides()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#E5E5DF] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#374151] transition-colors hover:bg-[#F5F6F8]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Recalcular
            </button>
            <button
              type="button"
              aria-label="Mais opções"
              title="Mais opções em breve"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E5E5DF] bg-white text-[#6B7280] transition-colors hover:bg-[#F5F6F8]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          <div className="border-t border-[#F2F2EE] pt-3">
            <p className="text-[11.5px] font-bold uppercase tracking-wide text-[#6B7280]">
              Regras aplicadas
            </p>
            <ul className="mt-2 space-y-1.5">
              {REGRAS_APLICADAS.map((regra) => (
                <li key={regra} className="flex items-start gap-2 text-[12px] text-[#374151]">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F7A4D]" aria-hidden />
                  <span>{regra}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="min-w-0 space-y-3">
      {/* Barra superior do calendário */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDataRef(hoje)}
            className="rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1 text-[12px] font-medium text-[#374151] transition-colors hover:bg-[#F5F6F8]"
          >
            Hoje
          </button>
          <div className="inline-flex items-center rounded-md border border-[#E5E5DF] bg-white">
            <button
              type="button"
              onClick={() => navegar(-1)}
              aria-label="Período anterior"
              className="p-1.5 text-[#4B5563] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navegar(1)}
              aria-label="Próximo período"
              className="border-l border-[#E5E5DF] p-1.5 text-[#4B5563] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h2 className="ml-1 text-[14.5px] font-bold text-[#022B3A]">{tituloPeriodo}</h2>
        </div>

        <TseSegmentado
          valor={modo}
          onChange={(v) => setModo(v as ModoCalendario)}
          opcoes={[
            { id: 'mes', label: 'Mês' },
            { id: 'semana', label: 'Semana' },
            { id: 'dia', label: 'Dia' },
          ]}
        />
      </div>

      {/* MODO MÊS */}
      {modo === 'mes' ? (
        <div className="overflow-hidden rounded-[10px] border border-[#EAEAE5] bg-white">
          <div className="grid grid-cols-7 border-b border-[#EAEAE5] bg-[#FAFAF8]">
            {DIAS_SEMANA_CURTOS.map((d) => (
              <div
                key={d}
                className="px-2.5 py-2 text-center text-[11px] font-bold uppercase tracking-wide text-[#6B7280]"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[#F2F2EE]">
            {gradeMensal.map((celula) => {
              const ehHoje = mesmoDia(celula.data, hoje)
              const passado = ehAnteriorAHoje(celula.data, hoje)
              const mostrarEventos = !celula.foraDoMes && !passado
              const comLideranca = mostrarEventos
                ? celula.compromissos.filter((c) => c.lideranca)
                : []
              const visiveis = comLideranca.slice(0, 3)
              const restantes = Math.max(0, comLideranca.length - visiveis.length)

              return (
                <button
                  key={celula.iso}
                  type="button"
                  onClick={() => {
                    setDataRef(celula.data)
                    setModo('dia')
                  }}
                  className={cn(
                    'flex min-h-[112px] flex-col p-2 text-left transition-colors hover:bg-[#FAFAF7]',
                    (celula.foraDoMes || passado) && 'bg-[#FAFAF9] text-[#9CA3AF]',
                    mostrarEventos && celula.ehDiaGabinete && 'bg-white',
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums',
                        ehHoje
                          ? 'bg-[#EBB402] text-[#111827]'
                          : celula.foraDoMes || passado
                            ? 'text-[#9CA3AF]'
                            : 'text-[#111827]',
                      )}
                    >
                      {celula.data.getDate()}
                    </span>
                    {celula.ehDiaGabinete && mostrarEventos ? (
                      <span className="text-[10px] font-semibold text-[#6B7280]">
                        S{celula.semanaCiclo}
                      </span>
                    ) : null}
                  </div>

                  {visiveis.length > 0 ? (
                    <div className="mt-1.5 space-y-1">
                      {visiveis.map((c) => {
                        const nivel = c.lideranca?.nivel
                        return (
                          <div
                            key={c.id}
                            className="truncate rounded-r bg-[#F7F8FA] py-0.5 pl-1.5 pr-1 text-[10.5px] leading-tight text-[#202328]"
                            style={{
                              borderLeft: `3px solid ${nivel ? COR_NIVEL[nivel] : '#D1D5DB'}`,
                            }}
                          >
                            <span className="font-mono text-[10px] text-[#6B7280]">{c.inicio}</span>{' '}
                            <span className="font-medium">{c.lideranca?.nome}</span>
                          </div>
                        )
                      })}
                      {restantes > 0 ? (
                        <p className="px-1 text-[10.5px] font-semibold text-[#005B8F]">
                          +{restantes} {restantes === 1 ? 'horário' : 'horários'}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* MODO SEMANA */}
      {modo === 'semana' ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {diasSemana.map((dia) => {
            const ehHoje = mesmoDia(dia.data, hoje)
            const passado = ehAnteriorAHoje(dia.data, hoje)
            return (
              <section
                key={dia.iso}
                className={cn(
                  'overflow-hidden rounded-[10px] border border-[#EAEAE5] bg-white',
                  passado && 'opacity-60',
                )}
              >
                <header className="flex items-center justify-between border-b border-[#F2F2EE] bg-[#FAFAF8] px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDataRef(dia.data)
                      setModo('dia')
                    }}
                    className="text-left hover:underline"
                  >
                    <p className="text-[13.5px] font-bold text-[#022B3A]">
                      {capitalizar(dia.data.toLocaleDateString('pt-BR', { weekday: 'long' }))}
                    </p>
                    <p className="text-[11.5px] text-[#6B7280]">
                      {formatarCurto(dia.data)}
                    </p>
                  </button>
                  {ehHoje ? (
                    <span className="rounded-full bg-[#EBB402] px-2 py-0.5 text-[10.5px] font-bold text-[#111827]">
                      Hoje
                    </span>
                  ) : null}
                </header>

                {passado ? (
                  <p className="px-4 py-4 text-[12px] italic text-[#9CA3AF]">
                    Data anterior a hoje — sem agendamentos sugeridos.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#F2F2EE]">
                    {dia.compromissos.map((c) => (
                      <li
                        key={c.id}
                        className={cn(
                          'group flex items-start justify-between gap-2 px-3.5 py-2 transition-colors hover:bg-[#FAFAF7]',
                          c.reserva && 'bg-[#FFFDF2]',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => abrirEdicao(dia, c)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        >
                          <span className="mt-0.5 w-[42px] shrink-0 font-mono text-[11px] font-medium text-[#6B7280]">
                            {c.inicio}
                          </span>
                          <div className="min-w-0">
                            {c.lideranca ? (
                              <>
                                <p className="truncate text-[12.5px] font-semibold text-[#111827]">
                                  {c.lideranca.nome}
                                </p>
                                <p className="truncate text-[11px] text-[#6B7280]">
                                  {c.lideranca.papel} · {c.lideranca.municipio}
                                  {c.reserva ? ' · Encaixe' : ''}
                                </p>
                              </>
                            ) : c.reserva ? (
                              <p className="inline-flex items-center gap-1 text-[12px] font-medium text-[#7A5C00]">
                                <Plus className="h-3 w-3" />
                                Incluir encaixe / urgência
                              </p>
                            ) : (
                              <p className="text-[12px] italic text-[#9CA3AF]">Horário livre</p>
                            )}
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {c.lideranca ? <BadgeNivelMini nivel={c.lideranca.nivel} /> : null}
                          <button
                            type="button"
                            onClick={() => abrirEdicao(dia, c)}
                            title="Editar horário"
                            className="rounded p-1 text-[#9CA3AF] opacity-0 transition-opacity hover:bg-[#EFEFEA] hover:text-[#111827] group-hover:opacity-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      ) : null}

      {/* MODO DIA */}
      {modo === 'dia' ? (
        ehAnteriorAHoje(diaAtual.data, hoje) ? (
          <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-6 text-center">
            <p className="text-[14px] font-semibold text-[#022B3A]">Data anterior a hoje</p>
            <p className="mt-1 text-[12.5px] text-[#6B7280]">
              A sugestão de agenda começa a partir de hoje ({formatarCurto(hoje)}).
            </p>
            <button
              type="button"
              onClick={() => setDataRef(proximoDiaGabinete(hoje))}
              className="mt-3 rounded-md bg-[#005B8F] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#004A75]"
            >
              Ir para o próximo dia de gabinete
            </button>
          </div>
        ) : diaAtual.ehDiaGabinete ? (
          <div className="overflow-hidden rounded-[10px] border border-[#EAEAE5] bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2F2EE] bg-[#FAFAF8] px-4 py-3">
              <p className="text-[13px] font-semibold text-[#022B3A]">
                {diaAtual.compromissos.length} horários no dia
              </p>
              <span className="text-[12px] text-[#6B7280]">
                Clique em qualquer horário para trocar liderança, alternar horário ou incluir encaixe
              </span>
            </header>
            <ul className="divide-y divide-[#F2F2EE]">
              {diaAtual.compromissos.map((c) => (
                <li
                  key={c.id}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#FAFAF7]',
                    c.reserva && 'bg-[#FFFDF2]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="w-[96px] shrink-0 font-mono text-[12px] font-semibold text-[#4B5563]">
                      {c.inicio} – {c.fim}
                    </span>
                    <div className="min-w-0">
                      {c.lideranca ? (
                        <>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-[13.5px] font-semibold text-[#111827]">
                              {c.lideranca.nome}
                            </p>
                            {c.reserva ? (
                              <span className="rounded bg-[#FFF8D6] px-1.5 py-0.5 text-[10px] font-semibold text-[#7A5C00]">
                                Encaixe
                              </span>
                            ) : null}
                            {c.editado && !c.reserva ? (
                              <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#3730A3]">
                                Editado
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[12px] text-[#6B7280]">
                            {c.lideranca.papel} · {c.lideranca.municipio} ({c.lideranca.territorio})
                            {c.lideranca.votosJadyel2026 > 0
                              ? ` · ${c.lideranca.votosJadyel2026.toLocaleString('pt-BR')} votos`
                              : ''}
                          </p>
                          {c.nota ? (
                            <p className="mt-0.5 text-[11.5px] italic text-[#4B5563]">Obs.: {c.nota}</p>
                          ) : null}
                        </>
                      ) : c.reserva ? (
                        <p className="text-[13px] font-medium text-[#7A5C00]">
                          Encaixe / urgência disponível
                        </p>
                      ) : (
                        <p className="text-[12.5px] italic text-[#9CA3AF]">Horário disponível</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {c.lideranca ? (
                      <div className="flex items-center gap-2 text-[11.5px] text-[#6B7280]">
                        <span>{frequencias[c.lideranca.nivel].frequencia}</span>
                        <BadgeNivelMini nivel={c.lideranca.nivel} />
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => abrirEdicao(diaAtual, c)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#374151] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827]"
                    >
                      {c.reserva && !c.lideranca ? (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          Incluir
                        </>
                      ) : (
                        <>
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </>
                      )}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-6 text-center">
            <p className="text-[14px] font-semibold text-[#022B3A]">
              Sem atendimento de gabinete neste dia
            </p>
            <p className="mt-1 text-[12.5px] text-[#6B7280]">
              O gabinete atende às segundas (14h–18h), quintas (10h–12h e 14h–18h) e sextas (10h–12h e 14h–18h).
            </p>
            <button
              type="button"
              onClick={() => setDataRef(proximoDiaGabinete(dataRef))}
              className="mt-3 rounded-md bg-[#005B8F] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#004A75]"
            >
              Ir para o próximo dia de gabinete
            </button>
          </div>
        )
      ) : null}

      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-2.5 text-[11.5px] text-[#4B5563]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: COR_NIVEL.A }} aria-hidden />
          Nível A · Núcleo (quinzenal)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: COR_NIVEL.B }} aria-hidden />
          Nível B · Atenção (mensal)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: COR_NIVEL.C }} aria-hidden />
          Nível C · Base (trimestral)
        </span>
        <span className="text-[#6B7280]">S1 / S2 · Semana de atendimento</span>
      </footer>
        </div>
      </div>

      {/* MODAL DE EDIÇÃO DE HORÁRIO */}
      {editando ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !salvando && setEditando(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-[12px] border border-[#EAEAE5] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-[#F2F2EE] bg-[#FAFAF8] px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-bold text-[#022B3A]">
                  {editando.slot.reserva ? 'Encaixe / Urgência' : 'Editar horário'} ·{' '}
                  {editando.slot.inicio} – {editando.slot.fim}
                </h3>
                <p className="text-[12px] text-[#6B7280]">
                  {formatarDiaCompleto(editando.dia.data)}
                  {editando.slot.lideranca ? ` · Atual: ${editando.slot.lideranca.nome}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditando(null)}
                disabled={salvando}
                className="rounded-md p-1 text-[#6B7280] hover:bg-[#EAEAE5] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="space-y-4 p-5">
              {erroSlot ? (
                <p className="rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">
                  {erroSlot}
                </p>
              ) : null}

              {/* Alternar posição com outro horário do mesmo dia */}
              <div className="rounded-lg border border-[#EAEAE5] bg-[#FAFAF8] p-3">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#022B3A]">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-[#005B8F]" />
                  Mudar horário (alternar posição com outra liderança)
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <select
                    value={horarioTroca}
                    onChange={(e) => setHorarioTroca(e.target.value)}
                    disabled={salvando}
                    className="h-9 flex-1 rounded-md border border-[#E5E5DF] bg-white px-2.5 text-[12.5px] text-[#111827]"
                  >
                    <option value="">Escolha o horário para trocar de lugar…</option>
                    {editando.dia.compromissos
                      .filter((c) => c.inicio !== editando.slot.inicio)
                      .map((c) => (
                        <option key={c.inicio} value={c.inicio}>
                          {c.inicio} – {c.fim} ·{' '}
                          {c.lideranca
                            ? `${c.lideranca.nome} (${c.lideranca.municipio})`
                            : c.reserva
                              ? 'Encaixe livre'
                              : 'Horário livre'}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!horarioTroca || salvando}
                    onClick={() => void alternarPosicaoHorario()}
                    className="h-9 shrink-0 rounded-md bg-[#005B8F] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#004A75] disabled:opacity-40"
                  >
                    Alternar
                  </button>
                </div>
              </div>

              {/* Trocar liderança ou incluir encaixe */}
              <div>
                <label className="text-[12px] font-semibold text-[#022B3A]">
                  {editando.slot.reserva ? 'Escolher liderança para o encaixe' : 'Trocar por outra liderança'}
                </label>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#9CA3AF]" />
                  <input
                    type="text"
                    value={buscaLid}
                    onChange={(e) => setBuscaLid(e.target.value)}
                    placeholder="Buscar por nome, município ou cargo…"
                    className="h-9 w-full rounded-md border border-[#E5E5DF] bg-white pl-8 pr-3 text-[12.5px] text-[#111827] placeholder:text-[#9CA3AF]"
                  />
                </div>
                <input
                  type="text"
                  value={notaEdit}
                  onChange={(e) => setNotaEdit(e.target.value)}
                  placeholder="Observação opcional (ex.: urgência obra, encaixe pedido pelo prefeito)"
                  className="mt-2 h-8 w-full rounded-md border border-[#E5E5DF] bg-white px-2.5 text-[12px] text-[#111827] placeholder:text-[#9CA3AF]"
                />
                <ul className="mt-2 max-h-52 divide-y divide-[#F2F2EE] overflow-y-auto rounded-md border border-[#EAEAE5]">
                  {liderancasFiltradasModal.map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() =>
                          void salvarSlots([
                            {
                              data: editando.slot.dataIso,
                              inicio: editando.slot.inicio,
                              liderancaId: l.id,
                              nota: notaEdit.trim() || null,
                            },
                          ])
                        }
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] transition-colors hover:bg-[#FAFAF7]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#111827]">{l.nome}</p>
                          <p className="truncate text-[11px] text-[#6B7280]">
                            {l.papel} · {l.municipio} ({l.territorio})
                          </p>
                        </div>
                        <BadgeNivelMini nivel={l.nivel} />
                      </button>
                    </li>
                  ))}
                  {liderancasFiltradasModal.length === 0 ? (
                    <li className="px-3 py-4 text-center text-[12px] text-[#9CA3AF]">
                      Nenhuma liderança encontrada.
                    </li>
                  ) : null}
                </ul>
              </div>

              {/* Rodapé com ações de limpar / restaurar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F2EE] pt-3">
                <div className="flex items-center gap-2">
                  {editando.slot.lideranca ? (
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() =>
                        void salvarSlots([
                          {
                            data: editando.slot.dataIso,
                            inicio: editando.slot.inicio,
                            liderancaId: null,
                            nota: null,
                          },
                        ])
                      }
                      className="rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#4B5563] hover:bg-[#F5F6F8]"
                    >
                      Liberar horário
                    </button>
                  ) : null}
                  {editando.slot.editado ? (
                    <button
                      type="button"
                      disabled={salvando}
                      onClick={() => void restaurarSlot(editando.slot.dataIso, editando.slot.inicio)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#4B5563] hover:bg-[#F5F6F8]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurar automático
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => setEditando(null)}
                  className="rounded-md border border-[#E5E5DF] bg-white px-3 py-1.5 text-[12px] font-medium text-[#374151] hover:bg-[#F5F6F8]"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
