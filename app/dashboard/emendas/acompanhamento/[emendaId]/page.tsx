'use client'

import { EmendasAcompanhamentoDossiePanel } from '@/components/emendas/emendas-acompanhamento-dossie-panel'

export default function EmendasAcompanhamentoDossiePage({
  params,
}: {
  params: { emendaId: string }
}) {
  return <EmendasAcompanhamentoDossiePanel emendaId={params.emendaId} />
}
