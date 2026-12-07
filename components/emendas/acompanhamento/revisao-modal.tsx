'use client'

import { useState } from 'react'
import type { AcaoRevisao } from '@/lib/services/emendas-acompanhamento-client'
import {
  TseErro,
  TseModal,
  tseBotaoCinzaClass,
  tseBotaoPrimarioClass,
  tseCampoClass,
  tseRotuloCampoClass,
} from '@/components/tse/tse-ui'

export type PedidoRevisao = {
  alvo: 'candidato' | 'destinacao'
  id: string
  acao: AcaoRevisao
  /** O que está sendo revisado, em uma linha. */
  descricao: string
}

const TITULO: Record<AcaoRevisao, string> = {
  confirmar: 'Confirmar vínculo',
  rejeitar: 'Rejeitar',
  desfazer: 'Desfazer decisão',
}

const AJUDA: Record<AcaoRevisao, string> = {
  confirmar: 'Confirme só depois de conferir valor, data e objeto com a emenda. A confirmação fica registrada com seu nome.',
  rejeitar: 'Explique por que não corresponde (objeto, local, origem do recurso, período…).',
  desfazer: 'A decisão anterior volta a pendente; o histórico é mantido.',
}

export function RevisaoModal({
  pedido,
  onCancelar,
  onEnviar,
}: {
  pedido: PedidoRevisao
  onCancelar: () => void
  onEnviar: (justificativa: string, evidencia: string) => Promise<void>
}) {
  const [justificativa, setJustificativa] = useState<string>('')
  const [evidencia, setEvidencia] = useState<string>('')
  const [enviando, setEnviando] = useState<boolean>(false)
  const [erro, setErro] = useState<string | null>(null)
  const valida = justificativa.trim().length >= 5

  const enviar = async () => {
    if (!valida || enviando) return
    setEnviando(true)
    setErro(null)
    try {
      await onEnviar(justificativa.trim(), evidencia.trim())
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao registrar a revisão.')
      setEnviando(false)
    }
  }

  return (
    <TseModal
      id="revisao-acompanhamento"
      titulo={TITULO[pedido.acao]}
      subtitulo={pedido.descricao}
      largura="max-w-xl"
      onClose={onCancelar}
      rodape={
        <>
          <button type="button" onClick={onCancelar} className={tseBotaoCinzaClass} disabled={enviando}>
            Cancelar
          </button>
          <button type="button" onClick={() => void enviar()} className={tseBotaoPrimarioClass} disabled={!valida || enviando}>
            {enviando ? 'Registrando…' : 'Registrar'}
          </button>
        </>
      }
    >
      <p className="text-[12.5px] text-[var(--tse-muted)]">{AJUDA[pedido.acao]}</p>
      <label className="block">
        <span className={tseRotuloCampoClass}>Justificativa (obrigatória)</span>
        <textarea
          value={justificativa}
          onChange={(e) => setJustificativa(e.target.value)}
          rows={4}
          className={`${tseCampoClass} h-auto py-2`}
          placeholder="Ex.: objeto, valor e data conferem com o plano de trabalho."
        />
      </label>
      <label className="block">
        <span className={tseRotuloCampoClass}>Evidência (opcional)</span>
        <input
          value={evidencia}
          onChange={(e) => setEvidencia(e.target.value)}
          className={tseCampoClass}
          placeholder="Link do documento, número do contrato, foto de campo…"
        />
      </label>
      {erro ? <TseErro>{erro}</TseErro> : null}
    </TseModal>
  )
}
