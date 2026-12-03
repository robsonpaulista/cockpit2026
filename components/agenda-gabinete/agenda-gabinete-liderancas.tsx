'use client'

import { useEffect, useMemo, useState, type ComponentType, type SVGProps } from 'react'
import { Clock, Layers, Target, UsersRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  TseBusca,
  TseFilterBar,
  TsePillSelect,
  tseLinkAcaoClass,
  tseTabela,
} from '@/components/tse/tse-ui'
import {
  CAPACIDADE_MENSAL_HORAS,
  REGRAS_FREQUENCIA_PADRAO,
  contarPorNivel,
  demandaMensalHoras,
  resolverFrequencias,
  type LiderancaGabinete,
  type NivelGabinete,
  type RegrasFrequenciaGabinete,
} from '@/lib/agenda-gabinete'

type IconeLucide = ComponentType<SVGProps<SVGSVGElement>>

const ORDEM_NIVEL: Record<NivelGabinete, number> = { A: 0, B: 1, C: 2 }
const COR_NIVEL: Record<NivelGabinete, string> = {
  A: '#EBB402',
  B: '#4F6D28',
  C: '#3B82F6',
}
const PAGE_SIZE = 10

function formatarNumero(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function formatarHoras(h: number): string {
  return `${h.toFixed(1).replace('.', ',')} h`
}

function SeletorNivel({
  nivel,
  onChange,
}: {
  nivel: NivelGabinete
  onChange: (n: NivelGabinete) => void
}) {
  const opcoes: NivelGabinete[] = ['A', 'B', 'C']
  const ativoStyle: Record<NivelGabinete, string> = {
    A: 'bg-[#FFF8D6] text-[#7A5C00] ring-1 ring-[#D9A502]/50',
    B: 'bg-[#EEF4E5] text-[#354B1A] ring-1 ring-[#4F6D28]/40',
    C: 'bg-[#E5E7EB] text-[#1F2937] ring-1 ring-[#D1D5DB]',
  }
  return (
    <div className="inline-flex items-center gap-0.5 rounded-md border border-[#E5E5DF] bg-[#F7F7F4] p-0.5">
      {opcoes.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className={cn(
            'h-6 w-7 rounded text-[11.5px] font-bold transition-colors',
            nivel === n ? ativoStyle[n] : 'text-[#6B7280] hover:text-[#111827]',
          )}
        >
          {n}
        </button>
      ))}
    </div>
  )
}

