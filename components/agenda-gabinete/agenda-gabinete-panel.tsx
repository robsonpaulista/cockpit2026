'use client'

import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import {
  TseBusca,
  TseCarregando,
  TseErro,
  TseFilterBar,
  TsePage,
  TsePillSelect,
  TseTabs,
  tseTabela,
} from '@/components/tse/tse-ui'
import { AgendaGabineteCalendario } from '@/components/agenda-gabinete/agenda-gabinete-calendario'
import { AgendaGabineteCobertura } from '@/components/agenda-gabinete/agenda-gabinete-cobertura'
import {
  CAPACIDADE_MENSAL_HORAS,
  FREQUENCIA,
  contarPorNivel,
  demandaMensalHoras,
  type LiderancaGabinete,
  type NivelGabinete,
} from '@/lib/agenda-gabinete'

type AbaGabinete = 'calendario' | 'liderancas' | 'cobertura' | 'regras'

const ORDEM_NIVEL: Record<NivelGabinete, number> = { A: 0, B: 1, C: 2 }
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

function formatarNumero(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function formatarHoras(h: number): string {
  return `${h.toFixed(1).replace('.', ',')} h`
}

function BadgeNivel({ nivel }: { nivel: NivelGabinete }) {
  const estilo: Record<NivelGabinete, string> = {
    A: 'bg-[#FFF8D6] text-[#7A5C00] ring-[#D9A502]/40',
    B: 'bg-[#EEF4E5] text-[#354B1A] ring-[#4F6D28]/30',
    C: 'bg-[#F5F6F8] text-[#4B5563] ring-[#E5E7EB]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1',
        estilo[nivel],
      )}
    >
      {nivel} · {FREQUENCIA[nivel].titulo}
    </span>
  )
}

