'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, X, Search } from 'lucide-react'
import { FotoCandidato } from '@/components/candidatos/foto-candidato'
import { TseRank } from '@/components/tse/tse-ui'
import { cn } from '@/lib/utils'
import {
  formatarVotos2026,
  type ResultadoSecao2026Candidato,
  type ResultadoSecao2026Payload,
} from '@/lib/resultado-secao-2026'
import { siglaSituacao2026 } from '@/lib/resultado-situacao-2026'
import { abreviarCargo, nomeProprio, normalizarTexto } from './tse-ui'

type CasaCargo = 'federal' | 'estadual' | 'governador' | 'senador' | 'presidente'

type CandidatoComIndice = {
  candidato: ResultadoSecao2026Candidato
  indice: number
  casa: CasaCargo | 'outro'
  ehEleito: boolean
  ehSegundoTurno: boolean
}

type GavetaFiltro =
  | { tipo: 'casa'; titulo: string; subtitulo: string; cargo: CasaCargo }
  | { tipo: 'partido'; titulo: string; subtitulo: string; partido: string }

function classificarCasa(cargo: string): CasaCargo | 'outro' {
  const c = cargo.trim().toLowerCase()
  if (c === 'deputado federal') return 'federal'
  if (c === 'deputado estadual') return 'estadual'
  if (c === 'governador') return 'governador'
  if (c === 'senador') return 'senador'
  if (c === 'presidente') return 'presidente'
  return 'outro'
}

function ehSituacaoSegundoTurno(situacao?: string): boolean {
  return /2\.?\s*[ºo°]?\s*turno/i.test(situacao ?? '')
}

type CorPartido = { bg: string; texto: string }

const CORES_PARTIDOS: Record<string, CorPartido> = {
  PT: { bg: '#C4122F', texto: '#FFFFFF' },
  MDB: { bg: '#009739', texto: '#FFFFFF' },
  PP: { bg: '#1B4D89', texto: '#FFFFFF' },
  PSD: { bg: '#00529B', texto: '#FFFFFF' },
  PL: { bg: '#16366B', texto: '#FFFFFF' },
  PSDB: { bg: '#005CA9', texto: '#FFFFFF' },
  REPUBLICANOS: { bg: '#EBB402', texto: '#FFFFFF' },
  REP: { bg: '#EBB402', texto: '#FFFFFF' },
  UNIAO: { bg: '#254AA5', texto: '#FFFFFF' },
  PDT: { bg: '#D71920', texto: '#FFFFFF' },
  PV: { bg: '#00873E', texto: '#FFFFFF' },
  PODE: { bg: '#2B9E47', texto: '#FFFFFF' },
  AVANTE: { bg: '#E85D04', texto: '#FFFFFF' },
  NOVO: { bg: '#EA580C', texto: '#FFFFFF' },
  PSOL: { bg: '#6A2C91', texto: '#FFFFFF' },
  MOBILIZA: { bg: '#C8102E', texto: '#FFFFFF' },
  CIDADANIA: { bg: '#D91E63', texto: '#FFFFFF' },
  REDE: { bg: '#00A859', texto: '#FFFFFF' },
  PCDOB: { bg: '#B71C1C', texto: '#FFFFFF' },
  UP: { bg: '#9E1B1B', texto: '#FFFFFF' },
  PCO: { bg: '#8B0000', texto: '#FFFFFF' },
  DC: { bg: '#0057A3', texto: '#FFFFFF' },
  DEMOCRATA: { bg: '#004F9F', texto: '#FFFFFF' },
  MISSAO: { bg: '#EAB308', texto: '#1F2937' },
  PSB: { bg: '#E30613', texto: '#FFFFFF' },
  SOLIDARIEDADE: { bg: '#EA580C', texto: '#FFFFFF' },
  PRD: { bg: '#1B365D', texto: '#FFFFFF' },
  AGIR: { bg: '#0284C7', texto: '#FFFFFF' },
}

const COR_PARTIDO_PADRAO: CorPartido = { bg: '#D4D4D0', texto: '#333333' }

function chavePartido(sigla: string): string {
  return sigla
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
}

function corDoPartido(sigla: string): CorPartido {
  return CORES_PARTIDOS[chavePartido(sigla)] ?? COR_PARTIDO_PADRAO
}

function siglaCurtaPartido(sigla: string): string {
  const chave = chavePartido(sigla)
  if (chave === 'REPUBLICANOS') return 'REP'
  if (chave.length <= 5) return chave
  return chave.slice(0, 3)
}

