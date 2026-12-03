'use client'

import { useEffect, useState } from 'react'
import { Copy, PenSquare, Plus, RefreshCw, Trash2, Vote, X } from 'lucide-react'
import type { Cenario, CenarioCompleto, PartidoCenario } from '@/lib/chapasService'
import * as chapasService from '@/lib/chapasService'
import { tseBotaoAmareloClass, tseBotaoCinzaClass, tseBotaoIconeClass, tseCampoClass } from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'

interface CenariosService {
  listarCenarios: () => Promise<Cenario[]>
  carregarCenario: (cenarioId: string) => Promise<CenarioCompleto | null>
  criarNovoCenario: (nome: string, descricao: string, cenarioOrigemId: string) => Promise<string>
  excluirCenario: (cenarioId: string) => Promise<void>
  ativarCenario: (cenarioId: string, ativo: boolean) => Promise<void>
  renomearCenario?: (cenarioId: string, nome: string) => Promise<void>
}

type Props = {
  escopoLabel: string
  service?: CenariosService
  cenariosIniciais?: Cenario[]
  cenarioAtivoId?: string
  carregandoExterno?: boolean
  onCenarioChange: (cenario: CenarioCompleto) => void
  onCenarioDeleted?: () => void
  onCenarioClick?: (cenarioId: string) => void
  onListaAlterada?: (cenarios: Cenario[]) => void
}

/**
 * Barra única de cenários (mockup Chapas): seletor + duplicar/renomear/excluir + Novo.
 */
