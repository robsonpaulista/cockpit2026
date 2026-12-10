'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FichaLiderancaResumo } from '@/components/ficha-atendimento/lideranca-resumo-modal'
import '@/components/ficha-atendimento/ficha-pdf.css'
import { TseCarregando } from '@/components/tse/tse-ui'
import type { LiderancaFluxo } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import {
  resolverCargoFotoCandidato,
  type CargoFotoCandidato,
} from '@/lib/candidatos-foto-divulgacand'
import type { LimitesMunicipioResponse } from '@/lib/limites-tetos-types'
import { getPopulacaoMunicipio } from '@/lib/populacao-ibge-local'
import {
  filtrarPrefeito2024,
  filtrarVereador2024,
  isSituacaoEleito,
  type ResultadoEleicao,
} from '@/lib/resumo-eleicoes-dados'
import {
  fetchEmendasSuas,
  fetchExercicioAtivo,
  fetchLimitesMunicipio,
  fetchPopulacaoIbge,
  fetchPropostasFns,
  fetchResultadosEleicaoCidade,
  type EmendaSuas,
} from '@/lib/services/ficha-atendimento-client'
import type { PropostaFns } from '@/lib/fns-tetos-saldo'
import { classificaPorteSuasFromFaixas, type ClassificacaoSuas } from '@/lib/suas-porte'

type ContextoFicha = {
  candidato: ResultadoEleicao
  cargo: CargoFotoCandidato
  limitesDb: LimitesMunicipioResponse | null
  propostasFns: PropostaFns[]
  emendasSuas: EmendaSuas[]
  populacao: number | null
  classificacaoSuas: ClassificacaoSuas
  exercicioAtivo: number | null
}

function normNome(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function nomesCorrespondem(lideranca: string, candidato: ResultadoEleicao): boolean {
  const alvo = normNome(lideranca)
  if (!alvo) return false
  const nomes = [candidato.nomeUrnaCandidato, candidato.nomeCandidato].map(normNome).filter(Boolean)
  if (nomes.some((nome) => nome === alvo)) return true
  return nomes.some((nome) => {
    const menor = nome.length <= alvo.length ? nome : alvo
    if (menor.length < 5) return false
    return nome.includes(alvo) || alvo.includes(nome)
  })
}

function escolherCandidato(
  resultados: ResultadoEleicao[],
  lideranca: LiderancaFluxo,
): ResultadoEleicao | null {
  const cargo = normNome(lideranca.cargo)
  const prefeitos = filtrarPrefeito2024(resultados)
  const vereadores = filtrarVereador2024(resultados)
  const preferidos =
    lideranca.institucional || (cargo.includes('prefeito') && !cargo.includes('vice'))
      ? [...prefeitos, ...vereadores]
      : cargo.includes('vereador')
        ? [...vereadores, ...prefeitos]
        : [...prefeitos, ...vereadores]

  const encontrados = preferidos.filter((item) => nomesCorrespondem(lideranca.nome, item))
  if (encontrados.length === 0) return null
  return encontrados.find((item) => isSituacaoEleito(item.situacao)) ?? encontrados[0]
}

function candidatoDaLideranca(lideranca: LiderancaFluxo, municipio: string): ResultadoEleicao {
  return {
    uf: 'PI',
    municipio,
    codigoCargo: '',
    cargo: lideranca.cargo,
    numeroUrna: '',
    nomeCandidato: lideranca.nome,
    nomeUrnaCandidato: lideranca.nome,
    partido: lideranca.depEstadual ?? '',
    coligacao: '',
    turno: '',
    situacao: '',
    dataUltimaTotalizacao: '',
    ue: '',
    sequencialCandidato: '',
    tipoDestinacaoVotos: '',
    sequencialEleicao: '',
    anoEleicao: '2024',
    regiao: '',
    percentualVotosValidos: '',
    quantidadeVotosNominais: '0',
    quantidadeVotosConcorrentes: '',
  }
}

function cargoDaFicha(lideranca: LiderancaFluxo, candidato: ResultadoEleicao): CargoFotoCandidato {
  const cargo = normNome(lideranca.cargo)
  const informado: CargoFotoCandidato =
    lideranca.institucional || (cargo.includes('prefeito') && !cargo.includes('vice'))
      ? 'prefeito'
      : 'vereador'
  return resolverCargoFotoCandidato(candidato, informado)
}

export function FichaDaLideranca({
  municipio,
  lideranca,
  onClose,
}: {
  municipio: string
  lideranca: LiderancaFluxo
  onClose: () => void
}) {
  const [contexto, setContexto] = useState<ContextoFicha | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let cancelado = false
    setContexto(null)
    setErro(null)

    void (async () => {
      try {
        const [resultados, limites, populacaoLista, exercicioInicial, emendasSuas] = await Promise.all([
          fetchResultadosEleicaoCidade(municipio).catch(() => ({ cidade: municipio, resultados: [] })),
          fetchLimitesMunicipio(municipio).catch(() => null),
          fetchPopulacaoIbge().catch(() => []),
          fetchExercicioAtivo().catch(() => null),
          fetchEmendasSuas(municipio).catch(() => []),
        ])
        const exercicioAtivo = limites?.exercicio ?? exercicioInicial
        const propostasFns =
          exercicioAtivo != null
            ? await fetchPropostasFns(municipio, exercicioAtivo).catch(() => [])
            : []
        if (cancelado) return

        const encontrado = escolherCandidato(resultados.resultados, lideranca)
        const candidato = encontrado ?? candidatoDaLideranca(lideranca, municipio)
        const populacao = getPopulacaoMunicipio(populacaoLista, municipio)
        const classificacaoSuas = limites?.classificacao_suas
          ? {
              porte: limites.classificacao_suas.porte,
              valorFormatado: limites.classificacao_suas.valor_formatado,
              valorNumerico: limites.classificacao_suas.valor_numerico,
            }
          : classificaPorteSuasFromFaixas(populacao, limites?.suas_faixas)

        setContexto({
          candidato,
          cargo: cargoDaFicha(lideranca, candidato),
          limitesDb: limites,
          propostasFns,
          emendasSuas,
          populacao,
          classificacaoSuas,
          exercicioAtivo,
        })
      } catch (e: unknown) {
        if (!cancelado) setErro(e instanceof Error ? e.message : 'Erro ao montar a ficha de atendimento')
      }
    })()

    return () => {
      cancelado = true
    }
  }, [municipio, lideranca])

  const folhaDaFicha = <link rel="stylesheet" href="/estilos/ficha-atendimento.css" />

  if (contexto) {
    const ficha = (
      <>
        {folhaDaFicha}
        <FichaLiderancaResumo
          onClose={onClose}
          municipio={municipio}
          candidato={contexto.candidato}
          cargo={contexto.cargo}
          limitesDb={contexto.limitesDb}
          propostasFns={contexto.propostasFns}
          emendasSuas={contexto.emendasSuas}
          populacao={contexto.populacao}
          classificacaoSuas={contexto.classificacaoSuas}
          exercicioAtivo={contexto.exercicioAtivo}
        />
      </>
    )
    return typeof document === 'undefined' ? ficha : createPortal(ficha, document.body)
  }

  const espera = (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        {erro ? (
          <div className="space-y-3">
            <p className="text-[13px] text-[#B3261E]">{erro}</p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#E6E6E1] px-3 py-1.5 text-[13px] font-semibold text-[#333]"
            >
              Fechar
            </button>
          </div>
        ) : (
          <TseCarregando texto="Montando ficha de atendimento…" />
        )}
      </div>
    </div>
  )

  return typeof document === 'undefined' ? espera : createPortal(espera, document.body)
}
