'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import { PainelInstitucionalTela } from '@/components/painel-institucional-tela'
import { AtendimentoFlowHeader } from '@/components/atendimento-fluxo/atendimento-flow-header'
import { AtendimentoFlowNavigation } from '@/components/atendimento-fluxo/atendimento-flow-navigation'
import '@/components/atendimento-fluxo/signature-ui.css'
import {
  consumirPularAberturaAtendimento,
  estadoFromSessaoRemota,
  lerSessaoAplicadaUpdatedAt,
  marcarSessaoAplicada,
  type AtendimentoFluxoSessaoRemota,
} from '@/components/atendimento-fluxo/atendimento-fluxo-bootstrap'
import {
  ATENDIMENTO_FLUXO_ETAPAS,
  ATENDIMENTO_FLUXO_STORAGE_KEY,
  estadoInicialFluxo,
  type AtendimentoFluxoEstado,
  type LiderancaFluxo,
} from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'
import { EtapaMunicipio } from '@/components/atendimento-fluxo/etapas/etapa-municipio'
import { EtapaLiderancas } from '@/components/atendimento-fluxo/etapas/etapa-liderancas'
import { EtapaBoasVindas } from '@/components/atendimento-fluxo/etapas/etapa-boas-vindas'
import { EtapaEleitoral } from '@/components/atendimento-fluxo/etapas/etapa-eleitoral'
import { EtapaAtendimento } from '@/components/atendimento-fluxo/etapas/etapa-atendimento'
import { EtapaInvestimentos } from '@/components/atendimento-fluxo/etapas/etapa-investimentos'

function lerEstadoSalvo(): AtendimentoFluxoEstado {
  if (typeof window === 'undefined') return estadoInicialFluxo()
  try {
    const raw = sessionStorage.getItem(ATENDIMENTO_FLUXO_STORAGE_KEY)
    if (!raw) return estadoInicialFluxo()
    const parsed = JSON.parse(raw) as Partial<AtendimentoFluxoEstado>
    return {
      ...estadoInicialFluxo(),
      ...parsed,
      liderancasIds: Array.isArray(parsed.liderancasIds) ? parsed.liderancasIds : [],
      liderancas: Array.isArray(parsed.liderancas) ? parsed.liderancas : [],
      etapa:
        typeof parsed.etapa === 'number'
          ? Math.min(Math.max(0, parsed.etapa), ATENDIMENTO_FLUXO_ETAPAS.length - 1)
          : 0,
    }
  } catch {
    return estadoInicialFluxo()
  }
}

function gravarEstado(estado: AtendimentoFluxoEstado) {
  try {
    sessionStorage.setItem(ATENDIMENTO_FLUXO_STORAGE_KEY, JSON.stringify(estado))
  } catch {
    /* ignore */
  }
}

