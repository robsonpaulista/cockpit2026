'use client'

import { useEffect, useMemo, useState } from 'react'
import { RotateCcw, Save } from 'lucide-react'
import {
  TseCarregando,
  TseErro,
  TsePage,
  TseTabs,
} from '@/components/tse/tse-ui'
import { AgendaGabineteCalendario } from '@/components/agenda-gabinete/agenda-gabinete-calendario'
import { AgendaGabineteCobertura } from '@/components/agenda-gabinete/agenda-gabinete-cobertura'
import { AgendaGabineteLiderancas } from '@/components/agenda-gabinete/agenda-gabinete-liderancas'
import '@/app/resultado-resumo-exec.css'
import {
  PERIODO_FREQUENCIA_META,
  REGRAS_FREQUENCIA_PADRAO,
  STORAGE_REGRAS_FREQUENCIA,
  normalizarRegrasFrequencia,
  resolverFrequencias,
  type LiderancaGabinete,
  type NivelGabinete,
  type PeriodoFrequenciaGabinete,
  type RegrasFrequenciaGabinete,
} from '@/lib/agenda-gabinete'

type AbaGabinete = 'calendario' | 'liderancas' | 'cobertura' | 'regras'

function formatarNumero(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function BadgeNivel({ nivel, titulo }: { nivel: NivelGabinete; titulo: string }) {
  const estilo: Record<NivelGabinete, string> = {
    A: 'bg-[#FFF8D6] text-[#7A5C00] ring-[#D9A502]/40',
    B: 'bg-[#EEF4E5] text-[#354B1A] ring-[#4F6D28]/30',
    C: 'bg-[#F5F6F8] text-[#4B5563] ring-[#E5E7EB]',
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${estilo[nivel]}`}
    >
      {nivel} · {titulo}
    </span>
  )
}

function lerRegrasSalvas(): RegrasFrequenciaGabinete {
  if (typeof window === 'undefined') return structuredClone(REGRAS_FREQUENCIA_PADRAO)
  try {
    const raw = window.localStorage.getItem(STORAGE_REGRAS_FREQUENCIA)
    if (!raw) return structuredClone(REGRAS_FREQUENCIA_PADRAO)
    return normalizarRegrasFrequencia(JSON.parse(raw) as unknown)
  } catch {
    return structuredClone(REGRAS_FREQUENCIA_PADRAO)
  }
}

const PERIODOS = Object.keys(PERIODO_FREQUENCIA_META) as PeriodoFrequenciaGabinete[]
const MINUTOS_OPCOES = [15, 20, 25, 30, 40, 45, 60] as const
const NIVEIS: NivelGabinete[] = ['A', 'B', 'C']
const MOTIVO_NIVEL: Record<NivelGabinete, string> = {
  A: 'Deputado estadual, prefeito, ou formador com 2.000+ votos.',
  B: 'Vice-prefeito, em diálogo, ou cidade com 300+ votos.',
  C: 'Demais vereadores, ex-prefeitos e lideranças.',
}

export function AgendaGabinetePanel() {
  const [liderancas, setLiderancas] = useState<LiderancaGabinete[]>([])
  const [salvandoNivel, setSalvandoNivel] = useState<boolean>(false)
  const [erroNivel, setErroNivel] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState<AbaGabinete>('calendario')

  const [regrasSalvas, setRegrasSalvas] = useState<RegrasFrequenciaGabinete>(() =>
    structuredClone(REGRAS_FREQUENCIA_PADRAO),
  )
  const [rascunhoRegras, setRascunhoRegras] = useState<RegrasFrequenciaGabinete>(() =>
    structuredClone(REGRAS_FREQUENCIA_PADRAO),
  )
  const [regrasProntas, setRegrasProntas] = useState<boolean>(false)
  const [salvandoRegras, setSalvandoRegras] = useState<boolean>(false)
  const [msgRegras, setMsgRegras] = useState<string | null>(null)
  const [msgRegrasErro, setMsgRegrasErro] = useState<boolean>(false)

  useEffect(() => {
    const carregadas = lerRegrasSalvas()
    setRegrasSalvas(carregadas)
    setRascunhoRegras(structuredClone(carregadas))
    setRegrasProntas(true)
  }, [])

  const frequenciasAtivas = useMemo(() => resolverFrequencias(regrasSalvas), [regrasSalvas])
  const frequenciasRascunho = useMemo(() => resolverFrequencias(rascunhoRegras), [rascunhoRegras])
  const regrasAlteradas = useMemo(
    () => JSON.stringify(rascunhoRegras) !== JSON.stringify(regrasSalvas),
    [rascunhoRegras, regrasSalvas],
  )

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

  const atualizarRascunho = (
    nivel: NivelGabinete,
    patch: Partial<Pick<RegrasFrequenciaGabinete[NivelGabinete], 'periodo' | 'minutos'>>,
  ) => {
    setMsgRegras(null)
    setMsgRegrasErro(false)
    setRascunhoRegras((prev) => ({
      ...prev,
      [nivel]: { ...prev[nivel], ...patch },
    }))
  }

  const salvarRegras = () => {
    setSalvandoRegras(true)
    setMsgRegras(null)
    setMsgRegrasErro(false)
    try {
      const normalizadas = normalizarRegrasFrequencia(rascunhoRegras)
      window.localStorage.setItem(STORAGE_REGRAS_FREQUENCIA, JSON.stringify(normalizadas))
      setRegrasSalvas(normalizadas)
      setRascunhoRegras(structuredClone(normalizadas))
      setMsgRegras('Regras salvas. Agenda e indicadores recalculados.')
    } catch {
      setMsgRegrasErro(true)
      setMsgRegras('Não foi possível salvar as regras neste navegador.')
    } finally {
      setSalvandoRegras(false)
    }
  }

  const restaurarPadrao = () => {
    setMsgRegras(null)
    setMsgRegrasErro(false)
    setRascunhoRegras(structuredClone(REGRAS_FREQUENCIA_PADRAO))
  }

  return (
    <TsePage>
      <div data-tse-escopo="" data-resumo-exec="" className="mb-4">
        <section className="rx-banner" aria-label="Agenda de Gabinete">
          <div className="rx-banner__bg" aria-hidden />
          <div className="rx-banner__geo" aria-hidden>
            <div className="rx-banner__geo-a" />
            <div className="rx-banner__geo-b" />
          </div>
          <div className="rx-banner__inner rx-banner__inner--guia">
            <div className="min-w-0 shrink-0">
              <p className="rx-banner__context">Planejamento operacional</p>
              <h2 className="rx-banner__title">Agenda de Gabinete</h2>
            </div>
            <span className="rx-banner__rule" aria-hidden />
            <p className="rx-banner__desc hidden sm:block">
              Organização e acompanhamento dos atendimentos às lideranças, com geração automática da
              agenda.
            </p>
          </div>
        </section>
      </div>

      {loading || !regrasProntas ? (
        <TseCarregando texto="Carregando lideranças…" />
      ) : erro ? (
        <TseErro>{erro}</TseErro>
      ) : (
        <div className="space-y-4">
          <div data-tse-escopo="">
            <TseTabs
              className="resumo-exec-tabs"
              ativa={aba}
              onChange={(v) => setAba(v as AbaGabinete)}
              abas={[
                { id: 'calendario', label: 'Calendário' },
                { id: 'liderancas', label: `Lideranças (${formatarNumero(liderancas.length)})` },
                { id: 'cobertura', label: 'Cobertura' },
                { id: 'regras', label: 'Regras' },
              ]}
            />
          </div>

          {aba === 'calendario' ? (
            <AgendaGabineteCalendario liderancas={liderancas} regras={regrasSalvas} />
          ) : null}
          {aba === 'cobertura' ? (
            <AgendaGabineteCobertura liderancas={liderancas} regras={regrasSalvas} />
          ) : null}

          {aba === 'liderancas' ? (
            <AgendaGabineteLiderancas
              liderancas={liderancas}
              regras={regrasSalvas}
              salvandoNivel={salvandoNivel}
              erroNivel={erroNivel}
              onGravarNiveis={gravarNiveis}
            />
          ) : null}

          {aba === 'regras' ? (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[13.5px] font-bold text-[#022B3A]">Níveis e frequência</h2>
                    <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
                      Altere período e duração; ao salvar, a agenda e os indicadores são
                      recalculados.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={restaurarPadrao}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E5DF] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#4B5563] hover:bg-[#F5F6F8]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Padrão
                    </button>
                    <button
                      type="button"
                      disabled={!regrasAlteradas || salvandoRegras}
                      onClick={salvarRegras}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#005B8F] px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#004A75] disabled:opacity-40"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Salvar regras
                    </button>
                  </div>
                </div>

                {msgRegras ? (
                  <p
                    className={
                      msgRegrasErro
                        ? 'mt-3 rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]'
                        : 'mt-3 rounded-md border border-[#D1E7DD] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]'
                    }
                  >
                    {msgRegras}
                  </p>
                ) : null}

                <ul className="mt-4 space-y-3">
                  {NIVEIS.map((nivel) => (
                    <li
                      key={nivel}
                      className="rounded-lg border border-[#F0F0EC] bg-[#FAFAF8] px-3 py-2.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <BadgeNivel nivel={nivel} titulo={rascunhoRegras[nivel].titulo} />
                        <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#6B7280]">
                          Período
                          <select
                            value={rascunhoRegras[nivel].periodo}
                            onChange={(e) =>
                              atualizarRascunho(nivel, {
                                periodo: e.target.value as PeriodoFrequenciaGabinete,
                              })
                            }
                            className="h-8 rounded-md border border-[#E5E5DF] bg-white px-2 text-[12.5px] font-semibold text-[#111827] outline-none"
                          >
                            {PERIODOS.map((periodo) => (
                              <option key={periodo} value={periodo}>
                                {PERIODO_FREQUENCIA_META[periodo].label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#6B7280]">
                          Duração
                          <select
                            value={rascunhoRegras[nivel].minutos}
                            onChange={(e) =>
                              atualizarRascunho(nivel, { minutos: Number(e.target.value) })
                            }
                            className="h-8 rounded-md border border-[#E5E5DF] bg-white px-2 text-[12.5px] font-semibold text-[#111827] outline-none"
                          >
                            {MINUTOS_OPCOES.map((min) => (
                              <option key={min} value={min}>
                                {min} min
                              </option>
                            ))}
                          </select>
                        </label>
                        <span className="text-[11.5px] text-[#6B7280]">
                          intervalo {frequenciasRascunho[nivel].intervaloDias} dias
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11.5px] text-[#6B7280]">{MOTIVO_NIVEL[nivel]}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-4">
                <h2 className="text-[13.5px] font-bold text-[#022B3A]">Rodízio e pesos</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-4 text-[12.5px] text-[#374151]">
                  <li>
                    Quinta e sexta de manhã: metade cargos altos (Dep. Estadual / Prefeito A), metade
                    demais lideranças.
                  </li>
                  <li>
                    Tardes regionais: até metade cargos altos da região; o restante são formadores, B
                    e C.
                  </li>
                  <li>
                    Fila de prioridade: quem está há mais tempo sem visita, na proporção do intervalo
                    do nível (A {frequenciasAtivas.A.intervaloDias} dias, B{' '}
                    {frequenciasAtivas.B.intervaloDias}, C {frequenciasAtivas.C.intervaloDias}).
                  </li>
                  <li>
                    Pesos no desempate: <strong>tamanho da cidade</strong> ›{' '}
                    <strong>votos entregues</strong> › cargo (Dep. Estadual › Prefeito › Vereador ›
                    Liderança).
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
