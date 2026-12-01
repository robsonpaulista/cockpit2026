import { normalizeMunicipioNome } from '@/lib/piaui-regiao'

/**
 * Fotos locais de fallback/override quando o DivulgaCand não retorna a foto do candidato.
 */
export function resolverFotoLocalCandidato(params?: {
  ano?: string
  municipio?: string
  cargo?: string
  situacao?: string
}): string | null {
  if (!params) return null
  const ano = (params.ano ?? '').trim()
  if (ano && ano !== '2024') return null

  const mun = normalizeMunicipioNome(params.municipio ?? '')
  const cargo = (params.cargo ?? '').toLowerCase()
  const sit = (params.situacao ?? '').toUpperCase()
  const ehEleito = sit.includes('ELEITO') && !sit.includes('NÃO ELEITO') && !sit.includes('NAO ELEITO')

  if (mun === 'brasileira' && cargo.includes('prefeito') && ehEleito) {
    return '/images/prefeito-brasileira-2024.png'
  }

  return null
}
