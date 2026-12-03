'use client'

import { Fragment, useEffect, useMemo, useState, type ComponentType, type SVGProps } from 'react'
import { CheckCircle2, ChevronRight, MapPin, Target, UsersRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  TseBusca,
  TseFilterBar,
  TsePillSelect,
  TseSegmentado,
  tseLinkAcaoClass,
  tseTabela,
} from '@/components/tse/tse-ui'
import {
  CAPACIDADE_MENSAL_HORAS,
  REGRAS_FREQUENCIA_PADRAO,
  demandaMensalHoras,
  montarDiaCalendario,
  resolverFrequencias,
  type LiderancaGabinete,
  type NivelGabinete,
  type RegrasFrequenciaGabinete,
} from '@/lib/agenda-gabinete'

type IconeLucide = ComponentType<SVGProps<SVGSVGElement>>
type Horizonte = '15' | '30' | '90'
type FiltroStatus = 'todos' | 'coberto' | 'parcial' | 'sem'

type CoberturaLideranca = {
  lideranca: LiderancaGabinete
  vezes: number
  proximaData: Date | null
}

type CoberturaMunicipio = {
  municipio: string
  territorio: string
  votosJadyel2026: number
  liderancas: CoberturaLideranca[]
  total: number
  cobertas: number
  status: 'coberto' | 'parcial' | 'sem'
}

const ORDEM_NIVEL: Record<NivelGabinete, number> = { A: 0, B: 1, C: 2 }
const COR_NIVEL: Record<NivelGabinete, string> = {
  A: '#EBB402',
  B: '#4F6D28',
  C: '#3B82F6',
}
const PAGE_SIZE = 5

function formatarNumero(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function formatarHoras(h: number): string {
  return `${h.toFixed(1).replace('.', ',')} h`
}

function formatarDataCurta(d: Date): string {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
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
        'inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ring-1',
        estilo[nivel],
      )}
    >
      {nivel}
    </span>
  )
}

function BadgeStatus({ status }: { status: 'coberto' | 'parcial' | 'sem' }) {
  const cfg = {
    coberto: { label: 'Coberto', cls: 'bg-[#EEF4E5] text-[#354B1A] ring-[#4F6D28]/30' },
    parcial: { label: 'Parcial', cls: 'bg-[#FFF8D6] text-[#7A5C00] ring-[#D9A502]/40' },
    sem: { label: 'Sem cobertura', cls: 'bg-[#F5F6F8] text-[#6B7280] ring-[#E5E7EB]' },
  }[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 whitespace-nowrap',
        cfg.cls,
      )}
    >
      {cfg.label}
    </span>
  )
}