export function AgendaGabineteLiderancas({
  liderancas,
  regras = REGRAS_FREQUENCIA_PADRAO,
  salvandoNivel,
  erroNivel,
  onGravarNiveis,
}: {
  liderancas: LiderancaGabinete[]
  regras?: RegrasFrequenciaGabinete
  salvandoNivel: boolean
  erroNivel: string | null
  onGravarNiveis: (updates: Array<{ id: number; nivel: NivelGabinete | null }>) => Promise<boolean>
}) {
  const frequencias = useMemo(() => resolverFrequencias(regras), [regras])
  const [filtroNivel, setFiltroNivel] = useState<'todos' | NivelGabinete>('todos')
  const [filtroCargo, setFiltroCargo] = useState<string>('')
  const [filtroRegiao, setFiltroRegiao] = useState<string>('')
  const [busca, setBusca] = useState<string>('')
  const [pagina, setPagina] = useState<number>(1)
  const [ordemCongelada, setOrdemCongelada] = useState<number[]>([])
  const [precisaReordenar, setPrecisaReordenar] = useState<boolean>(false)

  const contagem = useMemo(() => contarPorNivel(liderancas), [liderancas])
  const demanda = useMemo(() => demandaMensalHoras(liderancas, regras), [liderancas, regras])
  const coberturaDemandaPct =
    demanda > 0 ? Math.round((CAPACIDADE_MENSAL_HORAS / demanda) * 1000) / 10 : 100
  const total = liderancas.length
  const pctNivel = (n: NivelGabinete) => (total > 0 ? (contagem[n] / total) * 100 : 0)

  const cargos = useMemo(() => {
    const set = new Set<string>()
    for (const l of liderancas) set.add(l.papel)
    return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [liderancas])

  const regioes = useMemo(() => {
    const set = new Set<string>()
    for (const l of liderancas) set.add(l.territorio)
    return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [liderancas])

  const qtdAjustados = liderancas.filter((l) => l.nivelAjustado).length

  const alterarNivel = (id: number, novoNivel: NivelGabinete) => {
    if (ordemCongelada.length === 0) {
      const ordenados = [...liderancas].sort(
        (a, b) =>
          ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel] ||
          b.eleitorado - a.eleitorado ||
          b.votosJadyel2026 - a.votosJadyel2026,
      )
      setOrdemCongelada(ordenados.map((item) => item.id))
    }
    setPrecisaReordenar(true)
    const padrao = liderancas.find((l) => l.id === id)?.nivelPadrao
    void onGravarNiveis([{ id, nivel: padrao === novoNivel ? null : novoNivel }])
  }

  const reordenarTabela = () => {
    setOrdemCongelada([])
    setPrecisaReordenar(false)
  }

  const restaurarNiveis = async () => {
    const ajustados = liderancas.filter((l) => l.nivelAjustado)
    if (ajustados.length === 0) return
    const ok = await onGravarNiveis(ajustados.map((l) => ({ id: l.id, nivel: null })))
    if (ok) {
      setOrdemCongelada([])
      setPrecisaReordenar(false)
    }
  }

  const tabela = useMemo<LiderancaGabinete[]>(() => {
    const q = busca.trim().toLowerCase()
    const filtradas = liderancas.filter((l) => {
      if (filtroNivel !== 'todos' && l.nivel !== filtroNivel && !precisaReordenar) return false
      if (filtroCargo && l.papel !== filtroCargo) return false
      if (filtroRegiao && l.territorio !== filtroRegiao) return false
      if (!q) return true
      return `${l.nome} ${l.municipio} ${l.territorio} ${l.papel}`.toLowerCase().includes(q)
    })

    if (ordemCongelada.length > 0) {
      const pos = new Map<number, number>()
      ordemCongelada.forEach((id, idx) => pos.set(id, idx))
      return [...filtradas].sort(
        (a, b) => (pos.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (pos.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      )
    }

    return filtradas.sort(
      (a, b) =>
        ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel] ||
        b.eleitorado - a.eleitorado ||
        b.votosJadyel2026 - a.votosJadyel2026,
    )
  }, [liderancas, filtroNivel, filtroCargo, filtroRegiao, busca, ordemCongelada, precisaReordenar])

  useEffect(() => {
    setPagina(1)
  }, [filtroNivel, filtroCargo, filtroRegiao, busca])

  const totalPaginas = Math.max(1, Math.ceil(tabela.length / PAGE_SIZE))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const inicio = (paginaAtual - 1) * PAGE_SIZE
  const paginaItens = tabela.slice(inicio, inicio + PAGE_SIZE)
  const fimExibido = Math.min(inicio + PAGE_SIZE, tabela.length)

  const kpis: {
    label: string
    valor: string
    Icone: IconeLucide
    alerta?: boolean
  }[] = [
    { label: 'Lideranças na base', valor: formatarNumero(total), Icone: UsersRound },
    { label: 'Demanda mensal', valor: formatarHoras(demanda), Icone: Layers },
    { label: 'Capacidade mensal', valor: `${CAPACIDADE_MENSAL_HORAS} h`, Icone: Clock },
    {
      label: 'Demanda coberta em 1 mês',
      valor: `${coberturaDemandaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
      Icone: Target,
      alerta: coberturaDemandaPct < 100,
    },
  ]

  const niveisBarra: Array<{ nivel: NivelGabinete; titulo: string }> = [
    { nivel: 'A', titulo: 'Núcleo' },
    { nivel: 'B', titulo: 'Atenção' },
    { nivel: 'C', titulo: 'Base' },
  ]

  const paginasVisiveis = useMemo(() => {
    if (totalPaginas <= 7) return Array.from({ length: totalPaginas }, (_, i) => i + 1)
    const set = new Set<number>([1, totalPaginas, paginaAtual])
    for (let d = 1; d <= 2; d++) {
      if (paginaAtual - d > 1) set.add(paginaAtual - d)
      if (paginaAtual + d < totalPaginas) set.add(paginaAtual + d)
    }
    return [...set].sort((a, b) => a - b)
  }, [totalPaginas, paginaAtual])

  return (
    <div className="space-y-4">
      <section
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
        aria-label="Indicadores das lideranças"
      >
        {kpis.map(({ label, valor, Icone, alerta }) => (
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

      <section className="rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-3.5 shadow-[0_2px_6px_rgba(16,24,40,0.025)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-bold text-[#022B3A]">Distribuição por nível</h3>
          <p className="text-[12px] text-[#6B7280]">{formatarNumero(total)} lideranças</p>
        </div>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-[#EBEDF0]">
          {niveisBarra.map(({ nivel }) => {
            const pct = pctNivel(nivel)
            if (pct <= 0) return null
            return (
              <div
                key={nivel}
                className="h-full"
                style={{ width: `${pct}%`, backgroundColor: COR_NIVEL[nivel] }}
                title={`${nivel}: ${formatarNumero(contagem[nivel])}`}
              />
            )
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-[#374151]">
          {niveisBarra.map(({ nivel, titulo }) => (
            <button
              key={nivel}
              type="button"
              onClick={() => setFiltroNivel((atual) => (atual === nivel ? 'todos' : nivel))}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors',
                filtroNivel === nivel ? 'bg-[#F5F6F8] font-semibold' : 'hover:bg-[#F7F8FA]',
              )}
            >
              <span
                className="h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: COR_NIVEL[nivel] }}
                aria-hidden
              />
              <span>
                {nivel} · {titulo}
              </span>
              <strong className="tabular-nums">{formatarNumero(contagem[nivel])}</strong>
              <span className="text-[#6B7280]">
                ({pctNivel(nivel).toFixed(1).replace('.', ',')}%)
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {precisaReordenar ? (
            <button
              type="button"
              onClick={reordenarTabela}
              className="rounded-md bg-[#005B8F] px-2.5 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#004A75]"
            >
              Reordenar tabela
            </button>
          ) : null}
          {qtdAjustados > 0 ? (
            <button
              type="button"
              onClick={() => void restaurarNiveis()}
              disabled={salvandoNivel}
              className="rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4B5563] transition-colors hover:bg-[#F5F6F8] hover:text-[#111827] disabled:opacity-50"
            >
              Restaurar padrão ({qtdAjustados})
            </button>
          ) : null}
          {salvandoNivel ? <span className="text-[11.5px] text-[#6B7280]">Salvando…</span> : null}
        </div>
      </div>

      {erroNivel ? (
        <p className="rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">
          {erroNivel}
        </p>
      ) : null}

      <TseFilterBar>
        <TsePillSelect
          rotulo="Nível"
          value={filtroNivel}
          onChange={(e) => setFiltroNivel(e.target.value as 'todos' | NivelGabinete)}
        >
          <option value="todos">Todos</option>
          <option value="A">A · Núcleo</option>
          <option value="B">B · Atenção</option>
          <option value="C">C · Base</option>
        </TsePillSelect>
        <TsePillSelect
          rotulo="Cargo"
          value={filtroCargo}
          onChange={(e) => setFiltroCargo(e.target.value)}
          selectClassName="max-w-[160px] truncate"
        >
          <option value="">Todos</option>
          {cargos.map((cargo) => (
            <option key={cargo} value={cargo}>
              {cargo}
            </option>
          ))}
        </TsePillSelect>
        <TsePillSelect
          rotulo="Região"
          value={filtroRegiao}
          onChange={(e) => setFiltroRegiao(e.target.value)}
          selectClassName="max-w-[180px] truncate"
        >
          <option value="">Todas</option>
          {regioes.map((regiao) => (
            <option key={regiao} value={regiao}>
              {regiao}
            </option>
          ))}
        </TsePillSelect>
        <TseBusca value={busca} onChange={setBusca} placeholder="Buscar nome, cidade ou região" />
        {filtroNivel !== 'todos' || filtroCargo || filtroRegiao || busca ? (
          <button
            type="button"
            onClick={() => {
              setFiltroNivel('todos')
              setFiltroCargo('')
              setFiltroRegiao('')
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
              <th className={tseTabela.th}>Liderança</th>
              <th className={tseTabela.th}>Município · Região</th>
              <th className={cn(tseTabela.th, 'text-right')}>Votos Jadyel 2026</th>
              <th className={cn(tseTabela.th, 'text-right')}>% válidos</th>
              <th className={tseTabela.th}>Nível</th>
              <th className={tseTabela.th}>Frequência</th>
            </tr>
          </thead>
          <tbody>
            {paginaItens.map((l) => (
              <tr key={l.id} className="border-t border-[#F2F2EE] hover:bg-[#FAFAF7]">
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
                <td className={cn(tseTabela.td, 'text-right tabular-nums font-semibold text-[#111827]')}>
                  {l.votosJadyel2026 > 0 ? formatarNumero(l.votosJadyel2026) : '—'}
                </td>
                <td className={cn(tseTabela.td, 'text-right tabular-nums text-[#374151]')}>
                  {l.pctProporcional > 0 ? `${l.pctProporcional.toFixed(1).replace('.', ',')}%` : '—'}
                </td>
                <td className={tseTabela.td}>
                  <SeletorNivel nivel={l.nivel} onChange={(novo) => alterarNivel(l.id, novo)} />
                  <p className="mt-1 text-[11px] text-[#6B7280]">{l.motivoNivel}</p>
                </td>
                <td className={cn(tseTabela.td, 'text-[12px] text-[#374151]')}>
                  {frequencias[l.nivel].frequencia} · {frequencias[l.nivel].minutos} min
                </td>
              </tr>
            ))}
            {paginaItens.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-[13px] text-[#6B7280]">
                  Nenhuma liderança com os filtros aplicados.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {tabela.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#6B7280]">
          <p>
            Exibindo{' '}
            <strong className="text-[#111827]">
              {inicio + 1}–{fimExibido}
            </strong>{' '}
            de <strong className="text-[#111827]">{formatarNumero(tabela.length)}</strong> lideranças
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
