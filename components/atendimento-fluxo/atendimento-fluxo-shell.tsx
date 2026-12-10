'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'
import { PainelInstitucionalTela } from '@/components/painel-institucional-tela'
import { SignatureNavigation } from '@/components/atendimento-fluxo/signature-navigation'
import { AtendimentoFlowHeader } from '@/components/atendimento-fluxo/atendimento-flow-header'
import { AtendimentoFlowNavigation } from '@/components/atendimento-fluxo/atendimento-flow-navigation'
import '@/components/atendimento-fluxo/signature-ui.css'
import { resumoEleicoesHref } from '@/lib/resumo-eleicoes-hub-route'
import {
  ATENDIMENTO_FLUXO_ETAPAS,
  ATENDIMENTO_FLUXO_STORAGE_KEY,
  estadoInicialFluxo,
  type AtendimentoFluxoEstado,
  type LiderancaFluxo,
} from '@/components/atendimento-fluxo/atendimento-fluxo-types'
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
  const router = useRouter()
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
    setPronto(true)
  }, [searchParams])

  useEffect(() => {
    if (!pronto) return
    gravarEstado(estado)
  }, [estado, pronto])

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

  const irParaLegado = useCallback(() => {
    if (estado.municipio) persistResumoEleicoesCidade(estado.municipio, { buscaIniciada: true })
    router.push(
      resumoEleicoesHref('atendimento', {
        cidade: estado.municipio ?? undefined,
        fluxo: 'legado',
      }),
    )
  }, [estado.municipio, router])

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
  }, [irParaLegado, podeAvancar, total, ultima])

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
        <SignatureNavigation onTelaClassica={irParaLegado} />
        <PainelInstitucionalTela
          onContinuar={() => setAberturaVista(true)}
          rotulo="Iniciar atendimento"
        />
      </div>
    )
  }

  return (
    <div className="signature-ui" data-tse-escopo="">
      <SignatureNavigation onTelaClassica={irParaLegado} />
      <div className="mx-auto w-full max-w-[1440px] px-4 pb-16 sm:px-8 lg:px-12">
        {estado.etapa === 2 ? null : (
          <AtendimentoFlowHeader etapa={estado.etapa} municipio={estado.municipio} />
        )}
        <AtendimentoFlowNavigation
          etapa={estado.etapa}
          podeAvancar={podeAvancar}
          ultima={ultima}
          onAnterior={anterior}
          onProxima={continuar}
          onIrPara={(indice) => setEstado((s) => ({ ...s, etapa: indice }))}
        />

      <div key={estado.etapa} className={cn('signature-step-enter min-h-[46vh] pt-6')}>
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
