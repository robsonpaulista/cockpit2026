'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'

const ResumoEleicoesAtendimentoPanel = dynamic(
  () =>
    import('@/components/resumo-eleicoes/resumo-eleicoes-atendimento-panel').then(
      (mod) => mod.ResumoEleicoesAtendimentoPanel,
    ),
  { loading: () => <AvisoCarregando texto="Carregando atendimento…" /> },
)

/** Última etapa = tela clássica de atendimento, com o município do fluxo já aplicado. */
export function EtapaAtendimento({ municipio }: { municipio: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [pronto, setPronto] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const informarCarregamento = useCallback((valor: boolean) => {
    setCarregando(valor)
  }, [])

  useEffect(() => {
    persistResumoEleicoesCidade(municipio, { buscaIniciada: true })

    const params = new URLSearchParams(searchParams.toString())
    const cidadeAtual = params.get('cidade')?.trim() ?? ''
    if (cidadeAtual !== municipio) {
      params.set('cidade', municipio)
      params.delete('fluxo')
      const qs = params.toString()
      router.replace(qs ? `/dashboard/resumo-eleicoes?${qs}` : '/dashboard/resumo-eleicoes', {
        scroll: false,
      })
    }
    setPronto(true)
  }, [municipio, router, searchParams])

  if (!pronto) {
    return <AvisoCarregando texto={`Preparando atendimento de ${municipio}…`} />
  }

  return (
    <div className="-mx-4 -mt-1 sm:-mx-6 2xl:-mx-8">
      {carregando ? <AvisoCarregando texto={`Carregando informações de ${municipio}…`} /> : null}
      <ResumoEleicoesAtendimentoPanel onCarregandoChange={informarCarregamento} />
    </div>
  )
}