export function AgendaGabineteCobertura({
  liderancas,
  regras = REGRAS_FREQUENCIA_PADRAO,
}: {
  liderancas: LiderancaGabinete[]
  regras?: RegrasFrequenciaGabinete
}) {
  const frequencias = useMemo(() => resolverFrequencias(regras), [regras])
  const [horizonte, setHorizonte] = useState<Horizonte>('30')
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('todos')
  const [filtroRegiao, setFiltroRegiao] = useState<string>('todas')
  const [busca, setBusca] = useState<string>('')
  const [pagina, setPagina] = useState<number>(1)
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set<string>())

  const demanda = useMemo(() => demandaMensalHoras(liderancas, regras), [liderancas, regras])
  const coberturaDemandaPct =
    demanda > 0 ? Math.round((CAPACIDADE_MENSAL_HORAS / demanda) * 1000) / 10 : 100

  const { municipios, resumo } = useMemo(() => {
    const dias = Number(horizonte)
    const now = new Date()
    const hoje = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const mapaLid = new Map<number, LiderancaGabinete>(liderancas.map((l) => [l.id, l]))

    const contagemPorId = new Map<number, { vezes: number; proximaData: Date | null }>()
    for (let i = 0; i < dias; i++) {
      const dt = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i)
      const dia = montarDiaCalendario(liderancas, dt, undefined, mapaLid, regras)
      if (!dia.ehDiaGabinete) continue
      for (const comp of dia.compromissos) {
        if (!comp.lideranca) continue
        const prev = contagemPorId.get(comp.lideranca.id)
        if (!prev) {
          contagemPorId.set(comp.lideranca.id, { vezes: 1, proximaData: dt })
        } else {
          prev.vezes += 1
        }
      }
    }

    const porMunicipio = new Map<string, CoberturaMunicipio>()
    let lidCobertas = 0
    const porNivel: Record<NivelGabinete, { total: number; cobertas: number }> = {
      A: { total: 0, cobertas: 0 },
      B: { total: 0, cobertas: 0 },
      C: { total: 0, cobertas: 0 },
    }

    for (const l of liderancas) {
      const info = contagemPorId.get(l.id)
      const vezes = info?.vezes ?? 0
      const coberta = vezes > 0

      porNivel[l.nivel].total += 1
      if (coberta) {
        lidCobertas += 1
        porNivel[l.nivel].cobertas += 1
      }

      const chave = l.municipio
      let grupo = porMunicipio.get(chave)
      if (!grupo) {
        grupo = {
          municipio: l.municipio,
          territorio: l.territorio,
          votosJadyel2026: l.votosJadyel2026,
          liderancas: [],
          total: 0,
          cobertas: 0,
          status: 'sem',
        }
        porMunicipio.set(chave, grupo)
      } else {
        grupo.votosJadyel2026 = Math.max(grupo.votosJadyel2026, l.votosJadyel2026)
      }
      grupo.liderancas.push({
        lideranca: l,
        vezes,
        proximaData: info?.proximaData ?? null,
      })
      grupo.total += 1
      if (coberta) grupo.cobertas += 1
    }

    const listaMunicipios = Array.from(porMunicipio.values())
      .map((m) => {
        m.liderancas.sort(
          (a, b) =>
            Number(b.vezes > 0) - Number(a.vezes > 0) ||
            ORDEM_NIVEL[a.lideranca.nivel] - ORDEM_NIVEL[b.lideranca.nivel] ||
            a.lideranca.nome.localeCompare(b.lideranca.nome, 'pt-BR'),
        )
        m.status = m.cobertas === 0 ? 'sem' : m.cobertas === m.total ? 'coberto' : 'parcial'
        return m
      })
      .sort((a, b) => b.votosJadyel2026 - a.votosJadyel2026 || a.municipio.localeCompare(b.municipio, 'pt-BR'))

    const munComCobertura = listaMunicipios.filter((m) => m.cobertas > 0).length

    return {
      municipios: listaMunicipios,
      resumo: {
        totalMunicipios: listaMunicipios.length,
        munComCobertura,
        totalLiderancas: liderancas.length,
        lidCobertas,
        porNivel,
      },
    }
  }, [liderancas, horizonte, regras])

  const regioes = useMemo<string[]>(() => {
    const set = new Set<string>()
    for (const m of municipios) set.add(m.territorio)
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [municipios])

  const filtrados = useMemo<CoberturaMunicipio[]>(() => {
    const q = busca.trim().toLowerCase()
    return municipios.filter((m) => {
      if (filtroStatus !== 'todos' && m.status !== filtroStatus) return false
      if (filtroRegiao !== 'todas' && m.territorio !== filtroRegiao) return false
      if (!q) return true
      if (`${m.municipio} ${m.territorio}`.toLowerCase().includes(q)) return true
      return m.liderancas.some((l) => l.lideranca.nome.toLowerCase().includes(q))
    })
  }, [municipios, filtroStatus, filtroRegiao, busca])

  useEffect(() => {
    setPagina(1)
  }, [filtroStatus, filtroRegiao, busca, horizonte])

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const inicio = (paginaAtual - 1) * PAGE_SIZE
  const paginaItens = filtrados.slice(inicio, inicio + PAGE_SIZE)
  const fimExibido = Math.min(inicio + PAGE_SIZE, filtrados.length)

  const paginasVisiveis = useMemo(() => {
    if (totalPaginas <= 7) return Array.from({ length: totalPaginas }, (_, i) => i + 1)
    const set = new Set<number>([1, totalPaginas, paginaAtual])
    for (let d = 1; d <= 2; d++) {
      if (paginaAtual - d > 1) set.add(paginaAtual - d)
      if (paginaAtual + d < totalPaginas) set.add(paginaAtual + d)
    }
    return [...set].sort((a, b) => a - b)
  }, [totalPaginas, paginaAtual])

  const alternar = (mun: string) => {
    setAbertos((prev) => {
      const next = new Set(prev)
      if (next.has(mun)) next.delete(mun)
      else next.add(mun)
      return next
    })
  }

  const todosAbertos = paginaItens.length > 0 && paginaItens.every((m) => abertos.has(m.municipio))
  const alternarTodos = () => {
    if (todosAbertos) {
      setAbertos((prev) => {
        const next = new Set(prev)
        for (const m of paginaItens) next.delete(m.municipio)
        return next
      })
    } else {
      setAbertos((prev) => {
        const next = new Set(prev)
        for (const m of paginaItens) next.add(m.municipio)
        return next
      })
    }
  }

  const pctMun =
    resumo.totalMunicipios > 0
      ? Math.round((resumo.munComCobertura / resumo.totalMunicipios) * 1000) / 10
      : 0
  const pctLid =
    resumo.totalLiderancas > 0
      ? Math.round((resumo.lidCobertas / resumo.totalLiderancas) * 1000) / 10
      : 0

  const kpis: {
    label: string
    valor: string
    Icone: IconeLucide
    barra?: number
    detalhe?: string
    alerta?: boolean
  }[] = [
    {
      label: 'Municípios atendidos',
      valor: `${formatarNumero(resumo.munComCobertura)} / ${formatarNumero(resumo.totalMunicipios)}`,
      Icone: MapPin,
      barra: pctMun,
      detalhe: `${pctMun.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% no período`,
    },
    {
      label: 'Lideranças atendidas',
      valor: `${formatarNumero(resumo.lidCobertas)} / ${formatarNumero(resumo.totalLiderancas)}`,
      Icone: UsersRound,
      barra: pctLid,
      detalhe: `${pctLid.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% no período`,
    },
    {
      label: 'Demanda coberta em 1 mês',
      valor: `${coberturaDemandaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
      Icone: Target,
      alerta: coberturaDemandaPct < 100,
      detalhe: `${CAPACIDADE_MENSAL_HORAS} h de capacidade para ${formatarHoras(demanda)} de demanda`,
    },
  ]

  const niveisBarra: Array<{ nivel: NivelGabinete; titulo: string }> = [
    { nivel: 'A', titulo: 'Núcleo' },
    { nivel: 'B', titulo: 'Atenção' },
    { nivel: 'C', titulo: 'Base' },
  ]

  return (
    <div className="space-y-4">
      <section
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        aria-label="Indicadores de cobertura"
      >
        {kpis.map(({ label, valor, Icone, barra, detalhe, alerta }) => (
          <div
            key={label}
            className={cn(
              'flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 shadow-[0_2px_6px_rgba(16,24,40,0.025)]',
              alerta ? 'border-[#FECACA] bg-[#FEF2F2]' : 'border-[#E2E5E9] bg-white',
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
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  'text-[24px] font-extrabold leading-none tabular-nums',
                  alerta ? 'text-[#991B1B]' : 'text-[#202328]',
                )}
              >
                {valor}
              </p>
              <p className="mt-1.5 text-[11px] font-medium leading-snug text-[#717780]">{label}</p>
              {barra != null ? (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EBEDF0]">
                  <div
                    className="h-full rounded-full bg-[#1F7A4D]"
                    style={{ width: `${Math.min(100, Math.max(0, barra))}%` }}
                  />
                </div>
              ) : null}
              {detalhe ? (
                <p className={cn('mt-1.5 text-[11px]', alerta ? 'text-[#991B1B]/80' : 'text-[#6B7280]')}>
                  {detalhe}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,0.7fr)]">
        <section className="rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-3.5 shadow-[0_2px_6px_rgba(16,24,40,0.025)]">
          <h3 className="text-[13px] font-bold text-[#022B3A]">Cobertura por nível</h3>
          <ul className="mt-3 space-y-2.5">
            {niveisBarra.map(({ nivel, titulo }) => {
              const item = resumo.porNivel[nivel]
              const pct = item.total > 0 ? (item.cobertas / item.total) * 100 : 0
              return (
                <li key={nivel} className="flex items-center gap-2.5 text-[12px]">
                  <span className="inline-flex w-[7.5rem] shrink-0 items-center gap-1.5 font-semibold text-[#202328]">
                    <span
                      className="h-2.5 w-2.5 rounded-[2px]"
                      style={{ backgroundColor: COR_NIVEL[nivel] }}
                      aria-hidden
                    />
                    {nivel} · {titulo}
                  </span>
                  <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[#EBEDF0]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, pct))}%`,
                        backgroundColor: COR_NIVEL[nivel],
                      }}
                    />
                  </div>
                  <span className="shrink-0 tabular-nums text-[#4B5563]">
                    {formatarNumero(item.cobertas)} / {formatarNumero(item.total)}
                    <span className="ml-1 text-[#6B7280]">
                      ({pct.toFixed(1).replace('.', ',')}%)
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-3.5 shadow-[0_2px_6px_rgba(16,24,40,0.025)]">
          <h3 className="text-[13px] font-bold text-[#022B3A]">
            Resumo da cobertura{' '}
            <span className="font-medium text-[#6B7280]">({horizonte} dias)</span>
          </h3>
          <ul className="mt-3 space-y-2 text-[12.5px]">
            <li className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEF4E5] text-[#354B1A]">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
              <p className="min-w-0">
                <span className="text-[#6B7280]">Municípios atendidos:</span>{' '}
                <strong className="tabular-nums text-[#202328]">
                  {formatarNumero(resumo.munComCobertura)} de {formatarNumero(resumo.totalMunicipios)}
                </strong>{' '}
                <strong className="tabular-nums text-[#1F7A4D]">
                  ({Math.round(pctMun).toLocaleString('pt-BR')}%)
                </strong>
              </p>
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EEF4E5] text-[#354B1A]">
                <UsersRound className="h-3.5 w-3.5" />
              </span>
              <p className="min-w-0">
                <span className="text-[#6B7280]">Lideranças atendidas:</span>{' '}
                <strong className="tabular-nums text-[#202328]">
                  {formatarNumero(resumo.lidCobertas)} de {formatarNumero(resumo.totalLiderancas)}
                </strong>{' '}
                <strong className="tabular-nums text-[#1F7A4D]">
                  ({Math.round(pctLid).toLocaleString('pt-BR')}%)
                </strong>
              </p>
            </li>
          </ul>
        </section>
      </div>

      <TseFilterBar>
        <TsePillSelect
          rotulo="Status"
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value as FiltroStatus)}
        >
          <option value="todos">Todos</option>
          <option value="coberto">Cobertos</option>
          <option value="parcial">Parciais</option>
          <option value="sem">Sem cobertura</option>
        </TsePillSelect>
        <TsePillSelect
          rotulo="Região"
          value={filtroRegiao}
          onChange={(e) => setFiltroRegiao(e.target.value)}
          selectClassName="max-w-[180px] truncate"
        >
          <option value="todas">Todas as regiões</option>
          {regioes.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </TsePillSelect>
        <TseBusca value={busca} onChange={setBusca} placeholder="Buscar município ou liderança" />
        <div className="ml-auto">
          <TseSegmentado
            valor={horizonte}
            onChange={(v) => setHorizonte(v as Horizonte)}
            opcoes={[
              { id: '15', label: '15 dias' },
              { id: '30', label: '30 dias' },
              { id: '90', label: '90 dias' },
            ]}
          />
        </div>
        {filtroStatus !== 'todos' || filtroRegiao !== 'todas' || busca ? (
          <button
            type="button"
            onClick={() => {
              setFiltroStatus('todos')
              setFiltroRegiao('todas')
              setBusca('')
            }}
            className={tseLinkAcaoClass}
          >
            Limpar
          </button>
        ) : null}
      </TseFilterBar>

      <div className={tseTabela.container} data-tse-tabela>
        <table className={tseTabela.table}>
          <thead>
            <tr className={tseTabela.thead}>
              <th className={cn(tseTabela.th, 'w-9 text-center')}>
                <button
                  type="button"
                  onClick={alternarTodos}
                  title={todosAbertos ? 'Recolher todos' : 'Expandir todos'}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#6B7280] hover:bg-[#EAEAE5] hover:text-[#111827]"
                >
                  <ChevronRight
                    className={cn('h-3.5 w-3.5 transition-transform', todosAbertos && 'rotate-90')}
                  />
                </button>
              </th>
              <th className={tseTabela.th}>Município · Região</th>
              <th className={cn(tseTabela.th, 'w-32 text-right')}>Votos Jadyel 2026</th>
              <th className={cn(tseTabela.th, 'min-w-[200px] text-center')}>Cobertura</th>
              <th className={cn(tseTabela.th, 'w-24 text-right')}>Lideranças</th>
              <th className={cn(tseTabela.th, 'w-32 text-right')}>Situação</th>
            </tr>
          </thead>
          <tbody>
            {paginaItens.map((m) => {
              const aberto = abertos.has(m.municipio)
              const pct = m.total > 0 ? (m.cobertas / m.total) * 100 : 0
              return (
                <Fragment key={m.municipio}>
                  <tr
                    onClick={() => alternar(m.municipio)}
                    className={cn(
                      'group cursor-pointer border-t border-[#F2F2EE] transition-colors hover:bg-[#FAFAF7]',
                      aberto && 'bg-[#FAFAF8]',
                    )}
                  >
                    <td className={cn(tseTabela.td, 'w-9 text-center text-[#6B7280]')}>
                      <ChevronRight
                        className={cn(
                          'mx-auto h-4 w-4 transition-transform group-hover:text-[#111827]',
                          aberto && 'rotate-90 text-[#111827]',
                        )}
                      />
                    </td>
                    <td className={tseTabela.td}>
                      <p className="font-semibold text-[#111827]">{m.municipio}</p>
                      <p className="text-[11.5px] text-[#6B7280]">{m.territorio}</p>
                    </td>
                    <td className={cn(tseTabela.td, 'text-right tabular-nums font-semibold text-[#111827]')}>
                      {m.votosJadyel2026 > 0 ? formatarNumero(m.votosJadyel2026) : '—'}
                    </td>
                    <td className={tseTabela.td}>
                      <div className="flex flex-nowrap items-center justify-center gap-2 whitespace-nowrap">
                        <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-[#EFEFEA] sm:w-20">
                          <div
                            className="h-full rounded-full bg-[var(--tse-green)]"
                            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                          />
                        </div>
                        <span className="shrink-0 text-[12px] font-semibold tabular-nums text-[#111827]">
                          {m.cobertas} / {m.total}
                        </span>
                        <span className="shrink-0 text-[12px] tabular-nums text-[#6B7280]">
                          ({pct.toFixed(1).replace('.', ',')}%)
                        </span>
                      </div>
                    </td>
                    <td className={cn(tseTabela.td, 'text-right tabular-nums font-semibold text-[#111827]')}>
                      {formatarNumero(m.total)}
                    </td>
                    <td className={cn(tseTabela.td, 'text-right')}>
                      <BadgeStatus status={m.status} />
                    </td>
                  </tr>

                  {aberto
                    ? m.liderancas.map(({ lideranca: l, vezes, proximaData }) => (
                        <tr
                          key={l.id}
                          className="border-t border-[#F2F2EE] bg-[#FAFAF8]/80 text-[12.5px]"
                        >
                          <td className="px-3 py-2" />
                          <td className="px-3 py-2 pl-6">
                            <div className="flex items-center gap-2">
                              <BadgeNivelMini nivel={l.nivel} />
                              <span className="font-medium text-[#111827]">{l.nome}</span>
                              <span className="text-[11.5px] text-[#6B7280]">· {l.papel}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right text-[11.5px] text-[#6B7280]">
                            {frequencias[l.nivel].frequencia}
                          </td>
                          <td className="px-3 py-2 text-center text-[12px] tabular-nums text-[#374151]">
                            {vezes > 0 ? `${vezes}× no período` : '—'}
                          </td>
                          <td className="px-3 py-2" />
                          <td className="px-3 py-2 text-right text-[12px]">
                            {vezes > 0 && proximaData ? (
                              <span className="font-medium text-[#354B1A]">
                                Próx. {formatarDataCurta(proximaData)}
                              </span>
                            ) : (
                              <span className="text-[#9CA3AF]">Fora do período</span>
                            )}
                          </td>
                        </tr>
                      ))
                    : null}
                </Fragment>
              )
            })}
            {paginaItens.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-[13px] text-[#6B7280]">
                  Nenhum município com os filtros aplicados.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {filtrados.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#6B7280]">
          <p>
            Exibindo{' '}
            <strong className="text-[#111827]">
              {inicio + 1}–{fimExibido}
            </strong>{' '}
            de <strong className="text-[#111827]">{formatarNumero(filtrados.length)}</strong>{' '}
            municípios · {PAGE_SIZE} por página
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={paginaAtual <= 1}
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              className="rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1 font-medium text-[#374151] disabled:opacity-40"
            >
              Anterior
            </button>
            {paginasVisiveis.map((num, idx) => {
              const prev = paginasVisiveis[idx - 1]
              const gap = prev != null && num - prev > 1
              return (
                <span key={num} className="inline-flex items-center gap-1">
                  {gap ? <span className="px-1">…</span> : null}
                  <button
                    type="button"
                    onClick={() => setPagina(num)}
                    className={cn(
                      'min-w-[28px] rounded-md px-2 py-1 font-semibold tabular-nums',
                      num === paginaAtual
                        ? 'bg-[#EBB402] text-[#333333]'
                        : 'border border-[#E5E5DF] bg-white text-[#374151] hover:bg-[#F5F6F8]',
                    )}
                  >
                    {num}
                  </button>
                </span>
              )
            })}
            <button
              type="button"
              disabled={paginaAtual >= totalPaginas}
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              className="rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1 font-medium text-[#374151] disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
