'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { TrendingDown, TrendingUp, X } from 'lucide-react'
import '@/app/resultado-resumo-exec.css'
import { FotoCandidato } from '@/components/candidatos/foto-candidato'
import { ResumoEstadual2026 } from '@/components/resultado-2026/resumo-estadual-2026'
import { AvisoCarregando } from '@/components/atendimento-fluxo/aviso-carregando'
import { fetchResultadoSecao2026 } from '@/lib/services/resultado-secao-2026'
import type { ResultadoSecao2026Candidato, ResultadoSecao2026Payload } from '@/lib/resultado-secao-2026'
import {
  fetchJadyelFederal2022VotosPorMunicipioPI,
  obterVotos2022JadyelMunicipio,
} from '@/lib/jadyel-federal-2022-pi-votos'
import { normalizeMunicipioNome } from '@/lib/piaui-regiao'
import { cn } from '@/lib/utils'

function payloadDaCidade(
  payload: ResultadoSecao2026Payload,
  municipio: string,
): ResultadoSecao2026Payload | null {
  const alvo = normalizeMunicipioNome(municipio)
  const cidade = payload.municipios.find((m) => normalizeMunicipioNome(m.nome) === alvo)
  if (!cidade) return null

  const secoes = payload.secoes.filter((s) => s.m === cidade.codigo)
  const totais = new Array<number>(payload.candidatos.length).fill(0)
  for (const secao of secoes) {
    for (let i = 0; i < totais.length; i++) totais[i] += secao.v[i] ?? 0
  }

  return {
    meta: {
      ...payload.meta,
      totalMunicipios: 1,
      totalSecoes: secoes.length,
    },
    candidatos: payload.candidatos.map((candidato, indice) => ({
      ...candidato,
      totalVotos: totais[indice] ?? 0,
    })),
    municipios: [cidade],
    locais: payload.locais.filter((local) => local.municipio === cidade.codigo),
    secoes,
  }
}

function formatarVotos(valor: number): string {
  return valor.toLocaleString('pt-BR')
}

function candidatoJadyel(candidatos: ResultadoSecao2026Candidato[]): ResultadoSecao2026Candidato | null {
  return (
    candidatos.find((c) => /federal/i.test(c.cargo) && /jadyel/i.test(c.nome)) ??
    candidatos.find((c) => /jadyel/i.test(c.nome)) ??
    null
  )
}