export function AtendimentoFluxoShell() {
  const searchParams = useSearchParams()
  const [estado, setEstado] = useState<AtendimentoFluxoEstado>(estadoInicialFluxo)
  const [pronto, setPronto] = useState(false)
  const [aberturaVista, setAberturaVista] = useState(false)

  useEffect(() => {
    const salvo = lerEstadoSalvo()
    const cidadeUrl = searchParams.get('cidade')?.trim()
    if (cidadeUrl && !salvo.municipio) {
      setEstado({ ...salvo, municipio: cidadeUrl })
    } else {
      setEstado(salvo)
    }
    if (consumirPularAberturaAtendimento()) {
      setAberturaVista(true)
    }
    setPronto(true)
  }, [searchParams])

  useEffect(() => {
    if (!pronto) return
    gravarEstado(estado)
  }, [estado, pronto])

  /** Sincroniza início de atendimento publicado por qualquer usuário (ex.: Agenda). */
  useEffect(() => {
    if (!pronto) return
    let cancelado = false
    let aplicado = lerSessaoAplicadaUpdatedAt()

    const aplicarSessao = (sessao: AtendimentoFluxoSessaoRemota) => {
      if (!sessao.updatedAt || sessao.updatedAt === aplicado) return
      if (!sessao.municipio?.trim() || !Array.isArray(sessao.liderancas) || sessao.liderancas.length === 0) {
        return
      }
      aplicado = sessao.updatedAt
      marcarSessaoAplicada(sessao.updatedAt)
      const proximo = estadoFromSessaoRemota(sessao)
      setEstado(proximo)
      gravarEstado(proximo)
      persistResumoEleicoesCidade(proximo.municipio, { buscaIniciada: true })
      setAberturaVista(true)
    }

    const sincronizar = async () => {
      if (cancelado || document.visibilityState === 'hidden') return
      try {
        const res = await fetch('/api/atendimento-fluxo/sessao', { cache: 'no-store' })
        if (!res.ok || cancelado) return
        const json = (await res.json()) as { sessao?: AtendimentoFluxoSessaoRemota | null }
        if (json.sessao) aplicarSessao(json.sessao)
      } catch {
        /* ignore — tenta de novo no próximo ciclo */
      }
    }

    void sincronizar()
    const timer = window.setInterval(() => {
      void sincronizar()
    }, 2500)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sincronizar()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelado = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [pronto])

  const total = ATENDIMENTO_FLUXO_ETAPAS.length
  const ultima = estado.etapa >= total - 1

  useEffect(() => {
    document.body.setAttribute('data-signature-atendimento', '')
    return () => document.body.removeAttribute('data-signature-atendimento')
  }, [])

  const podeAvancar = useMemo(() => {
    if (estado.etapa === 0) return Boolean(estado.municipio)
    return true
  }, [estado.etapa, estado.municipio])

  const setMunicipio = useCallback((municipio: string | null) => {
    setEstado((s) => ({
      ...s,
      municipio,
      liderancasIds: municipio && s.municipio === municipio ? s.liderancasIds : [],
      liderancas: municipio && s.municipio === municipio ? s.liderancas : [],
      etapa: municipio ? s.etapa : 0,
    }))
  }, [])

  const setLiderancas = useCallback((liderancas: LiderancaFluxo[], ids: string[]) => {
    setEstado((s) => ({ ...s, liderancas, liderancasIds: ids }))
  }, [])

  const anterior = () => setEstado((s) => ({ ...s, etapa: Math.max(0, s.etapa - 1) }))

  const continuar = useCallback(() => {
    if (!podeAvancar) return
    if (ultima) {
      const inicial = estadoInicialFluxo()
      gravarEstado(inicial)
      setEstado(inicial)
      setAberturaVista(false)
      return
    }
    setEstado((s) => ({ ...s, etapa: Math.min(total - 1, s.etapa + 1) }))
  }, [podeAvancar, total, ultima])

  if (!pronto) {
    return (
      <div className="signature-ui" data-tse-escopo="">
        <p className="py-16 text-center text-[14px] text-[#686868]">Carregando atendimento…</p>
      </div>
    )
  }

  if (!aberturaVista) {
    return (
      <div className="signature-ui" data-tse-escopo="">
        <PainelInstitucionalTela
          onContinuar={() => setAberturaVista(true)}
          rotulo="Iniciar atendimento"
        />
      </div>
    )
  }

  const painelCidade = estado.etapa === 5
  const boasVindas = estado.etapa === 2

  return (
    <div className="signature-ui" data-tse-escopo="">
      <div
        className={cn(
          'mx-auto w-full',
          boasVindas ? 'max-w-none px-3 pb-4 sm:px-4 lg:px-5' : 'pb-16',
          !boasVindas && !painelCidade && 'max-w-[1440px] px-4 sm:px-8 lg:px-12',
          painelCidade && 'max-w-none px-3 sm:px-4 lg:px-5',
        )}
      >
        <AtendimentoFlowHeader etapa={estado.etapa} municipio={estado.municipio} />
        <AtendimentoFlowNavigation
          etapa={estado.etapa}
          podeAvancar={podeAvancar}
          ultima={ultima}
          onAnterior={anterior}
          onProxima={continuar}
          onIrPara={(indice) => setEstado((s) => ({ ...s, etapa: indice }))}
        />

        <div
          key={estado.etapa}
          className={cn('signature-step-enter', boasVindas ? 'min-h-0 pt-2' : 'min-h-[46vh] pt-6')}
        >
          {estado.etapa === 0 ? (
            <EtapaMunicipio municipio={estado.municipio} onSelecionar={setMunicipio} />
          ) : null}
          {estado.etapa === 1 && estado.municipio ? (
            <EtapaLiderancas
              municipio={estado.municipio}
              selecionadasIds={estado.liderancasIds}
              selecionadas={estado.liderancas}
              onChange={setLiderancas}
            />
          ) : null}
          {estado.etapa === 2 && estado.municipio ? (
            <EtapaBoasVindas municipio={estado.municipio} liderancas={estado.liderancas} />
          ) : null}
          {estado.etapa === 3 && estado.municipio ? <EtapaEleitoral municipio={estado.municipio} /> : null}
          {estado.etapa === 4 && estado.municipio ? (
            <EtapaInvestimentos municipio={estado.municipio} liderancas={estado.liderancas} />
          ) : null}
          {estado.etapa === 5 && estado.municipio ? (
            <EtapaAtendimento municipio={estado.municipio} />
          ) : null}
        </div>
      </div>
    </div>
  )
}
