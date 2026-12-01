'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  RotateCcw,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  TseBusca,
  TseCarregando,
  TseErro,
  TseFilterBar,
  TsePage,
  TsePillSelect,
  TseSegmentado,
  TseTabs,
  tseTabela,
} from '@/components/tse/tse-ui'
import {
  CAPACIDADE_MENSAL_BRUTA_HORAS,
  CAPACIDADE_MENSAL_RODIZIO_HORAS,
  CAPACIDADE_SEMANAL_HORAS,
  CONFIG_NIVEL,
  calcularDemandaMensalHoras,
  classificarLideranca,
  montarGradeQuinzenal,
  type LiderancaGabineteBase,
  type LiderancaGabineteClassificada,
  type NivelGabinete,
  type NotaCriterio,
  type OverrideLiderancaGabinete,
  type PapelLideranca,
} from '@/lib/agenda-gabinete'

type AbaGabinete = 'grade' | 'classificacao' | 'metodologia'

const STORAGE_KEY = 'cockpit2026:agenda-gabinete:overrides:v1'

function carregarOverrides(): Record<number, OverrideLiderancaGabinete> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, OverrideLiderancaGabinete>
    const out: Record<number, OverrideLiderancaGabinete> = {}
    for (const [k, v] of Object.entries(parsed)) {
      const id = Number(k)
      if (!Number.isNaN(id) && v && typeof v === 'object') out[id] = v
    }
    return out
  } catch {
    return {}
  }
}

function salvarOverrides(map: Record<number, OverrideLiderancaGabinete>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage quota errors
  }
}

function formatarNumero(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function formatarHoras(h: number): string {
  return `${h.toFixed(1).replace('.', ',')}h`
}

function BadgeNivel({
  nivel,
  promovido,
}: {
  nivel: NivelGabinete
  promovido?: boolean
}) {
  const styles: Record<NivelGabinete, string> = {
    A: 'border-[#D9A502]/40 bg-[#FFF8D6] text-[#7A5C00]',
    B: 'border-[#4F6D28]/30 bg-[#EEF4E5] text-[#354B1A]',
    C: 'border-[#E5E7EB] bg-[#F5F6F8] text-[#4B5563]',
  }
  const labels: Record<NivelGabinete, string> = {
    A: 'A · Núcleo',
    B: promovido ? 'B · Atenção (2× C)' : 'B · Atenção',
    C: 'C · Base',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        styles[nivel],
      )}
    >
      {labels[nivel]}
    </span>
  )
}

function SeletorNota({
  valor,
  onChange,
  destaqueAlto,
}: {
  valor: NotaCriterio
  onChange: (n: NotaCriterio) => void
  destaqueAlto?: 'sensibilidade' | 'padrao'
}) {
  const notas: NotaCriterio[] = [1, 2, 3]
  return (
    <div className="inline-flex items-center rounded-md border border-[#E5E5DF] bg-[#F7F7F4] p-0.5">
      {notas.map((n) => {
        const ativo = valor === n
        const activeClass =
          destaqueAlto === 'sensibilidade' && n === 3
            ? 'bg-[#B45309] text-white shadow-xs'
            : 'bg-[#022B3A] text-white shadow-xs'
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={cn(
              'h-6 w-6 rounded text-[11.5px] font-semibold tabular-nums transition-colors',
              ativo ? activeClass : 'text-[#6B7280] hover:text-[#111827]',
            )}
          >
            {n}
          </button>
        )
      })}
    </div>
  )
}

