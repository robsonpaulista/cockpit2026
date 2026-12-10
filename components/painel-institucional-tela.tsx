'use client'

export const PAINEL_INSTITUCIONAL_SRC = '/images/atendimento/placa-tricolor-58-legislatura.png?v=5cc38ab1'

const LARGURA_ORIGINAL = 1591
const ALTURA_ORIGINAL = 989

export function PainelInstitucionalTela({
  onContinuar,
  rotulo,
  cobrirTela = false,
}: {
  onContinuar: () => void
  rotulo: string
  cobrirTela?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onContinuar}
      aria-label={rotulo}
      className={
        cobrirTela
          ? 'fixed inset-0 z-[1000] block h-dvh w-screen overflow-hidden bg-[#f6f3ee]'
          : 'relative block h-[calc(100dvh-72px)] w-full overflow-hidden bg-[#f6f3ee]'
      }
    >
      {/* Arquivo original, sem compressão nem redimensionamento do arquivo. A escala preenche a tela. */}
      <img
        src={PAINEL_INSTITUCIONAL_SRC}
        alt="Placa tricolor da 58ª Legislatura"
        width={LARGURA_ORIGINAL}
        height={ALTURA_ORIGINAL}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover object-center"
        style={{ width: '100%', height: '100%', maxWidth: 'none' }}
      />
    </button>
  )
}