function ModalJadyelCidade({
  municipio,
  candidato,
  votos2022,
  votos2026,
  onFechar,
}: {
  municipio: string
  candidato: ResultadoSecao2026Candidato | null
  votos2022: number | null
  votos2026: number
  onFechar: () => void
}) {
  const [montado, setMontado] = useState<boolean>(false)
  const diferenca = votos2022 == null ? null : votos2026 - votos2022
  const variacao =
    votos2022 != null && votos2022 > 0 && diferenca != null
      ? Math.round((diferenca / votos2022) * 100)
      : null
  const maximo = Math.max(votos2022 ?? 0, votos2026, 1)
  const sq = candidato?.sequencialCandidato?.trim() ?? ''

  useEffect(() => {
    setMontado(true)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onFechar])

  if (!montado) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1a1a1a]/40 p-4"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-jadyel-titulo"
        className="w-full max-w-[440px] rounded-[20px] border border-[#E6E6E1] bg-white p-5 shadow-[0_18px_50px_rgba(16,24,40,0.18)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {sq ? (
              <FotoCandidato
                ano="2026"
                sq={sq}
                cargo={candidato?.cargo}
                situacao={candidato?.situacao}
                alt="Jadyel Alencar"
                className="h-14 w-14 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FFF4C4] text-[15px] font-extrabold text-[#8A7010]">
                JA
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B8960B]">
                Deputado Federal
              </p>
              <h2 id="modal-jadyel-titulo" className="truncate text-[20px] font-extrabold tracking-tight text-[#1a1a1a]">
                Jadyel Alencar
              </h2>
              <p className="truncate text-[13px] text-[#6B7280]">
                {municipio}
                {candidato?.partido ? ` · ${candidato.partido}` : ''}
                {candidato?.numero ? ` · nº ${candidato.numero}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#717171] hover:bg-[#F4F4F2]"
            aria-label="Fechar comparação de votos"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#F7F7F5] px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a8a8a]">Votos em 2022</p>
            <p className="mt-1 text-[24px] font-extrabold tabular-nums leading-none text-[#1a1a1a]">
              {votos2022 == null ? '—' : formatarVotos(votos2022)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#FFF8D6] px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9A7A00]">Votos em 2026</p>
            <p className="mt-1 text-[24px] font-extrabold tabular-nums leading-none text-[#1a1a1a]">
              {formatarVotos(votos2026)}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          <BarraComparacao
            ano="2022"
            valor={votos2022}
            largura={votos2022 == null ? '0%' : `${Math.max(4, Math.round((votos2022 / maximo) * 100))}%`}
            tom="cinza"
          />
          <BarraComparacao
            ano="2026"
            valor={votos2026}
            largura={`${Math.max(4, Math.round((votos2026 / maximo) * 100))}%`}
            tom="amarelo"
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E6E6E1] px-3.5 py-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a8a8a]">Diferença</p>
            <p className="mt-1 text-[20px] font-extrabold tabular-nums leading-none text-[#1a1a1a]">
              {diferenca == null ? '—' : `${diferenca > 0 ? '+' : ''}${formatarVotos(diferenca)}`}
            </p>
            <p className="mt-1 text-[12px] text-[#6B7280]">votos em relação a 2022</p>
          </div>
          {variacao != null ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold',
                variacao >= 0 ? 'bg-[#EAF6D8] text-[#3F7A22]' : 'bg-[#F8E8E6] text-[#B42318]',
              )}
            >
              {variacao >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" aria-hidden />
              )}
              {variacao > 0 ? '+' : ''}
              {variacao}%
            </span>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function BarraComparacao({
  ano,
  valor,
  largura,
  tom,
}: {
  ano: string
  valor: number | null
  largura: string
  tom: 'cinza' | 'amarelo'
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 shrink-0 text-[12px] font-bold text-[#6B7280]">{ano}</span>
      <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#F0F0EC]">
        <span
          className={cn('block h-full rounded-full', tom === 'amarelo' ? 'bg-[#EBB402]' : 'bg-[#C9C9C2]')}
          style={{ width: largura }}
        />
      </span>
      <span className="w-[72px] shrink-0 text-right text-[13px] font-bold tabular-nums text-[#1a1a1a]">
        {valor == null ? '—' : formatarVotos(valor)}
      </span>
    </div>
  )
}

export function EtapaEleitoral({ municipio }: { municipio: string }) {
  const [payload, setPayload] = useState<ResultadoSecao2026Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [votos2022, setVotos2022] = useState<number | null>(null)
  const [votos2022Pronto, setVotos2022Pronto] = useState(false)
  const [modalAberto, setModalAberto] = useState(false)

  useEffect(() => {
    let cancelado = false
    setLoading(true)
    setErro(null)
    void fetchResultadoSecao2026()
      .then((data) => {
        if (!cancelado) setPayload(data)
      })
      .catch((e: unknown) => {
        if (!cancelado) setErro(e instanceof Error ? e.message : 'Erro ao carregar resultado eleitoral')
      })
      .finally(() => {
        if (!cancelado) setLoading(false)
      })
    return () => {
      cancelado = true
    }
  }, [])

  useEffect(() => {
    let cancelado = false
    setVotos2022Pronto(false)
    setModalAberto(false)
    void fetchJadyelFederal2022VotosPorMunicipioPI()
      .then((res) => {
        if (cancelado) return
        setVotos2022(res ? obterVotos2022JadyelMunicipio(res.mapaNormalizado, municipio) : null)
      })
      .catch(() => {
        if (!cancelado) setVotos2022(null)
      })
      .finally(() => {
        if (!cancelado) setVotos2022Pronto(true)
      })
    return () => {
      cancelado = true
    }
  }, [municipio])

  const payloadCidade = useMemo(
    () => (payload ? payloadDaCidade(payload, municipio) : null),
    [payload, municipio],
  )

  const jadyel = useMemo(
    () => (payloadCidade ? candidatoJadyel(payloadCidade.candidatos) : null),
    [payloadCidade],
  )

  useEffect(() => {
    if (!loading && payloadCidade && votos2022Pronto) setModalAberto(true)
  }, [loading, payloadCidade, votos2022Pronto])

  if (loading || !votos2022Pronto) {
    return <AvisoCarregando texto={`Carregando resultado eleitoral de ${municipio}…`} />
  }
  if (erro) return <p className="text-[13px] text-[#B3261E]">{erro}</p>
  if (!payloadCidade) {
    return (
      <p className="text-[13px] text-[#6B7280]">
        Não há resultado 2026 para {municipio}.
      </p>
    )
  }

  return (
    <div>
      <p className="mb-3 text-[13px] font-semibold text-[#1a1a1a]">{municipio}</p>
      <ResumoEstadual2026
        payload={payloadCidade}
        onAbrirCandidato={(indice) => {
          const candidato = payloadCidade.candidatos[indice]
          if (candidato && /jadyel/i.test(candidato.nome)) setModalAberto(true)
        }}
        onAbrirMunicipio={() => undefined}
        onAbrirTodosMunicipios={() => undefined}
        onAbrirTerritorio={() => undefined}
        ocultarIndicadoresEBusca
        maisVotadosPorPadrao
      />
      {modalAberto ? (
        <ModalJadyelCidade
          municipio={municipio}
          candidato={jadyel}
          votos2022={votos2022}
          votos2026={jadyel?.totalVotos ?? 0}
          onFechar={() => setModalAberto(false)}
        />
      ) : null}
    </div>
  )
}
