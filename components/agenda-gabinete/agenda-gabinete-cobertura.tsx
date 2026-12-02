'use client'

import { Fragment, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  TseBusca,
  TseFilterBar,
  TsePillSelect,
  TseSegmentado,
  tseTabela,
} from '@/components/tse/tse-ui'
import {
  FREQUENCIA,
  montarDiaCalendario,
  type LiderancaGabinete,
  type NivelGabinete,
} from '@/lib/agenda-gabinete'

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

function formatarNumero(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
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
}: {
  liderancas: LiderancaGabinete[]
}) {
  const [horizonte, setHorizonte] = useState<Horizonte>('30')
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('todos')
  const [filtroRegiao, setFiltroRegiao] = useState<string>('todas')
  const [busca, setBusca] = useState<string>('')
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set<string>())

  const { municipios, resumo } = useMemo(() => {
    const dias = Number(horizonte)
    const now = new Date()
    const hoje = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const mapaLid = new Map<number, LiderancaGabinete>(liderancas.map((l) => [l.id, l]))

    const contagemPorId = new Map<number, { vezes: number; proximaData: Date | null }>()
    for (let i = 0; i < dias; i++) {
      const dt = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i)
      const dia = montarDiaCalendario(liderancas, dt, undefined, mapaLid)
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
  }, [liderancas, horizonte])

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

  const alternar = (mun: string) => {
    setAbertos((prev) => {
      const next = new Set(prev)
      if (next.has(mun)) next.delete(mun)
      else next.add(mun)
      return next
    })
  }

  const todosAbertos = filtrados.length > 0 && filtrados.every((m) => abertos.has(m.municipio))
  const alternarTodos = () => {
    if (todosAbertos) setAbertos(new Set<string>())
    else setAbertos(new Set<string>(filtrados.map((m) => m.municipio)))
  }

  const pctMun =
    resumo.totalMunicipios > 0
      ? Math.round((resumo.munComCobertura / resumo.totalMunicipios) * 100)
      : 0
  const pctLid =
    resumo.totalLiderancas > 0
      ? Math.round((resumo.lidCobertas / resumo.totalLiderancas) * 100)
      : 0

  return (
    <div className="space-y-4">
      {/* Resumo + horizonte */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] text-[#4B5563]">
          <span>
            Municípios atendidos:{' '}
            <strong className="text-[#111827]">
              {formatarNumero(resumo.munComCobertura)}/{formatarNumero(resumo.totalMunicipios)}
            </strong>{' '}
            <span className="font-semibold text-[var(--tse-green)]">({pctMun}%)</span>
          </span>
          <span>
            Lideranças atendidas:{' '}
            <strong className="text-[#111827]">
              {formatarNumero(resumo.lidCobertas)}/{formatarNumero(resumo.totalLiderancas)}
            </strong>{' '}
            <span className="font-semibold text-[#005B8F]">({pctLid}%)</span>
          </span>
          <span className="text-[12px] text-[#6B7280]">
            A {resumo.porNivel.A.cobertas}/{resumo.porNivel.A.total} · B {resumo.porNivel.B.cobertas}/
            {resumo.porNivel.B.total} · C {resumo.porNivel.C.cobertas}/{resumo.porNivel.C.total}
          </span>
        </div>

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

      {/* Filtros */}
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
        >
          <option value="todas">Todas as regiões</option>
          {regioes.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </TsePillSelect>
        <TseBusca value={busca} onChange={setBusca} placeholder="Buscar município ou liderança" />
      </TseFilterBar>

      {/* Tabela agrupada por Município > Liderança */}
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
                  <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', todosAbertos && 'rotate-90')} />
                </button>
              </th>
              <th className={tseTabela.th}>Município · Região</th>
              <th className={cn(tseTabela.th, 'w-32 text-right')}>Votos Jadyel 2026</th>
              <th className={cn(tseTabela.th, 'w-44 text-center')}>Cobertura</th>
              <th className={cn(tseTabela.th, 'w-32 text-right')}>Situação</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((m) => {
              const aberto = abertos.has(m.municipio)
              const pct = m.total > 0 ? Math.round((m.cobertas / m.total) * 100) : 0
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
                      <div className="flex items-center justify-center gap-2.5">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#EFEFEA]">
                          <div
                            className="h-full rounded-full bg-[var(--tse-green)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-12 text-right text-[12px] font-semibold tabular-nums text-[#111827]">
                          {m.cobertas}/{m.total}
                        </span>
                      </div>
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
                            {FREQUENCIA[l.nivel].frequencia}
                          </td>
                          <td className="px-3 py-2 text-center text-[12px] tabular-nums text-[#374151]">
                            {vezes > 0 ? `${vezes}× no período` : '—'}
                          </td>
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
          </tbody>
        </table>
      </div>
    </div>
  )
}
