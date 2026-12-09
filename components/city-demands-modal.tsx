'use client'

import { useEffect, useId, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CityDemandsPanel } from '@/components/city-demands-panel'
import {
  TseModal,
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
  tseBotaoNeutroClass,
} from '@/components/tse/tse-ui'

interface CityDemandsModalProps {
  isOpen: boolean
  onClose: () => void
  cidade: string
  /** Quando informado (ex.: veio do modal de lideranças), exibe botão Voltar. */
  onVoltar?: () => void
  voltarLabel?: string
}

export function CityDemandsModal({
  isOpen,
  onClose,
  cidade,
  onVoltar,
  voltarLabel = 'Voltar às lideranças',
}: CityDemandsModalProps) {
  const tituloId = useId()
  const [liderancasPermitidas, setLiderancasPermitidas] = useState<string[]>([])

  useEffect(() => {
    if (!isOpen || !cidade) {
      setLiderancasPermitidas([])
      return
    }
    if (typeof window === 'undefined') return
    const raw = sessionStorage.getItem('territorio_demands_liderancas')
    if (!raw) {
      setLiderancasPermitidas([])
      return
    }
    try {
      const parsed = JSON.parse(raw)
      setLiderancasPermitidas(Array.isArray(parsed) ? parsed.map((n) => String(n || '')) : [])
    } catch {
      setLiderancasPermitidas([])
    }
  }, [isOpen, cidade])

  useEffect(() => {
    if (!isOpen) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = original
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <TseModal
      id={tituloId}
      titulo={cidade}
      subtitulo="Demandas da cidade"
      onClose={onClose}
      largura="max-w-6xl"
      rodape={
        <>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            {onVoltar ? (
              <button type="button" onClick={onVoltar} className={tseBotaoNeutroClass}>
                <ArrowLeft className={tseBotaoIconeClass} aria-hidden />
                {voltarLabel}
              </button>
            ) : null}
          </div>
          <button type="button" onClick={onClose} className={tseBotaoCinzaClass}>
            Fechar
          </button>
        </>
      }
    >
      <CityDemandsPanel cidade={cidade} liderancasFiltro={liderancasPermitidas} />
    </TseModal>
  )
}
