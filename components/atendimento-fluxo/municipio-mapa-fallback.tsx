'use client'

import { useEffect, useState } from 'react'
import { getDemografiaMunicipio } from '@/lib/demografia-municipio'
import municipiosIbge from '@/lib/geo/municipios-ibge-pi.json'
import { normalizeMunicipioNome } from '@/lib/piaui-regiao'

type Posicao = [number, number]

type MalhaFeature = {
  properties?: { codarea?: string | number }
  geometry?: { type?: string; coordinates?: unknown }
}

function codigoIbgeDoMunicipio(municipio: string): string | null {
  const demografia = getDemografiaMunicipio(municipio)
  if (demografia?.codigo_ibge) return String(demografia.codigo_ibge)
  const chave = normalizeMunicipioNome(municipio)
  const encontrado = (municipiosIbge as Array<{ id: number; nome: string }>).find(
    (item) => normalizeMunicipioNome(item.nome) === chave,
  )
  return encontrado ? String(encontrado.id) : null
}

function ehPosicao(valor: unknown): valor is Posicao {
  return Array.isArray(valor) && typeof valor[0] === 'number' && typeof valor[1] === 'number'
}

function coletarAneis(coordenadas: unknown, destino: Posicao[][]): void {
  if (!Array.isArray(coordenadas) || coordenadas.length === 0) return
  if (ehPosicao(coordenadas[0])) {
    destino.push(coordenadas.filter(ehPosicao))
    return
  }
  for (const item of coordenadas) coletarAneis(item, destino)
}

function caminhoDoMunicipio(aneis: Posicao[][]): string | null {
  const pontos = aneis.flat()
  if (pontos.length < 3) return null

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of pontos) {
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }

  const largura = Math.max(maxX - minX, 0.0001)
  const altura = Math.max(maxY - minY, 0.0001)
  const escala = Math.min(280 / largura, 180 / altura)
  const offsetX = (320 - largura * escala) / 2
  const offsetY = (220 - altura * escala) / 2

  return aneis
    .map((anel) =>
      anel
        .map(([x, y], indice) => {
          const px = offsetX + (x - minX) * escala
          const py = offsetY + (maxY - y) * escala
          return `${indice === 0 ? 'M' : 'L'}${px.toFixed(2)} ${py.toFixed(2)}`
        })
        .join(' ')
        .concat(' Z'),
    )
    .join(' ')
}

const NUMERAIS_ROMANOS = new Set(['II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX'])

function nomeDoMunicipio(nome: string): string {
  return nome
    .split(/\s+/)
    .map((parte) => (NUMERAIS_ROMANOS.has(parte.toUpperCase()) ? parte.toUpperCase() : parte))
    .join(' ')
}

export function MunicipioMapaFallback({ municipio }: { municipio: string }) {
  const [caminho, setCaminho] = useState<string | null>(null)
  const codigoIbge = codigoIbgeDoMunicipio(municipio)

  useEffect(() => {
    let cancelado = false
    setCaminho(null)
    if (!codigoIbge) return

    void import('@/lib/geo/malha-municipios-pi.json')
      .then((modulo) => {
        if (cancelado) return
        const colecao = modulo.default as { features?: MalhaFeature[] }
        const feature = colecao.features?.find((item) => String(item.properties?.codarea ?? '') === codigoIbge)
        const aneis: Posicao[][] = []
        coletarAneis(feature?.geometry?.coordinates, aneis)
        setCaminho(caminhoDoMunicipio(aneis))
      })
      .catch(() => {
        if (!cancelado) setCaminho(null)
      })

    return () => {
      cancelado = true
    }
  }, [codigoIbge])

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--sig-surface)] px-6">
      {caminho ? (
        <svg viewBox="0 0 320 220" className="h-[72%] w-[78%]" role="img" aria-label={`Mapa de ${nomeDoMunicipio(municipio)}`}>
          <path d={caminho} fill="#E7E4DE" stroke="#C8C4BC" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      ) : null}
      <p className="mt-2 text-[14px] font-medium text-[var(--sig-text-secondary)]">{nomeDoMunicipio(municipio)}</p>
      <p className="mt-1 text-[12px] text-[var(--sig-text-muted)]">Piauí</p>
    </div>
  )
}
