'use client'

export const PAINEL_INSTITUCIONAL_SRC =
  '/images/atendimento/plenario-institucional-piaui.png?v=98b3adb0'

const LARGURA_ORIGINAL = 1672
const ALTURA_ORIGINAL = 941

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
          ? 'absolute inset-0 block h-full w-full overflow-hidden bg-black'
          : 'relative block h-[calc(100dvh-72px)] w-full overflow-hidden bg-black'
      }
    >
      <img
        src={PAINEL_INSTITUCIONAL_SRC}
        alt=""
        width={LARGURA_ORIGINAL}
        height={ALTURA_ORIGINAL}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        style={{
          width: '100%',
          height: '100%',
          maxWidth: 'none',
          objectFit: 'cover',
          objectPosition: 'center',
        }}
      />
    </button>
  )
}