export function AgendaGabinetePanel() {
  const [liderancas, setLiderancas] = useState<LiderancaGabinete[]>([])
  const [salvandoNivel, setSalvandoNivel] = useState<boolean>(false)
  const [erroNivel, setErroNivel] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [erro, setErro] = useState<string | null>(null)

  const [aba, setAba] = useState<AbaGabinete>('calendario')
  const [filtroNivel, setFiltroNivel] = useState<'todos' | NivelGabinete>('todos')
  const [busca, setBusca] = useState<string>('')
  const [ordemCongelada, setOrdemCongelada] = useState<number[]>([])
  const [precisaReordenar, setPrecisaReordenar] = useState<boolean>(false)

  const recarregarLiderancas = async (): Promise<void> => {
    const res = await fetch('/api/agenda-gabinete', { cache: 'no-store' })
    const json = (await res.json()) as { liderancas?: LiderancaGabinete[]; error?: string }
    if (!res.ok || json.error) throw new Error(json.error ?? `Falha ao carregar (${res.status})`)
    setLiderancas(json.liderancas ?? [])
  }

  useEffect(() => {
    let ativo = true
    async function carregar() {
      setLoading(true)
      setErro(null)
      try {
        const res = await fetch('/api/agenda-gabinete', { cache: 'no-store' })
        const json = (await res.json()) as { liderancas?: LiderancaGabinete[]; error?: string }
        if (!res.ok || json.error) throw new Error(json.error ?? `Falha ao carregar (${res.status})`)
        if (ativo) setLiderancas(json.liderancas ?? [])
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

  /** Grava no banco os níveis informados (`null` volta ao automático) e atualiza a tela. */
  const gravarNiveis = async (
    updates: Array<{ id: number; nivel: NivelGabinete | null }>,
  ): Promise<boolean> => {
    setSalvandoNivel(true)
    setErroNivel(null)
    try {
      const res = await fetch('/api/agenda-gabinete/nivel', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      })
      const json = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? `Falha ao salvar (${res.status})`)

      await recarregarLiderancas()
      return true
    } catch (e) {
      setErroNivel(e instanceof Error ? e.message : 'Erro ao salvar nível')
      return false
    } finally {
      setSalvandoNivel(false)
    }
  }

  const alterarNivel = (id: number, novoNivel: NivelGabinete) => {
    // Congela a ordem atual da tabela antes de mudar o nível para a linha não saltar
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
    void gravarNiveis([{ id, nivel: padrao === novoNivel ? null : novoNivel }])
  }

  const reordenarTabela = () => {
    setOrdemCongelada([])
    setPrecisaReordenar(false)
  }

  const restaurarNiveis = async () => {
    const ajustados = liderancas.filter((l) => l.nivelAjustado)
    if (ajustados.length === 0) return
    const ok = await gravarNiveis(ajustados.map((l) => ({ id: l.id, nivel: null })))
    if (ok) {
      setOrdemCongelada([])
      setPrecisaReordenar(false)
    }
  }

  const qtdAjustados = liderancas.filter((l) => l.nivelAjustado).length

  const contagem = useMemo(() => contarPorNivel(liderancas), [liderancas])
  const demanda = useMemo(() => demandaMensalHoras(liderancas), [liderancas])
  const ocupacaoPct = Math.round((demanda / CAPACIDADE_MENSAL_HORAS) * 100)

  const tabela = useMemo<LiderancaGabinete[]>(() => {
    const q = busca.trim().toLowerCase()
    const filtradas = liderancas.filter((l) => {
      // Se a ordem está congelada, mantém linhas recém-alteradas visíveis mesmo se um filtro de nível estiver ativo
      if (filtroNivel !== 'todos' && l.nivel !== filtroNivel && !precisaReordenar) return false
      if (!q) return true
      return `${l.nome} ${l.municipio} ${l.territorio}`.toLowerCase().includes(q)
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
  }, [liderancas, filtroNivel, busca, ordemCongelada, precisaReordenar])

  return (
    <TsePage>
      <div className="mb-4">
        <h1 className="text-[20px] font-bold tracking-tight text-[#022B3A]">Agenda de Gabinete</h1>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">
          Fila de prioridade por região, com base na votação de Jadyel em 2026
        </p>
      </div>

      {loading ? (
        <TseCarregando texto="Carregando lideranças…" />
      ) : erro ? (
        <TseErro>{erro}</TseErro>
      ) : (
        <div className="space-y-4">
          <TseTabs
            ativa={aba}
            onChange={(v) => setAba(v as AbaGabinete)}
            abas={[
              { id: 'calendario', label: 'Calendário' },
              { id: 'liderancas', label: `Lideranças (${formatarNumero(liderancas.length)})` },
              { id: 'cobertura', label: 'Cobertura' },
              { id: 'regras', label: 'Regras' },
            ]}
          />

          {aba === 'calendario' ? <AgendaGabineteCalendario liderancas={liderancas} /> : null}
          {aba === 'cobertura' ? <AgendaGabineteCobertura liderancas={liderancas} /> : null}

          {aba === 'liderancas' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] text-[#4B5563]">
                  A <strong className="text-[#111827]">{formatarNumero(contagem.A)}</strong> · B{' '}
                  <strong className="text-[#111827]">{formatarNumero(contagem.B)}</strong> · C{' '}
                  <strong className="text-[#111827]">{formatarNumero(contagem.C)}</strong> · demanda{' '}
                  <strong className="text-[#111827]">{formatarHoras(demanda)}/mês</strong> para{' '}
                  {CAPACIDADE_MENSAL_HORAS} h de capacidade (
                  <span className={cn('font-semibold', ocupacaoPct > 100 ? 'text-[#B45309]' : 'text-[var(--tse-green)]')}>
                    {ocupacaoPct}%
                  </span>
                  )
                </p>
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
                <TseBusca value={busca} onChange={setBusca} placeholder="Buscar nome, cidade ou região" />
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
                    {tabela.map((l) => (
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
                          <SeletorNivel
                            nivel={l.nivel}
                            onChange={(novo) => alterarNivel(l.id, novo)}
                          />
                          <p className="mt-1 text-[11px] text-[#6B7280]">{l.motivoNivel}</p>
                        </td>
                        <td className={cn(tseTabela.td, 'text-[12px] text-[#374151]')}>
                          {FREQUENCIA[l.nivel].frequencia} · {FREQUENCIA[l.nivel].minutos} min
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {aba === 'regras' ? (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-4">
                <h2 className="text-[13.5px] font-bold text-[#022B3A]">Níveis e frequência</h2>
                <ul className="mt-3 space-y-2.5 text-[12.5px] text-[#374151]">
                  <li>
                    <BadgeNivel nivel="A" /> <span className="ml-1">{FREQUENCIA.A.frequencia}, {FREQUENCIA.A.minutos} min.</span>
                    <p className="mt-1 text-[11.5px] text-[#6B7280]">
                      Deputado estadual, prefeito, ou formador com 2.000+ votos.
                    </p>
                  </li>
                  <li>
                    <BadgeNivel nivel="B" /> <span className="ml-1">{FREQUENCIA.B.frequencia}, {FREQUENCIA.B.minutos} min.</span>
                    <p className="mt-1 text-[11.5px] text-[#6B7280]">Vice-prefeito, em diálogo, ou cidade com 300+ votos.</p>
                  </li>
                  <li>
                    <BadgeNivel nivel="C" /> <span className="ml-1">{FREQUENCIA.C.frequencia}, {FREQUENCIA.C.minutos} min.</span>
                    <p className="mt-1 text-[11.5px] text-[#6B7280]">Demais vereadores, ex-prefeitos e lideranças.</p>
                  </li>
                </ul>
              </section>

              <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-4">
                <h2 className="text-[13.5px] font-bold text-[#022B3A]">Rodízio e pesos</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[12.5px] text-[#374151]">
                  <li>Quinta e sexta de manhã: metade cargos altos (Dep. Estadual / Prefeito A), metade demais lideranças.</li>
                  <li>Tardes regionais: até metade cargos altos da região; o restante são formadores, B e C.</li>
                  <li>Fila de prioridade: quem está há mais tempo sem visita, na proporção do intervalo do nível (A 14 dias, B 30, C 90).</li>
                  <li>
                    Pesos no desempate: <strong>tamanho da cidade</strong> › <strong>votos entregues</strong> › cargo
                    (Dep. Estadual › Prefeito › Vereador › Liderança).
                  </li>
                  <li>Município ainda sem nenhuma agenda sobe um degrau entre empatados.</li>
                  <li>Uma liderança não se repete em menos de 7 dias.</li>
                  <li>Segunda 16h–18h fica reservada para encaixes e urgências.</li>
                </ul>
              </section>
            </div>
          ) : null}
        </div>
      )}
    </TsePage>
  )
}
