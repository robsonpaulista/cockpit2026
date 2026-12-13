'use client'

import { normalizarNomeMunicipioImagem } from '@/lib/municipio-imagem-cidade'

const CABECALHOS = [
  {
    titulo: 'Onde vamos atuar hoje?',
    descricao: 'Selecione o município para iniciar o atendimento.',
  },
  {
    titulo: 'Quem participa do atendimento?',
    descricao: 'Escolha as lideranças que estarão neste atendimento.',
  },
  {
    titulo: 'Sejam bem-vindos!',
    descricao: 'Receba as lideranças do município no gabinete.',
  },
  {
    titulo: 'Como está nossa evolução?',
    descricao: 'Compare o resultado eleitoral do município.',
  },
  {
    titulo: 'Investimentos e demandas',
    descricao: 'Emendas, demandas e tetos do município.',
  },
  {
    titulo: 'Painel Cidade',
    descricao: 'Panorama do atendimento com os dados já usados na tela clássica.',
  },
] as const

export function AtendimentoFlowHeader({ etapa, municipio }: { etapa: number; municipio: string | null }) {
  const cabecalho = CABECALHOS[etapa] ?? CABECALHOS[0]
  const titulo =
    etapa === 0 || !municipio ? cabecalho.titulo : `${cabecalho.titulo.replace(/\.$/, '')}`
  const compacto = etapa === 2
  const municipioLabel = municipio ? normalizarNomeMunicipioImagem(municipio) : null

  return (
    <header className={compacto ? 'pb-3 pt-5 sm:pt-6' : 'pb-6 pt-8 sm:pt-10'}>
      <p className="text-[12px] font-medium tracking-[0.08em] text-[var(--sig-text-muted)]">
        ATENDIMENTO DO MANDATO
      </p>
      <h1
        className={
          compacto
            ? 'mt-1.5 max-w-3xl text-[28px] font-medium leading-[1.1] tracking-tight text-[var(--sig-text)] sm:text-[32px]'
            : 'mt-2 max-w-3xl text-[32px] font-medium leading-[1.1] tracking-tight text-[var(--sig-text)] sm:text-[38px]'
        }
      >
        {titulo}
      </h1>
      <p
        className={
          compacto
            ? 'mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[var(--sig-text-secondary)] sm:text-[15px]'
            : 'mt-3 max-w-2xl text-[16px] leading-relaxed text-[var(--sig-text-secondary)] sm:text-[17px]'
        }
      >
        {etapa > 0 && municipioLabel ? `${cabecalho.descricao} ${municipioLabel}.` : cabecalho.descricao}
      </p>
    </header>
  )
}
