'use client'

export function EtapaCabecalho({
  titulo,
  subtitulo,
}: {
  etapa?: number
  total?: number
  titulo: string
  subtitulo: string
}) {
  return (
    <div className="mb-5 max-w-2xl">
      <h2 className="text-[22px] font-medium leading-tight tracking-tight text-[#171A1C] sm:text-[24px]">
        {titulo}
      </h2>
      <p className="mt-1.5 text-[15px] leading-relaxed text-[#686868]">{subtitulo}</p>
    </div>
  )
}