export function AgendaGabinetePanel() {
  const [base, setBase] = useState<LiderancaGabineteBase[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [erro, setErro] = useState<string | null>(null)
  const [overrides, setOverrides] = useState<Record<number, OverrideLiderancaGabinete>>({})

  const [aba, setAba] = useState<AbaGabinete>('grade')
  const [semana, setSemana] = useState<'1' | '2'>('1')

  // Filtros da tabela de classificação
  const [filtroNivel, setFiltroNivel] = useState<'todos' | NivelGabinete>('todos')
  const [filtroRegiao, setFiltroRegiao] = useState<string>('todas')
  const [filtroPapel, setFiltroPapel] = useState<'todos' | PapelLideranca>('todos')
  const [busca, setBusca] = useState<string>('')

  useEffect(() => {
    setOverrides(carregarOverrides())
  }, [])

  useEffect(() => {
    let ativo = true
    async function carregar() {
      setLoading(true)
      setErro(null)
      try {
        const res = await fetch('/api/agenda-gabinete', { cache: 'no-store' })
        if (!res.ok) {
          throw new Error(`Falha ao carregar base (${res.status})`)
        }
        const json = (await res.json()) as { liderancas?: LiderancaGabineteBase[]; error?: string }
        if (json.error) throw new Error(json.error)
        if (ativo) setBase(json.liderancas ?? [])
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : 'Erro ao carregar dados')
      } finally {
        if (ativo) setLoading(false)
      }
    }
    void carregar()
    return () => {
      ativo = false
    }
  }, [])

  const atualizarOverride = (id: number, patch: Partial<OverrideLiderancaGabinete>) => {
    setOverrides((prev) => {
      const next: Record<number, OverrideLiderancaGabinete> = {
        ...prev,
        [id]: { ...(prev[id] ?? {}), ...patch },
      }
      salvarOverrides(next)
      return next
    })
  }

  const resetarAjustes = () => {
    setOverrides({})
    salvarOverrides({})
  }

  const liderancas = useMemo<LiderancaGabineteClassificada[]>(
    () => base.map((item) => classificarLideranca(item, overrides[item.id])),
    [base, overrides],
  )

  const demanda = useMemo(() => calcularDemandaMensalHoras(liderancas), [liderancas])

  const regioesDisponiveis = useMemo<string[]>(() => {
    const set = new Set<string>()
    for (const l of liderancas) set.add(l.territorio)
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [liderancas])

  const gradeSemanal = useMemo(
    () => montarGradeQuinzenal(liderancas, semana === '1' ? 1 : 2),
    [liderancas, semana],
  )

  const liderancasFiltradas = useMemo<LiderancaGabineteClassificada[]>(() => {
    const q = busca.trim().toLowerCase()
    const pesoNivel: Record<NivelGabinete, number> = { A: 3, B: 2, C: 1 }
    return liderancas
      .filter((l) => {
        if (filtroNivel !== 'todos' && l.nivel !== filtroNivel) return false
        if (filtroRegiao !== 'todas' && l.territorio !== filtroRegiao) return false
        if (filtroPapel !== 'todos' && l.papel !== filtroPapel) return false
        if (q) {
          const alvo = `${l.nome} ${l.municipio} ${l.territorio} ${l.papel}`.toLowerCase()
          if (!alvo.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        if (pesoNivel[b.nivel] !== pesoNivel[a.nivel]) return pesoNivel[b.nivel] - pesoNivel[a.nivel]
        if (b.pontuacaoTotal !== a.pontuacaoTotal) return b.pontuacaoTotal - a.pontuacaoTotal
        if (b.notaSensibilidade !== a.notaSensibilidade) return b.notaSensibilidade - a.notaSensibilidade
        return b.votosReferencia - a.votosReferencia
      })
  }, [liderancas, filtroNivel, filtroRegiao, filtroPapel, busca])

  const ocupacaoPct = Math.min(
    140,
    Math.round((demanda.totalHoras / CAPACIDADE_MENSAL_RODIZIO_HORAS) * 100),
  )
  const qtdOverrides = Object.keys(overrides).length

  return (
    <TsePage>
      <div className="mb-5">
        <h1 className="text-[20px] font-bold tracking-tight text-[#022B3A]">
          Agenda de Gabinete
        </h1>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">
          Sugestão de rodízio quinzenal por região, votação proporcional e sensibilidade política
        </p>
      </div>

      {loading ? (
        <TseCarregando texto="Carregando lideranças e montando rodízio do gabinete…" />
      ) : erro ? (
        <TseErro>{erro}</TseErro>
      ) : (
        <div className="space-y-5">
          {/* KPIs de Capacidade Real vs Demanda */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  Capacidade útil / mês
                </span>
                <Clock className="h-4 w-4 text-[#6B7280]" />
              </div>
              <p className="mt-1.5 text-[22px] font-bold tabular-nums text-[#022B3A]">
                {CAPACIDADE_MENSAL_RODIZIO_HORAS}h
                <span className="ml-1.5 text-[12px] font-normal text-[#6B7280]">
                  ({CAPACIDADE_SEMANAL_HORAS}h/sem · {CAPACIDADE_MENSAL_BRUTA_HORAS}h brutas)
                </span>
              </p>
              <p className="mt-1 text-[11.5px] text-[#6B7280]">
                Qui 6h · Sex 6h · Seg 2h + 2h encaixes (16h–18h)
              </p>
            </div>

            <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6B7280]">
                  Demanda do rodízio
                </span>
                <CalendarClock className="h-4 w-4 text-[#6B7280]" />
              </div>
              <p className="mt-1.5 text-[22px] font-bold tabular-nums text-[#022B3A]">
                {formatarHoras(demanda.totalHoras)}
                <span className="ml-1.5 text-[12px] font-medium text-[#6B7280]">
                  ({ocupacaoPct}% da capacidade)
                </span>
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFEA]">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    ocupacaoPct > 105 ? 'bg-[#B45309]' : 'bg-[var(--tse-green)]',
                  )}
                  style={{ width: `${Math.min(100, ocupacaoPct)}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setAba('classificacao')
                setFiltroNivel('A')
              }}
              className="rounded-[10px] border border-[#EAEAE5] bg-white p-4 text-left shadow-xs transition-colors hover:border-[#D9A502]/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#7A5C00]">
                  A · Núcleo (quinzenal)
                </span>
                <span className="rounded-full bg-[#FFF8D6] px-2 py-0.5 text-[11px] font-semibold text-[#7A5C00]">
                  30 min
                </span>
              </div>
              <p className="mt-1.5 text-[22px] font-bold tabular-nums text-[#022B3A]">
                {formatarNumero(demanda.qtdA)}
                <span className="ml-1.5 text-[12px] font-normal text-[#6B7280]">
                  lideranças · {formatarHoras(demanda.horasA)}/mês
                </span>
              </p>
              <p className="mt-1 text-[11.5px] text-[#6B7280]">
                Prefeitos e formadores regionais
              </p>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setAba('classificacao')
                  setFiltroNivel('B')
                }}
                className="rounded-[10px] border border-[#EAEAE5] bg-white p-3.5 text-left shadow-xs transition-colors hover:border-[#4F6D28]/50"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#354B1A]">
                  B · Atenção
                </span>
                <p className="mt-1 text-[20px] font-bold tabular-nums text-[#022B3A]">
                  {formatarNumero(demanda.qtdB)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280]">
                  Mensal · {formatarHoras(demanda.horasB)}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAba('classificacao')
                  setFiltroNivel('C')
                }}
                className="rounded-[10px] border border-[#EAEAE5] bg-white p-3.5 text-left shadow-xs transition-colors hover:border-[#9CA3AF]"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#4B5563]">
                  C · Base
                </span>
                <p className="mt-1 text-[20px] font-bold tabular-nums text-[#022B3A]">
                  {formatarNumero(demanda.qtdC)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280]">
                  Trimestral · {formatarHoras(demanda.horasC)}
                </p>
              </button>
            </div>
          </div>

          {/* Abas principais */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TseTabs
              ativa={aba}
              onChange={(v) => setAba(v as AbaGabinete)}
              abas={[
                { id: 'grade', label: 'Grade quinzenal (Rodízio)' },
                {
                  id: 'classificacao',
                  label: `Classificação das lideranças (${formatarNumero(liderancas.length)})`,
                },
                { id: 'metodologia', label: 'Metodologia & Regras' },
              ]}
            />

            {qtdOverrides > 0 ? (
              <button
                type="button"
                onClick={resetarAjustes}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAEAE5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#4B5563] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar notas padrão ({qtdOverrides})
              </button>
            ) : null}
          </div>

          {/* ABA 1 — GRADE QUINZENAL */}
          {aba === 'grade' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-3">
                <div>
                  <p className="text-[13.5px] font-semibold text-[#022B3A]">
                    Ciclo quinzenal por região
                  </p>
                  <p className="text-[12px] text-[#6B7280]">
                    A cada duas semanas o gabinete passa por todas as regiões e ouve todos os prefeitos do núcleo.
                  </p>
                </div>
                <TseSegmentado
                  valor={semana}
                  onChange={(v) => setSemana(v as '1' | '2')}
                  opcoes={[
                    { id: '1', label: 'Semana 1 (Ímpar)' },
                    { id: '2', label: 'Semana 2 (Par)' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {gradeSemanal.map((bloco) => (
                  <section
                    key={bloco.id}
                    className={cn(
                      'overflow-hidden rounded-[10px] border bg-white shadow-xs',
                      bloco.ehEncaixe ? 'border-[#D9A502]/50' : 'border-[#EAEAE5]',
                    )}
                  >
                    <header
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3',
                        bloco.ehEncaixe
                          ? 'border-[#D9A502]/30 bg-[#FFFDF2]'
                          : 'border-[#F2F2EE] bg-[#FAFAF8]',
                      )}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[14px] font-bold text-[#022B3A]">
                            {bloco.diaLabel} · {bloco.periodoLabel}
                          </h3>
                          <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#374151] ring-1 ring-[#E5E5DF]">
                            {bloco.horarioRange}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12px] text-[#6B7280]">
                          {bloco.focoLabel} — {bloco.regioes.join(' · ')}
                        </p>
                      </div>
                      <span className="text-[11.5px] font-semibold tabular-nums text-[#6B7280]">
                        {bloco.slots.filter((s) => s.lideranca).length}/{bloco.slots.length} slots
                      </span>
                    </header>

                    <div className="divide-y divide-[#F2F2EE]">
                      {bloco.slots.map((slot) => {
                        const l = slot.lideranca
                        const atendidoHoje =
                          l?.ultimoAtendimentoIso &&
                          l.ultimoAtendimentoIso.slice(0, 10) === new Date().toISOString().slice(0, 10)

                        return (
                          <div
                            key={`${bloco.id}-${slot.horario}`}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12.5px] transition-colors hover:bg-[#FAFAF7]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="w-[88px] shrink-0 font-mono text-[11.5px] font-medium text-[#6B7280]">
                                {slot.horario}
                              </span>
                              {l ? (
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate font-semibold text-[#111827]">
                                      {l.nome}
                                    </span>
                                    <BadgeNivel nivel={l.nivel} promovido={l.promovidoPorRegraC} />
                                    {l.notaSensibilidade === 3 ? (
                                      <span className="inline-flex items-center gap-0.5 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#92400E]">
                                        <AlertTriangle className="h-3 w-3" />
                                        Sensível
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="mt-0.5 truncate text-[11.5px] text-[#6B7280]">
                                    {l.papel} · {l.municipio} ({l.territorio})
                                    {l.votosReferencia > 0
                                      ? ` · ${formatarNumero(l.votosReferencia)} votos`
                                      : ''}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-[12px] italic text-[#9CA3AF]">
                                  {slot.observacao ?? 'Horário disponível'}
                                </span>
                              )}
                            </div>

                            {l ? (
                              <button
                                type="button"
                                onClick={() =>
                                  atualizarOverride(l.id, {
                                    ultimoAtendimentoIso: atendidoHoje
                                      ? null
                                      : new Date().toISOString(),
                                  })
                                }
                                className={cn(
                                  'inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                                  atendidoHoje
                                    ? 'border-[#4F6D28]/40 bg-[#EEF4E5] text-[#354B1A]'
                                    : 'border-[#E5E5DF] bg-white text-[#4B5563] hover:border-[#4F6D28]/40 hover:text-[#354B1A]',
                                )}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {atendidoHoje ? 'Atendido' : 'Marcar'}
                              </button>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          ) : null}

          {/* ABA 2 — CLASSIFICAÇÃO DAS LIDERANÇAS */}
          {aba === 'classificacao' ? (
            <div className="space-y-3">
              <TseFilterBar>
                <TsePillSelect
                  rotulo="Nível"
                  value={filtroNivel}
                  onChange={(e) => setFiltroNivel(e.target.value as 'todos' | NivelGabinete)}
                >
                  <option value="todos">Todos os níveis</option>
                  <option value="A">A – Núcleo (quinzenal)</option>
                  <option value="B">B – Atenção (mensal)</option>
                  <option value="C">C – Base (trimestral)</option>
                </TsePillSelect>
                <TsePillSelect
                  rotulo="Região"
                  value={filtroRegiao}
                  onChange={(e) => setFiltroRegiao(e.target.value)}
                >
                  <option value="todas">Todas as regiões</option>
                  {regioesDisponiveis.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </TsePillSelect>
                <TsePillSelect
                  rotulo="Cargo"
                  value={filtroPapel}
                  onChange={(e) => setFiltroPapel(e.target.value as 'todos' | PapelLideranca)}
                >
                  <option value="todos">Todos os cargos</option>
                  <option value="Prefeito">Prefeito</option>
                  <option value="Vice-prefeito">Vice-prefeito</option>
                  <option value="Vereador">Vereador</option>
                  <option value="Ex-prefeito">Ex-prefeito</option>
                  <option value="Liderança">Liderança</option>
                </TsePillSelect>
                <TseBusca
                  value={busca}
                  onChange={setBusca}
                  placeholder="Buscar liderança, cidade ou região"
                />
              </TseFilterBar>

              <p className="text-[12px] text-[#6B7280]">
                Exibindo <strong className="text-[#111827]">{formatarNumero(liderancasFiltradas.length)}</strong>{' '}
                lideranças. Clique nas notas <strong className="text-[#111827]">1 · 2 · 3</strong> para recalibrar
                Votação, Sensibilidade ou Peso regional — o nível e a grade quinzenal atualizam na hora.
              </p>

              <div className={tseTabela.container} data-tse-tabela>
                <table className={tseTabela.table}>
                  <thead>
                    <tr className={tseTabela.thead}>
                      <th className={tseTabela.th}>Liderança</th>
                      <th className={tseTabela.th}>Município · Região</th>
                      <th className={cn(tseTabela.th, 'text-right')}>Votos Jadyel 2026 / %</th>
                      <th className={cn(tseTabela.th, 'text-center')}>Votação (1–3)</th>
                      <th className={cn(tseTabela.th, 'text-center')}>Sensibilidade (1–3)</th>
                      <th className={cn(tseTabela.th, 'text-center')}>Peso regional (1–3)</th>
                      <th className={cn(tseTabela.th, 'text-center')}>Nível · Freq.</th>
                      <th className={cn(tseTabela.th, 'text-right')}>Regra C → B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liderancasFiltradas.map((l) => (
                      <tr
                        key={l.id}
                        className="border-t border-[#F2F2EE] transition-colors hover:bg-[#FAFAF7]"
                      >
                        <td className={tseTabela.td}>
                          <p className="font-semibold text-[#111827]">{l.nome}</p>
                          <p className="text-[11.5px] text-[#6B7280]">
                            {l.papel}
                            {l.cargoOriginal ? ` · ${l.cargoOriginal}` : ''}
                          </p>
                        </td>
                        <td className={tseTabela.td}>
                          <p className="font-medium text-[#111827]">{l.municipio}</p>
                          <p className="text-[11.5px] text-[#6B7280]">{l.territorio}</p>
                        </td>
                        <td className={cn(tseTabela.td, 'text-right tabular-nums')}>
                          <p className="font-semibold text-[#111827]">
                            {l.votosReferencia > 0 ? formatarNumero(l.votosReferencia) : '—'}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {l.pctProporcional > 0 ? `${l.pctProporcional.toFixed(1).replace('.', ',')}%` : '—'}
                          </p>
                        </td>
                        <td className={cn(tseTabela.td, 'text-center')}>
                          <SeletorNota
                            valor={l.notaVotacao}
                            onChange={(n) => atualizarOverride(l.id, { notaVotacao: n })}
                          />
                        </td>
                        <td className={cn(tseTabela.td, 'text-center')}>
                          <SeletorNota
                            valor={l.notaSensibilidade}
                            destaqueAlto="sensibilidade"
                            onChange={(n) => atualizarOverride(l.id, { notaSensibilidade: n })}
                          />
                        </td>
                        <td className={cn(tseTabela.td, 'text-center')}>
                          <SeletorNota
                            valor={l.notaPesoRegional}
                            onChange={(n) => atualizarOverride(l.id, { notaPesoRegional: n })}
                          />
                        </td>
                        <td className={cn(tseTabela.td, 'text-center')}>
                          <div className="flex flex-col items-center gap-0.5">
                            <BadgeNivel nivel={l.nivel} promovido={l.promovidoPorRegraC} />
                            <span className="text-[11px] text-[#6B7280]">
                              {l.frequenciaLabel} · {l.duracaoMin}m
                            </span>
                          </div>
                        </td>
                        <td className={cn(tseTabela.td, 'text-right')}>
                          {l.nivel === 'C' || l.promovidoPorRegraC ? (
                            <button
                              type="button"
                              onClick={() =>
                                atualizarOverride(l.id, {
                                  pedidosConsecutivosC: l.pedidosConsecutivosC >= 2 ? 0 : 2,
                                })
                              }
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                                l.promovidoPorRegraC
                                  ? 'border-[#4F6D28]/40 bg-[#EEF4E5] text-[#354B1A]'
                                  : 'border-[#E5E5DF] bg-white text-[#4B5563] hover:border-[#4F6D28]/40 hover:text-[#354B1A]',
                              )}
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                              {l.promovidoPorRegraC ? 'Promovido (2×)' : '2 pedidos → B'}
                            </button>
                          ) : (
                            <span className="text-[11.5px] text-[#9CA3AF]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {/* ABA 3 — METODOLOGIA & REGRAS PRÁTICAS */}
          {aba === 'metodologia' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2 text-[#022B3A]">
                  <Users className="h-4 w-4 text-[#005B8F]" />
                  <h3 className="text-[14.5px] font-bold">Pontuação composta (nota de 1 a 3)</h3>
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#6B7280]">
                  Não escolha um critério só: a votação diz quem merece mais tempo; a sensibilidade diz com que
                  frequência a pessoa precisa ser atendida.
                </p>
                <ul className="mt-4 space-y-2.5 text-[13px] text-[#374151]">
                  <li className="rounded-lg bg-[#FAFAF8] p-3">
                    <strong className="text-[#022B3A]">Votação proporcional:</strong> votos obtidos divididos pelos
                    votos válidos estimados do município.
                  </li>
                  <li className="rounded-lg bg-[#FAFAF8] p-3">
                    <strong className="text-[#022B3A]">Sensibilidade:</strong> risco de se afastar e contaminar outras
                    lideranças da cidade se ficar sem retorno.
                  </li>
                  <li className="rounded-lg bg-[#FAFAF8] p-3">
                    <strong className="text-[#022B3A]">Peso regional:</strong> capacidade de formar opinião além do
                    próprio município (prefeitos e formadores regionais).
                  </li>
                </ul>
              </div>

              <div className="rounded-[10px] border border-[#EAEAE5] bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2 text-[#022B3A]">
                  <MapPin className="h-4 w-4 text-[#005B8F]" />
                  <h3 className="text-[14.5px] font-bold">Níveis, capacidade e regras práticas</h3>
                </div>
                <div className="mt-3 space-y-2.5">
                  {(['A', 'B', 'C'] as NivelGabinete[]).map((n) => (
                    <div key={n} className="rounded-lg border border-[#F2F2EE] p-3">
                      <div className="flex items-center justify-between">
                        <BadgeNivel nivel={n} />
                        <span className="text-[12px] font-semibold text-[#374151]">
                          {CONFIG_NIVEL[n].frequenciaLabel} · {CONFIG_NIVEL[n].duracaoMin} min
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-[#6B7280]">{CONFIG_NIVEL[n].descricao}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-lg border border-[#D9A502]/40 bg-[#FFFDF2] p-3.5 text-[12.5px] text-[#374151]">
                  <p className="font-bold text-[#7A5C00]">Duas regras práticas</p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                    <li>
                      <strong>Reavalie a sensibilidade a cada trimestre.</strong> Ela muda mais rápido que a votação.
                    </li>
                    <li>
                      <strong>Promoção automática C → B:</strong> se uma liderança do nível C pedir para ser atendida
                      duas vezes seguidas, ela sobe para o nível B.
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </TsePage>
  )
}