function IndicadorSituacaoMinimo({ situacao }: { situacao?: string }) {
  const s = siglaSituacao2026(situacao)
  return (
    <span
      title={situacao || undefined}
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-bold',
        s.tom === 'verde' && 'text-[var(--tse-olive)]',
        s.tom === 'amarelo' && 'text-[var(--tse-gold-text)]',
        s.tom === 'neutro' && 'text-[var(--tse-muted)]',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          s.tom === 'verde' && 'bg-[var(--tse-olive)]',
          s.tom === 'amarelo' && 'bg-[var(--tse-yellow)]',
          s.tom === 'neutro' && 'bg-[#C9C9C2]',
        )}
        aria-hidden
      />
      {s.sigla}
    </span>
  )
}

function LinhaCandidato({
  item,
  posicao,
  onAbrir,
}: {
  item: CandidatoComIndice
  posicao: number
  onAbrir: (indice: number) => void
}) {
  const sq = item.candidato.sequencialCandidato?.trim() ?? ''
  return (
    <button
      type="button"
      onClick={() => onAbrir(item.indice)}
      className="flex w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:bg-[#FAFAF8]"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <TseRank posicao={posicao} />
        {sq ? (
          <FotoCandidato
            ano="2026"
            sq={sq}
            cargo={item.candidato.cargo}
            situacao={item.candidato.situacao}
            alt={nomeProprio(item.candidato.nome)}
            className="h-8 w-8 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F0F0EC] text-[10px] font-bold text-[var(--tse-muted)]"
            aria-hidden
          >
            {nomeProprio(item.candidato.nome).slice(0, 1)}
          </span>
        )}
        <span className="min-w-0 truncate text-[12px]">
          <span className="font-semibold text-[var(--tse-text)]">{nomeProprio(item.candidato.nome)}</span>
          {item.candidato.partido ? (
            <span className="text-[var(--tse-muted)]"> · {item.candidato.partido}</span>
          ) : null}
        </span>
      </span>
      <span className="shrink-0 text-[12px] font-bold tabular-nums text-[var(--tse-text)]">
        {formatarVotos2026(item.candidato.totalVotos)}
      </span>
    </button>
  )
}

