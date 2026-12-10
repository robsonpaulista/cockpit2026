'use client'

export const PAINEL_INSTITUCIONAL_SRC = '/images/atendimento/painel-institucional-58-legislatura.png'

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
          ? 'fixed inset-0 z-[1000] block h-dvh w-full overflow-hidden bg-[#f6f3ee]'
          : 'relative block h-[calc(100dvh-72px)] w-full overflow-hidden bg-[#f6f3ee]'
      }
    >
      {/* Arquivo original, sem compressão do otimizador de imagem. */}
      <img
        src={PAINEL_INSTITUCIONAL_SRC}
        alt="Painel institucional da 58ª Legislatura"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </button>
  )
}