export function ChapasCenariosBarra({
  escopoLabel,
  service = chapasService,
  cenariosIniciais,
  cenarioAtivoId,
  carregandoExterno = false,
  onCenarioChange,
  onCenarioDeleted,
  onCenarioClick,
  onListaAlterada,
}: Props) {
  const [cenarios, setCenarios] = useState<Cenario[]>(cenariosIniciais || [])
  const [ativoId, setAtivoId] = useState(cenarioAtivoId || '')
  const [loading, setLoading] = useState(false)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [novo, setNovo] = useState({ nome: '', descricao: '', origem: '' })
  const [inicializado, setInicializado] = useState(false)

  const selecionado = cenarios.find((c) => c.id === ativoId) ?? cenarios.find((c) => c.ativo) ?? null

  useEffect(() => {
    if (cenariosIniciais && cenariosIniciais.length > 0 && !inicializado) {
      setCenarios(cenariosIniciais)
      const ativo = cenariosIniciais.find((c) => c.ativo)
      setAtivoId(cenarioAtivoId || ativo?.id || '')
      setInicializado(true)
      return
    }
    if (!cenariosIniciais && !carregandoExterno && !inicializado) {
      setInicializado(true)
      void refreshLista()
    }
  }, [cenariosIniciais, cenarioAtivoId, inicializado, carregandoExterno])

  useEffect(() => {
    if (cenariosIniciais) setCenarios(cenariosIniciais)
  }, [cenariosIniciais])

  useEffect(() => {
    if (cenarioAtivoId) setAtivoId(cenarioAtivoId)
  }, [cenarioAtivoId])

  async function refreshLista() {
    const lista = await service.listarCenarios()
    setCenarios(lista)
    onListaAlterada?.(lista)
    const ativo = lista.find((c) => c.ativo)
    if (ativo && !lista.some((c) => c.id === ativoId)) setAtivoId(ativo.id)
    return lista
  }

  async function handleSelect(cenarioId: string) {
    if (!cenarioId || cenarioId === ativoId) return
    setAtivoId(cenarioId)
    setLoading(true)
    try {
      const cenario = cenarios.find((c) => c.id === cenarioId)
      if (cenario && !cenario.ativo) {
        await service.ativarCenario(cenarioId, true)
        const completo = await service.carregarCenario(cenarioId)
        if (completo) onCenarioChange(completo)
        await refreshLista()
      } else if (onCenarioClick) {
        onCenarioClick(cenarioId)
      } else {
        const completo = await service.carregarCenario(cenarioId)
        if (completo) onCenarioChange(completo)
      }
    } catch {
      alert('Erro ao carregar cenário.')
    } finally {
      setLoading(false)
    }
  }

  async function handleDuplicar() {
    if (!selecionado) return
    setLoading(true)
    try {
      await service.criarNovoCenario(`${selecionado.nome} (Cópia)`, selecionado.descricao || '', selecionado.id)
      await refreshLista()
    } catch {
      alert('Erro ao duplicar cenário.')
    } finally {
      setLoading(false)
    }
  }

  async function handleRenomear() {
    if (!selecionado || selecionado.tipo === 'base') return
    const novoNome = window.prompt('Novo nome do cenário:', selecionado.nome)
    if (!novoNome?.trim() || novoNome.trim() === selecionado.nome) return
    if (!service.renomearCenario) {
      alert('Renomear não disponível neste serviço.')
      return
    }
    setLoading(true)
    try {
      await service.renomearCenario(selecionado.id, novoNome.trim())
      await refreshLista()
      if (cenarioAtivoId === selecionado.id) {
        const completo = await service.carregarCenario(selecionado.id)
        if (completo) onCenarioChange(completo)
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erro ao renomear.')
    } finally {
      setLoading(false)
    }
  }

  async function handleExcluir() {
    if (!selecionado || selecionado.tipo === 'base') return
    if (!confirm(`Excluir o cenário "${selecionado.nome}"?`)) return
    setLoading(true)
    try {
      const eraAtivo = selecionado.ativo
      await service.excluirCenario(selecionado.id)
      await refreshLista()
      if (eraAtivo) {
        await service.ativarCenario('base', true)
        const base = await service.carregarCenario('base')
        if (base) onCenarioChange(base)
      }
      onCenarioDeleted?.()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erro ao excluir.')
    } finally {
      setLoading(false)
    }
  }

  async function handleCriar() {
    if (!novo.nome.trim()) {
      alert('Digite um nome para o cenário.')
      return
    }
    setLoading(true)
    try {
      const origem = novo.origem || selecionado?.id || 'base'
      const id = await service.criarNovoCenario(novo.nome.trim(), novo.descricao, origem)
      const completo = await service.carregarCenario(id)
      if (completo) onCenarioChange(completo)
      setNovo({ nome: '', descricao: '', origem: '' })
      setDialogAberto(false)
      await refreshLista()
    } catch {
      alert('Erro ao criar cenário.')
    } finally {
      setLoading(false)
    }
  }

  if ((loading || carregandoExterno) && cenarios.length === 0) {
    return (
      <div className="flex items-center gap-2 text-[12px] text-[var(--tse-muted)]">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        Carregando cenários…
      </div>
    )
  }

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tse-yellow-soft)] text-[var(--tse-gold-text)]">
          <Vote className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold leading-tight text-[var(--tse-text)]">
            Simulador de Chapas — {escopoLabel}
          </p>
          {selecionado ? (
            <p className="text-[10px] leading-tight text-[var(--tse-muted)]">
              {selecionado.tipo === 'base' ? 'Cenário base' : 'Simulação'}
            </p>
          ) : null}
        </div>

        <label className="ml-1 flex min-w-0 items-center gap-1.5 rounded-lg border border-[#E5E5DF] bg-white px-2 py-1">
          <span className="shrink-0 text-[11px] font-semibold text-[var(--tse-muted)]">Cenário:</span>
          <select
            value={ativoId}
            onChange={(e) => void handleSelect(e.target.value)}
            disabled={loading || cenarios.length === 0}
            className="max-w-[220px] cursor-pointer truncate bg-transparent text-[12.5px] font-semibold text-[var(--tse-text)] outline-none"
            aria-label="Cenário ativo"
          >
            {cenarios.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
                {c.tipo === 'base' ? ' (base)' : ''}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void handleDuplicar()}
            disabled={loading || !selecionado}
            className="rounded-md p-1.5 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)] hover:text-[var(--tse-text)] disabled:opacity-40"
            title="Duplicar cenário"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleRenomear()}
            disabled={loading || !selecionado || selecionado.tipo === 'base'}
            className="rounded-md p-1.5 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)] hover:text-[var(--tse-text)] disabled:opacity-40"
            title="Renomear cenário"
          >
            <PenSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleExcluir()}
            disabled={loading || !selecionado || selecionado.tipo === 'base'}
            className="rounded-md p-1.5 text-[var(--tse-muted)] hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
            title="Excluir cenário"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setNovo({
              nome: '',
              descricao: '',
              origem: selecionado?.id || 'base',
            })
            setDialogAberto(true)
          }}
          className={cn(tseBotaoCinzaClass, 'h-8')}
        >
          <Plus className={tseBotaoIconeClass} />
          Novo
        </button>

        {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--tse-muted)]" /> : null}
      </div>

      {dialogAberto ? (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-[10px] border border-[#EAEAE5] bg-white p-5 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-bold">Novo cenário</h2>
              <button
                type="button"
                onClick={() => setDialogAberto(false)}
                className="rounded p-1 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">
                  Nome
                </label>
                <input
                  value={novo.nome}
                  onChange={(e) => setNovo((p) => ({ ...p, nome: e.target.value }))}
                  className={tseCampoClass}
                  placeholder="Ex.: Cenário otimista"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]">
                  Baseado em
                </label>
                <select
                  value={novo.origem}
                  onChange={(e) => setNovo((p) => ({ ...p, origem: e.target.value }))}
                  className={tseCampoClass}
                >
                  {cenarios.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setDialogAberto(false)} className={tseBotaoCinzaClass}>
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleCriar()}
                  disabled={loading || !novo.nome.trim()}
                  className={tseBotaoAmareloClass}
                >
                  Criar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

// Mantém tipagem alinhada ao uso legado (partidos não são usados na barra).
export type ChapasCenariosBarraLegacyHint = PartidoCenario