function CardCasa({
  titulo,
  itens,
  onAbrir,
  onVerTodos,
  cta,
}: {
  titulo: string
  itens: CandidatoComIndice[]
  onAbrir: (indice: number) => void
  onVerTodos: () => void
  cta: string
}) {
  return (
    <section className="flex flex-col rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-sm">
      <h3 className="text-[13px] font-bold text-[var(--tse-text)]">{titulo}</h3>
      <div className="mt-3 flex items-center justify-between border-b border-[#F0F0EC] pb-1.5 text-[10px] font-bold uppercase tracking-[0.04em] text-[var(--tse-muted)]">
        <span>Candidato / partido</span>
        <span>Votos</span>
      </div>
      {itens.length === 0 ? (
        <p className="mt-3 text-[12px] text-[var(--tse-muted)]">Sem candidatos neste cargo.</p>
      ) : (
        <ul className="mt-1 flex-1">
          {itens.map((item, idx) => (
            <li key={item.candidato.id}>
              <LinhaCandidato item={item} posicao={idx + 1} onAbrir={onAbrir} />
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onVerTodos}
        className="mt-3 inline-flex items-center gap-1 self-start text-[12px] font-semibold text-[var(--tse-olive)] transition-opacity hover:opacity-80"
      >
        {cta}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </button>
    </section>
  )
}

export function ResumoEstadual2026({
  payload,
  onAbrirCandidato,
}: {
  payload: ResultadoSecao2026Payload
  onAbrirCandidato: (indice: number) => void
  onAbrirMunicipio: (codigoMunicipio: string) => void
  onAbrirTodosMunicipios: () => void
  onAbrirTerritorio: () => void
}) {
  const [gaveta, setGaveta] = useState<GavetaFiltro | null>(null)
  const [somenteEleitosGaveta, setSomenteEleitosGaveta] = useState<boolean>(true)
  const [buscaGaveta, setBuscaGaveta] = useState<string>('')

  useEffect(() => {
    if (!gaveta) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGaveta(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [gaveta])

  const {
    federais,
    estaduais,
    governadores,
    senadores,
    presidentes,
    eleitosFederais,
    eleitosEstaduais,
    eleitosGovernadores,
    eleitosSenadores,
    destaquePresidentes,
    partidosResumo,
    todos,
  } = useMemo(() => {
    const lista: CandidatoComIndice[] = payload.candidatos
      .map((candidato, indice) => {
        const segundoTurno = ehSituacaoSegundoTurno(candidato.situacao)
        return {
          candidato,
          indice,
          casa: classificarCasa(candidato.cargo),
          ehEleito: siglaSituacao2026(candidato.situacao).sigla === 'E',
          ehSegundoTurno: segundoTurno,
        }
      })
      .sort((a, b) => b.candidato.totalVotos - a.candidato.totalVotos)

    const fed = lista.filter((item) => item.casa === 'federal')
    const est = lista.filter((item) => item.casa === 'estadual')
    const gov = lista.filter((item) => item.casa === 'governador')
    const sen = lista.filter((item) => item.casa === 'senador')
    const pre = lista.filter((item) => item.casa === 'presidente')

    const porPartido = new Map<
      string,
      { partido: string; eleitos: number; federais: number; estaduais: number; votos: number; candidatos: number }
    >()
    for (const item of lista) {
      if (item.casa !== 'federal' && item.casa !== 'estadual') continue
      const sigla = (item.candidato.partido || 'SEM PARTIDO').trim().toUpperCase()
      const atual = porPartido.get(sigla) ?? {
        partido: sigla,
        eleitos: 0,
        federais: 0,
        estaduais: 0,
        votos: 0,
        candidatos: 0,
      }
      atual.candidatos += 1
      atual.votos += item.candidato.totalVotos
      if (item.ehEleito) {
        atual.eleitos += 1
        if (item.casa === 'federal') atual.federais += 1
        else atual.estaduais += 1
      }
      porPartido.set(sigla, atual)
    }

    return {
      federais: fed,
      estaduais: est,
      governadores: gov,
      senadores: sen,
      presidentes: pre,
      eleitosFederais: fed.filter((item) => item.ehEleito),
      eleitosEstaduais: est.filter((item) => item.ehEleito),
      eleitosGovernadores: gov.filter((item) => item.ehEleito),
      eleitosSenadores: sen.filter((item) => item.ehEleito),
      destaquePresidentes: pre.filter((item) => item.ehSegundoTurno || item.ehEleito),
      partidosResumo: Array.from(porPartido.values())
        .filter((p) => p.eleitos > 0)
        .sort((a, b) => b.eleitos - a.eleitos || b.votos - a.votos || a.partido.localeCompare(b.partido, 'pt-BR')),
      todos: lista,
    }
  }, [payload.candidatos])

  const listaPorCasa = (cargo: CasaCargo): CandidatoComIndice[] => {
    if (cargo === 'federal') return federais
    if (cargo === 'estadual') return estaduais
    if (cargo === 'governador') return governadores
    if (cargo === 'senador') return senadores
    return presidentes
  }

  const itensGaveta = useMemo(() => {
    if (!gaveta) return []
    const base =
      gaveta.tipo === 'casa'
        ? listaPorCasa(gaveta.cargo)
        : todos.filter(
            (item) =>
              (item.casa === 'federal' || item.casa === 'estadual') &&
              (item.candidato.partido || 'SEM PARTIDO').trim().toUpperCase() === gaveta.partido,
          )
    const filtradoSituacao = !somenteEleitosGaveta
      ? base
      : gaveta.tipo === 'casa' && gaveta.cargo === 'presidente'
        ? base.filter((item) => item.ehSegundoTurno || item.ehEleito)
        : base.filter((item) => item.ehEleito)
    const q = normalizarTexto(buscaGaveta)
    if (!q) return filtradoSituacao
    return filtradoSituacao.filter(
      (item) =>
        normalizarTexto(item.candidato.nome).includes(q) ||
        normalizarTexto(item.candidato.partido ?? '').includes(q) ||
        normalizarTexto(item.candidato.numero).includes(q),
    )
  }, [gaveta, federais, estaduais, governadores, senadores, presidentes, todos, somenteEleitosGaveta, buscaGaveta])

  const abrirGaveta = (filtro: GavetaFiltro, apenasEleitos = true) => {
    setGaveta(filtro)
    setSomenteEleitosGaveta(apenasEleitos)
    setBuscaGaveta('')
  }

  const maxEleitosPartido = Math.max(1, ...partidosResumo.map((p) => p.eleitos))

  const kpis = [
    { label: 'Candidatos', valor: formatarVotos2026(payload.candidatos.length) },
    { label: 'Municípios', valor: formatarVotos2026(payload.meta.totalMunicipios) },
    { label: 'Seções eleitorais', valor: formatarVotos2026(payload.meta.totalSecoes) },
    { label: 'Bancada federal', valor: String(eleitosFederais.length) },
    { label: 'Assembleia (ALEPI)', valor: String(eleitosEstaduais.length) },
    { label: 'Senadores', valor: String(eleitosSenadores.length) },
  ]

  return (
    <div className="space-y-4">
      {/* Faixa KPI compacta */}
      <section className="overflow-hidden rounded-[10px] border border-[#EAEAE5] bg-white shadow-sm">
        <div className="grid grid-cols-2 divide-x divide-y divide-[#F0F0EC] sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="px-4 py-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.04em] text-[var(--tse-muted)]">{kpi.label}</p>
              <p className="mt-1 text-[22px] font-extrabold leading-none tabular-nums text-[var(--tse-text)]">
                {kpi.valor}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Majoritários */}
      <div className="grid gap-4 lg:grid-cols-3">
        <CardCasa
          titulo="Presidência"
          itens={(destaquePresidentes.length > 0 ? destaquePresidentes : presidentes).slice(0, 5)}
          onAbrir={onAbrirCandidato}
          cta="Consultar resultado completo"
          onVerTodos={() =>
            abrirGaveta(
              {
                tipo: 'casa',
                titulo: 'Presidente · votos no Piauí 2026',
                subtitulo: `${destaquePresidentes.length || presidentes.length} em destaque · ${presidentes.length} candidatos`,
                cargo: 'presidente',
              },
              destaquePresidentes.length > 0,
            )
          }
        />
        <CardCasa
          titulo="Governo estadual"
          itens={governadores.slice(0, 2)}
          onAbrir={onAbrirCandidato}
          cta="Consultar resultado completo"
          onVerTodos={() =>
            abrirGaveta(
              {
                tipo: 'casa',
                titulo: 'Governador · Piauí 2026',
                subtitulo: `${eleitosGovernadores.length} eleito · ${governadores.length} candidatos`,
                cargo: 'governador',
              },
              false,
            )
          }
        />
        <CardCasa
          titulo="Senado Federal"
          itens={(eleitosSenadores.length > 0 ? eleitosSenadores : senadores).slice(0, 5)}
          onAbrir={onAbrirCandidato}
          cta="Consultar resultado completo"
          onVerTodos={() =>
            abrirGaveta(
              {
                tipo: 'casa',
                titulo: 'Senadores · Piauí 2026',
                subtitulo: `${eleitosSenadores.length} eleitos · ${senadores.length} candidatos`,
                cargo: 'senador',
              },
              true,
            )
          }
        />
      </div>

      {/* Legislativos + composição */}
      <div className="grid gap-4 lg:grid-cols-3">
        <CardCasa
          titulo="Câmara Federal"
          itens={eleitosFederais.slice(0, 5)}
          onAbrir={onAbrirCandidato}
          cta="Ver bancada federal"
          onVerTodos={() =>
            abrirGaveta(
              {
                tipo: 'casa',
                titulo: 'Deputados Federais · Piauí 2026',
                subtitulo: `${eleitosFederais.length} eleitos · ${federais.length} candidatos`,
                cargo: 'federal',
              },
              true,
            )
          }
        />
        <CardCasa
          titulo="Assembleia Legislativa"
          itens={eleitosEstaduais.slice(0, 5)}
          onAbrir={onAbrirCandidato}
          cta="Ver bancada da ALEPI"
          onVerTodos={() =>
            abrirGaveta(
              {
                tipo: 'casa',
                titulo: 'Deputados Estaduais · ALEPI 2026',
                subtitulo: `${eleitosEstaduais.length} eleitos · ${estaduais.length} candidatos`,
                cargo: 'estadual',
              },
              true,
            )
          }
        />

        <section className="flex flex-col rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-sm">
          <h3 className="text-[13px] font-bold text-[var(--tse-text)]">
            Composição partidária
          </h3>
          <p className="mt-0.5 text-[11px] text-[var(--tse-muted)]">Câmara Federal + ALEPI</p>

          <ul className="mt-4 flex-1 space-y-2.5">
            {partidosResumo.slice(0, 8).map((p) => {
              const cor = corDoPartido(p.partido)
              const largura = Math.max(8, Math.round((p.eleitos / maxEleitosPartido) * 100))
              return (
                <li key={p.partido}>
                  <button
                    type="button"
                    onClick={() =>
                      abrirGaveta(
                        {
                          tipo: 'partido',
                          titulo: `${p.partido} · Piauí 2026`,
                          subtitulo: `${p.eleitos} eleito(s) (${p.federais} fed. · ${p.estaduais} est.)`,
                          partido: p.partido,
                        },
                        true,
                      )
                    }
                    className="flex w-full items-center gap-2.5 text-left transition-opacity hover:opacity-80"
                  >
                    <span
                      className="flex h-6 w-10 shrink-0 items-center justify-center rounded text-[9px] font-extrabold"
                      style={{ backgroundColor: cor.bg, color: cor.texto }}
                    >
                      {siglaCurtaPartido(p.partido)}
                    </span>
                    <span className="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[#F0F0EC]">
                      <span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{ width: `${largura}%`, backgroundColor: cor.bg }}
                      />
                    </span>
                    <span className="w-5 shrink-0 text-right text-[12px] font-bold tabular-nums text-[var(--tse-text)]">
                      {p.eleitos}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      {gaveta ? (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={gaveta.titulo}
        >
          <div
            className="fixed inset-0 bg-black/20 backdrop-blur-[1px]"
            onClick={() => setGaveta(null)}
            aria-hidden
          />
          <aside className="relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-[#E5E5DF] bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#EAEAE5] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-[15px] font-bold text-[var(--tse-text)]">{gaveta.titulo}</h3>
                <p className="truncate text-[11px] text-[var(--tse-muted)]">{gaveta.subtitulo}</p>
              </div>
              <button
                type="button"
                onClick={() => setGaveta(null)}
                aria-label="Fechar painel lateral"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--tse-muted)] transition-colors hover:bg-[#F4F4F0] hover:text-[var(--tse-text)]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-[#F2F2EE] bg-[#FAFAF8] px-5 py-2.5">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tse-muted)]"
                  aria-hidden
                />
                <input
                  type="search"
                  value={buscaGaveta}
                  onChange={(e) => setBuscaGaveta(e.target.value)}
                  placeholder="Filtrar por nome ou partido…"
                  className="w-full rounded-lg border border-[#E5E5DF] bg-white py-1.5 pl-8 pr-3 text-[12px] outline-none focus:border-[var(--tse-olive)]"
                />
              </div>
              <div className="flex rounded-lg border border-[#E5E5DF] bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setSomenteEleitosGaveta(true)}
                  className={cn(
                    'rounded-md px-2.5 py-1 transition-colors',
                    somenteEleitosGaveta
                      ? 'bg-[var(--tse-olive)] text-white'
                      : 'text-[var(--tse-muted)] hover:text-[var(--tse-text)]',
                  )}
                >
                  {gaveta.tipo === 'casa' && gaveta.cargo === 'presidente' ? '2º turno' : 'Eleitos'}
                </button>
                <button
                  type="button"
                  onClick={() => setSomenteEleitosGaveta(false)}
                  className={cn(
                    'rounded-md px-2.5 py-1 transition-colors',
                    !somenteEleitosGaveta
                      ? 'bg-[var(--tse-olive)] text-white'
                      : 'text-[var(--tse-muted)] hover:text-[var(--tse-text)]',
                  )}
                >
                  Todos
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-2">
              {itensGaveta.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[var(--tse-muted)]">
                  Nenhum candidato encontrado com esse filtro.
                </p>
              ) : (
                <ul className="divide-y divide-[#F2F2EE]">
                  {itensGaveta.map((item, idx) => {
                    const sq = item.candidato.sequencialCandidato?.trim() ?? ''
                    return (
                    <li key={item.candidato.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setGaveta(null)
                          onAbrirCandidato(item.indice)
                        }}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-[12px] transition-colors hover:bg-[#FAFAF8]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TseRank posicao={idx + 1} />
                          {sq ? (
                            <FotoCandidato
                              ano="2026"
                              sq={sq}
                              cargo={item.candidato.cargo}
                              situacao={item.candidato.situacao}
                              alt={nomeProprio(item.candidato.nome)}
                              className="h-8 w-8 shrink-0 rounded-full object-cover"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[var(--tse-text)]">
                              {nomeProprio(item.candidato.nome)}
                              {item.candidato.partido ? (
                                <span className="font-semibold text-[var(--tse-muted)]">
                                  {' '}
                                  · {item.candidato.partido}
                                </span>
                              ) : null}
                            </p>
                            <p className="truncate text-[11px] text-[var(--tse-muted)]">
                              {abreviarCargo(item.candidato.cargo)} · nº {item.candidato.numero}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-bold tabular-nums text-[var(--tse-text)]">
                            {formatarVotos2026(item.candidato.totalVotos)}
                          </span>
                          <IndicadorSituacaoMinimo situacao={item.candidato.situacao} />
                        </div>
                      </button>
                    </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  )
}
