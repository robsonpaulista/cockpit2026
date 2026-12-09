'use client'

export function EtapaCabecalho({
  etapa,
  total,
  titulo,
  subtitulo,
}: {
  etapa: number
  total: number
  titulo: string
  subtitulo: string
}) {
  return (
    <div className="mb-5 max-w-xl">
      <span className="inline-flex items-center rounded-full bg-[var(--tse-yellow)] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[var(--tse-text)]">
        Etapa {etapa} de {total}
      </span>
      <h2 className="mt-3 text-[26px] font-extrabold leading-tight tracking-tight text-[var(--tse-text)] sm:text-[30px]">
        {titulo}
      </h2>
      <p className="mt-2 text-[14px] leading-relaxed text-[var(--tse-muted)]">{subtitulo}</p>
    </div>
  )
}
