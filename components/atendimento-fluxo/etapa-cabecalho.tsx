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
      <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-[#1f1f1f] sm:text-[24px]">
        {titulo}
      </h2>
      <p className="mt-1.5 text-[14px] leading-relaxed text-[#6b7280]">{subtitulo}</p>
    </div>
  )
}
