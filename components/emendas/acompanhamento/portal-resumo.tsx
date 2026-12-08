'use client'

import { formatarBrl } from '@/lib/transferegov-especiais/ficha'
import type { ResultadoPortalEmenda } from '@/lib/services/portal-transparencia-emendas'
import { cn } from '@/lib/utils'
import { tseCardClass } from '@/components/tse/tse-ui'

export function PortalResumo({
  portal,
  orientacao,
  fontePrimaria,
  fonteExecucao,
  compacto = false,
}: {
  portal: ResultadoPortalEmenda | null
  orientacao: string
  fontePrimaria: string
  fonteExecucao: string
  compacto?: boolean
}) {
  return (
    <div className={cn(!compacto && tseCardClass, 'space-y-2')}>
      {!compacto ? <h3 className="text-[13px] font-bold">Portal da Transparência</h3> : null}
      <p className="text-[12.5px] text-[var(--tse-muted)]">{orientacao}</p>
      <p className="text-[11.5px] text-[var(--tse-muted)]">
        Primária: <span className="font-semibold text-[var(--tse-text)]">{fontePrimaria}</span>
        {' · '}
        Execução: <span className="font-semibold text-[var(--tse-text)]">{fonteExecucao}</span>
      </p>
      {!portal ? (
        <p className="text-[12.5px] text-[var(--tse-muted)]">Ainda sem consulta ao Portal nesta emenda. Use “Sincronizar fontes”.</p>
      ) : portal.estado === 'chave_ausente' ? (
        <p className="text-[12.5px] text-[var(--tse-muted)]">{portal.motivo}</p>
      ) : portal.estado === 'erro' ? (
        <p className="text-[12.5px] text-[var(--tse-muted)]">{portal.motivo}</p>
      ) : portal.estado === 'nao_encontrada' || portal.consultas.length === 0 ? (
        <p className="text-[12.5px] text-[var(--tse-muted)]">
          {portal.motivo ||
            'Ainda sem casamento 1:1 desta linha no Portal (código/município/valor). A emenda do autor pode existir no site com outro recorte.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {portal.consultas.map((c) => (
            <li key={c.codigoEmenda || `${c.municipio}-${c.valorPago}`} className="rounded-lg border border-[#EAEAE5] bg-white px-2.5 py-2 text-[12.5px]">
              <div className="font-semibold text-[var(--tse-text)]">
                {c.codigoEmenda || 'Sem código'}
                {c.ano ? ` · ${c.ano}` : ''}
              </div>
              <div className="mt-0.5 text-[var(--tse-muted)]">
                {[c.municipio || c.localidadeDoGasto, c.funcao, c.tipoEmenda].filter(Boolean).join(' · ')}
              </div>
              <div className="mt-1 flex flex-wrap gap-3 tabular-nums text-[11.5px]">
                <span>Empenhado {formatarBrl(c.valorEmpenhado)}</span>
                <span>Liquidado {formatarBrl(c.valorLiquidado)}</span>
                <span>Pago {formatarBrl(c.valorPago)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
