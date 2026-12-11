'use client'

import { useEffect, useMemo, useState, type ComponentType, type SVGProps } from 'react'
import {
  ArrowRight,
  Building2,
  Landmark,
  MapPin,
  Search,
  Users,
  UsersRound,
  Vote,
  X,
} from 'lucide-react'
import { FotoCandidato } from '@/components/candidatos/foto-candidato'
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

type PartidoResumo = {
  partido: string
  eleitos: number
  federais: number
  estaduais: number
  votos: number
  candidatos: number
}

type GavetaFiltro =
  | { tipo: 'casa'; titulo: string; subtitulo: string; cargo: CasaCargo }
  | { tipo: 'partido'; titulo: string; subtitulo: string; partido: string }
  | { tipo: 'partidos'; titulo: string; subtitulo: string }

type IconeLucide = ComponentType<SVGProps<SVGSVGElement>>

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

const CORES_PARTIDOS: Record<string, string> = {
  PT: '#C4122F',
  MDB: '#009739',
  PP: '#1B4D89',
  PSD: '#00529B',
  PL: '#16366B',
  PSDB: '#005CA9',
  REPUBLICANOS: '#EBB402',
  REP: '#EBB402',
  UNIAO: '#254AA5',
  PDT: '#D71920',
  PV: '#00873E',
  PODE: '#2B9E47',
  AVANTE: '#E85D04',
  NOVO: '#EA580C',
  PSOL: '#6A2C91',
  MOBILIZA: '#C8102E',
  CIDADANIA: '#D91E63',
  REDE: '#00A859',
  PCDOB: '#B71C1C',
  UP: '#9E1B1B',
  PCO: '#8B0000',
  DC: '#0057A3',
  DEMOCRATA: '#004F9F',
  MISSAO: '#EAB308',
  PSB: '#E30613',
  SOLIDARIEDADE: '#EA580C',
  PRD: '#1B365D',
  AGIR: '#0284C7',
}

const COR_PARTIDO_PADRAO = '#9CA3AF'

function chavePartido(sigla: string): string {
  return sigla
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
}

function corDoPartido(sigla: string): string {
  return CORES_PARTIDOS[chavePartido(sigla)] ?? COR_PARTIDO_PADRAO
}

function corPartidoSuave(sigla: string): string {
  return `color-mix(in srgb, ${corDoPartido(sigla)} 72%, #9CA3AF)`
}

function siglaCurtaPartido(sigla: string): string {
  const chave = chavePartido(sigla)
  if (chave === 'REPUBLICANOS') return 'REP'
  if (chave.length <= 5) return chave
  return chave.slice(0, 3)
}

function totalVotosLista(itens: CandidatoComIndice[]): number {
  return itens.reduce((acc, item) => acc + item.candidato.totalVotos, 0)
}

function ResumoRank({ posicao }: { posicao: number }) {
  return (
    <span className={cn('rx-rank', posicao === 1 && 'rx-rank--first')} aria-label={`Posição ${posicao}`}>
      {String(posicao).padStart(2, '0')}
    </span>
  )
}

function IndicadorSituacaoMinimo({ situacao }: { situacao?: string }) {
  const s = siglaSituacao2026(situacao)
  return (
    <span
      title={situacao || undefined}
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-semibold',
        s.tom === 'verde' && 'text-[#1F7A4D]',
        s.tom === 'amarelo' && 'text-[#9A7A00]',
        s.tom === 'neutro' && 'text-[var(--rx-muted,#717780)]',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          s.tom === 'verde' && 'bg-[#1F7A4D]',
          s.tom === 'amarelo' && 'bg-[#F5C400]',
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
  const nome = nomeProprio(item.candidato.nome)
  const partido = item.candidato.partido?.trim() ?? ''

  return (
    <button type="button" onClick={() => onAbrir(item.indice)} className="rx-row" title={nome}>
      <ResumoRank posicao={posicao} />
      <span className="rx-cand">
        {sq ? (
          <FotoCandidato
            ano="2026"
            sq={sq}
            cargo={item.candidato.cargo}
            situacao={item.candidato.situacao}
            alt={nome}
            className="rx-cand__foto"
          />
        ) : null}
        <span className="min-w-0 truncate">
          <span className="rx-cand__nome">{nome}</span>
          {partido ? <span className="rx-cand__partido"> · {partido}</span> : null}
        </span>
      </span>
      <span className="rx-votos">{formatarVotos2026(item.candidato.totalVotos)}</span>
    </button>
  )
}

function CardCasa({
  titulo,
  meta,
  itens,
  onAbrir,
  onVerTodos,
  cta,
}: {
  titulo: string
  meta: string
  itens: CandidatoComIndice[]
  onAbrir: (indice: number) => void
  onVerTodos: () => void
  cta: string
}) {
  return (
    <section className="rx-card">
      <div className="rx-card__head">
        <div className="min-w-0">
          <h3 className="rx-card__title">
            <span className="rx-card__mark" aria-hidden />
            {titulo}
          </h3>
          {meta ? <p className="rx-card__meta">{meta}</p> : null}
        </div>
      </div>

      <div className="rx-thead">
        <span>Pos.</span>
        <span>Candidato e partido</span>
        <span>Votos</span>
      </div>

      {itens.length === 0 ? (
        <p className="mt-3 text-[12px] text-[var(--rx-muted,#717780)]">Sem candidatos neste cargo.</p>
      ) : (
        <ul className="mt-0.5 flex-1">
          {itens.map((item, idx) => (
            <li key={item.candidato.id}>
              <LinhaCandidato item={item} posicao={idx + 1} onAbrir={onAbrir} />
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={onVerTodos} className="rx-cta mt-3">
        {cta}
        <ArrowRight aria-hidden />
      </button>
    </section>
  )
}

export function ResumoEstadual2026({
  payload,
  onAbrirCandidato,
  onAbrirMunicipio,
  onAbrirTodosMunicipios,
  onAbrirTerritorio,
  ocultarIndicadoresEBusca = false,
  maisVotadosPorPadrao = false,
}: {
  payload: ResultadoSecao2026Payload
  onAbrirCandidato: (indice: number) => void
  onAbrirMunicipio: (codigoMunicipio: string) => void
  onAbrirTodosMunicipios: () => void
  onAbrirTerritorio: () => void
  /** No fluxo de atendimento, os indicadores e a busca estadual não entram. */
  ocultarIndicadoresEBusca?: boolean
  /** Na aba eleitoral, lista os mais votados mesmo quando não foram eleitos. */
  maisVotadosPorPadrao?: boolean
}) {
  const [busca, setBusca] = useState<string>('')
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

    const porPartido = new Map<string, PartidoResumo>()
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
      partidosResumo: Array.from(porPartido.values()).sort(
        (a, b) => b.eleitos - a.eleitos || b.votos - a.votos || a.partido.localeCompare(b.partido, 'pt-BR'),
      ),
      todos: lista,
    }
  }, [payload.candidatos])

  const resultadosBusca = useMemo(() => {
    const q = normalizarTexto(busca)
    if (q.length < 2) return null
    const candidatos = todos
      .filter((item) => {
        const nome = normalizarTexto(item.candidato.nome)
        const partido = normalizarTexto(item.candidato.partido ?? '')
        const numero = normalizarTexto(item.candidato.numero)
        return nome.includes(q) || partido.includes(q) || numero.includes(q)
      })
      .slice(0, 6)
    const municipios = payload.municipios
      .filter((m) => normalizarTexto(m.nome).includes(q))
      .slice(0, 5)
    return { candidatos, municipios }
  }, [busca, todos, payload.municipios])

  const listaPorCasa = (cargo: CasaCargo): CandidatoComIndice[] => {
    if (cargo === 'federal') return federais
    if (cargo === 'estadual') return estaduais
    if (cargo === 'governador') return governadores
    if (cargo === 'senador') return senadores
    return presidentes
  }

  const itensGaveta = useMemo(() => {
    if (!gaveta || gaveta.tipo === 'partidos') return []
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

  const partidosGaveta = useMemo(() => {
    if (!gaveta || gaveta.tipo !== 'partidos') return []
    const q = normalizarTexto(buscaGaveta)
    if (!q) return partidosResumo
    return partidosResumo.filter((p) => normalizarTexto(p.partido).includes(q))
  }, [gaveta, partidosResumo, buscaGaveta])

  const abrirGaveta = (filtro: GavetaFiltro, apenasEleitos = true) => {
    setGaveta(filtro)
    setSomenteEleitosGaveta(apenasEleitos)
    setBuscaGaveta('')
  }

  const maxEleitosPartido = Math.max(1, ...partidosResumo.map((p) => p.eleitos))
  const totalCadeiras = partidosResumo.reduce((acc, p) => acc + p.eleitos, 0)
  const partidosComEleitos = partidosResumo.filter((p) => p.eleitos > 0).length

  const kpis: { label: string; valor: string; Icone: IconeLucide }[] = [
    { label: 'Candidatos', valor: formatarVotos2026(payload.candidatos.length), Icone: UsersRound },
    { label: 'Municípios', valor: formatarVotos2026(payload.meta.totalMunicipios), Icone: MapPin },
    { label: 'Seções eleitorais', valor: formatarVotos2026(payload.meta.totalSecoes), Icone: Vote },
    { label: 'Bancada federal', valor: String(eleitosFederais.length), Icone: Landmark },
    { label: 'Assembleia (ALEPI)', valor: String(eleitosEstaduais.length), Icone: Building2 },
    { label: 'Senadores', valor: String(eleitosSenadores.length), Icone: Users },
  ]

  const partidosLista = partidosResumo.slice(0, 10)

  const metaPresidencia = (() => {
    const segundo = destaquePresidentes.filter((i) => i.ehSegundoTurno).length
    const votos = totalVotosLista(presidentes)
    if (segundo > 0) {
      return `${segundo} no 2º turno · ${presidentes.length} candidatos · ${formatarVotos2026(votos)} votos`
    }
    return `${presidentes.length} candidatos · ${formatarVotos2026(votos)} votos`
  })()

  const metaGoverno = (() => {
    const votos = totalVotosLista(governadores)
    const segundo = governadores.filter((i) => i.ehSegundoTurno).length
    if (eleitosGovernadores.length > 0) {
      return `${eleitosGovernadores.length} eleito · ${governadores.length} candidatos · ${formatarVotos2026(votos)} votos`
    }
    if (segundo > 0) {
      return `${segundo} no 2º turno · ${governadores.length} candidatos · ${formatarVotos2026(votos)} votos`
    }
    return `${governadores.length} candidatos · ${formatarVotos2026(votos)} votos`
  })()

  const metaSenado = `${eleitosSenadores.length} eleitos · ${senadores.length} candidatos · ${formatarVotos2026(totalVotosLista(senadores))} votos`
  const metaFederal = `${eleitosFederais.length} eleitos · ${federais.length} candidatos · ${formatarVotos2026(totalVotosLista(federais))} votos`
  const metaEstadual = `${eleitosEstaduais.length} eleitos · ${estaduais.length} candidatos · ${formatarVotos2026(totalVotosLista(estaduais))} votos`

  return (
    <div data-tse-escopo="" data-resumo-exec="" className="space-y-3.5">
      {ocultarIndicadoresEBusca ? null : (
      <section className="rx-kpis" aria-label="Indicadores estaduais">
        {kpis.map(({ label, valor, Icone }) => (
          <div key={label} className="rx-kpi">
            <span className="rx-kpi__icon" aria-hidden>
              <Icone />
            </span>
            <div className="min-w-0">
              <p className="rx-kpi__label">{label}</p>
              <p className="rx-kpi__value rx-nums">{valor}</p>
            </div>
          </div>
        ))}
      </section>
      )}

      {ocultarIndicadoresEBusca ? null : (
      <div className="rx-toolbar">
        <div className="rx-search">
          <Search className="rx-search__icon" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar candidato, partido, número ou município…"
            aria-label="Buscar candidato, partido, número ou município"
          />
          {resultadosBusca ? (
            <div className="rx-search__panel" role="listbox" aria-label="Resultados da busca">
              {resultadosBusca.candidatos.length === 0 && resultadosBusca.municipios.length === 0 ? (
                <p className="px-4 py-3 text-[12px] text-[var(--rx-muted,#717780)]">
                  Nenhum candidato ou município encontrado para &ldquo;{busca}&rdquo;.
                </p>
              ) : (
                <div className="divide-y divide-[var(--rx-divider,#EBEDF0)]">
                  {resultadosBusca.candidatos.length > 0 ? (
                    <div className="py-1.5">
                      <p className="px-3.5 py-1 text-[10px] font-medium tracking-[0.05em] text-[var(--rx-muted,#717780)]">
                        Candidatos
                      </p>
                      {resultadosBusca.candidatos.map((item) => (
                        <button
                          key={item.candidato.id}
                          type="button"
                          onClick={() => {
                            setBusca('')
                            onAbrirCandidato(item.indice)
                          }}
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[12.5px] transition-colors hover:bg-[#F7F8FA]"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-[var(--rx-text,#202328)]">
                              {nomeProprio(item.candidato.nome)}
                            </span>
                            <span className="ml-2 text-[11px] text-[var(--rx-muted,#717780)]">
                              {abreviarCargo(item.candidato.cargo)}
                              {item.candidato.partido ? ` · ${item.candidato.partido}` : ''}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <span className="font-semibold tabular-nums text-[var(--rx-text,#202328)]">
                              {formatarVotos2026(item.candidato.totalVotos)}
                            </span>
                            <IndicadorSituacaoMinimo situacao={item.candidato.situacao} />
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {resultadosBusca.municipios.length > 0 ? (
                    <div className="py-1.5">
                      <p className="px-3.5 py-1 text-[10px] font-medium tracking-[0.05em] text-[var(--rx-muted,#717780)]">
                        Municípios
                      </p>
                      {resultadosBusca.municipios.map((m) => (
                        <button
                          key={m.codigo}
                          type="button"
                          onClick={() => {
                            setBusca('')
                            onAbrirMunicipio(m.codigo)
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[12.5px] transition-colors hover:bg-[#F7F8FA]"
                        >
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--rx-text,#202328)]">
                            <MapPin className="h-3.5 w-3.5 text-[#9A7A00]" aria-hidden />
                            {nomeProprio(m.nome)}
                          </span>
                          <span className="text-[11px] text-[var(--rx-muted,#717780)]">Ver locais →</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}
        </div>

        <button type="button" onClick={onAbrirTodosMunicipios} className="rx-chip">
          <MapPin aria-hidden />
          Resultado por município
        </button>
        <button type="button" onClick={onAbrirTerritorio} className="rx-chip">
          Explorar território
          <ArrowRight aria-hidden />
        </button>
      </div>
      )}

      <div className="rx-grid">
        <CardCasa
          titulo="Presidência"
          meta={metaPresidencia}
          itens={(maisVotadosPorPadrao
            ? presidentes
            : destaquePresidentes.length > 0
              ? destaquePresidentes
              : presidentes
          ).slice(0, 5)}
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
              maisVotadosPorPadrao ? false : destaquePresidentes.length > 0,
            )
          }
        />
        <CardCasa
          titulo="Governo estadual"
          meta={metaGoverno}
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
          meta={metaSenado}
          itens={(maisVotadosPorPadrao
            ? senadores
            : eleitosSenadores.length > 0
              ? eleitosSenadores
              : senadores
          ).slice(0, 5)}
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
              !maisVotadosPorPadrao,
            )
          }
        />
      </div>

      <div className="rx-grid">
        <CardCasa
          titulo="Câmara Federal"
          meta={metaFederal}
          itens={(maisVotadosPorPadrao ? federais : eleitosFederais).slice(0, 10)}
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
              !maisVotadosPorPadrao,
            )
          }
        />
        <CardCasa
          titulo="Assembleia Legislativa"
          meta={metaEstadual}
          itens={(maisVotadosPorPadrao ? estaduais : eleitosEstaduais).slice(0, 10)}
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
              !maisVotadosPorPadrao,
            )
          }
        />

        <section className="rx-card">
          <h3 className="rx-card__title">
            <span className="rx-card__mark" aria-hidden />
            Composição partidária
          </h3>
          <p className="rx-party-sub">
            Câmara Federal + ALEPI
            {totalCadeiras > 0 ? ` · ${totalCadeiras} cadeiras · ${partidosComEleitos} partidos com eleitos` : null}
          </p>

          <ul className="mt-3 flex-1 space-y-0.5">
            {partidosLista.map((p) => {
              const cor = corPartidoSuave(p.partido)
              const largura = p.eleitos > 0 ? Math.max(6, Math.round((p.eleitos / maxEleitosPartido) * 100)) : 0
              return (
                <li key={p.partido}>
                  <button
                    type="button"
                    onClick={() =>
                      abrirGaveta(
                        {
                          tipo: 'partido',
                          titulo: `${p.partido} · Piauí 2026`,
                          subtitulo: `${p.eleitos} eleito(s) (${p.federais} fed. · ${p.estaduais} est.) · ${p.candidatos} candidatos`,
                          partido: p.partido,
                        },
                        p.eleitos > 0,
                      )
                    }
                    className="rx-party"
                    title={`${p.partido}: ${p.eleitos} eleitos · ${p.candidatos} candidatos`}
                  >
                    <span className="rx-party__sigla">
                      <span className="rx-party__dot" style={{ backgroundColor: cor }} aria-hidden />
                      {siglaCurtaPartido(p.partido)}
                    </span>
                    <span className="rx-party__track">
                      <span className="rx-party__fill" style={{ width: `${largura}%`, backgroundColor: cor }} />
                    </span>
                    <span className="rx-party__val">{p.eleitos}</span>
                  </button>
                </li>
              )
            })}
          </ul>

          <button
            type="button"
            onClick={() =>
              abrirGaveta(
                {
                  tipo: 'partidos',
                  titulo: 'Partidos · Câmara + ALEPI',
                  subtitulo: `${partidosResumo.length} siglas · ${totalCadeiras} cadeiras · inclui partidos sem eleitos`,
                },
                false,
              )
            }
            className="rx-cta mt-2"
          >
            Consultar todos os partidos
            <ArrowRight aria-hidden />
          </button>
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
          <aside className="relative z-10 flex h-full w-full max-w-[540px] flex-col border-l border-[var(--rx-border,#E2E5E9)] bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--rx-border,#E2E5E9)] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-[15px] font-bold text-[var(--rx-text,#202328)]">{gaveta.titulo}</h3>
                <p className="truncate text-[11px] text-[var(--rx-muted,#717780)]">{gaveta.subtitulo}</p>
              </div>
              <button
                type="button"
                onClick={() => setGaveta(null)}
                aria-label="Fechar painel lateral"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--rx-muted,#717780)] transition-colors hover:bg-[#F4F5F7] hover:text-[var(--rx-text,#202328)]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--rx-divider,#EBEDF0)] bg-[#FAFBFC] px-5 py-2.5">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--rx-muted,#717780)]"
                  aria-hidden
                />
                <input
                  type="search"
                  value={buscaGaveta}
                  onChange={(e) => setBuscaGaveta(e.target.value)}
                  placeholder={
                    gaveta.tipo === 'partidos' ? 'Filtrar partido…' : 'Filtrar por nome, partido ou número…'
                  }
                  className="rx-drawer-input w-full rounded-lg border border-[var(--rx-border,#E2E5E9)] bg-white py-1.5 pl-8 pr-3 text-[12px] outline-none"
                />
              </div>
              {gaveta.tipo !== 'partidos' ? (
                <div className="flex rounded-lg border border-[var(--rx-border,#E2E5E9)] bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSomenteEleitosGaveta(true)}
                    className={cn(
                      'rounded-md px-2.5 py-1 transition-colors',
                      somenteEleitosGaveta
                        ? 'rx-drawer-toggle--on'
                        : 'text-[var(--rx-muted,#717780)] hover:text-[var(--rx-text,#202328)]',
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
                        ? 'rx-drawer-toggle--on'
                        : 'text-[var(--rx-muted,#717780)] hover:text-[var(--rx-text,#202328)]',
                    )}
                  >
                    Todos
                  </button>
                </div>
              ) : null}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-2">
              {gaveta.tipo === 'partidos' ? (
                partidosGaveta.length === 0 ? (
                  <p className="py-8 text-center text-[12px] text-[var(--rx-muted,#717780)]">
                    Nenhum partido encontrado com esse filtro.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--rx-divider,#EBEDF0)]">
                    {partidosGaveta.map((p) => (
                      <li key={p.partido}>
                        <button
                          type="button"
                          onClick={() =>
                            abrirGaveta(
                              {
                                tipo: 'partido',
                                titulo: `${p.partido} · Piauí 2026`,
                                subtitulo: `${p.eleitos} eleito(s) · ${p.candidatos} candidatos`,
                                partido: p.partido,
                              },
                              p.eleitos > 0,
                            )
                          }
                          className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-[12.5px] transition-colors hover:bg-[#F7F8FA]"
                        >
                          <span className="inline-flex items-center gap-2 font-semibold text-[var(--rx-text,#202328)]">
                            <span
                              className="h-2 w-2 rounded-[2px]"
                              style={{ backgroundColor: corPartidoSuave(p.partido) }}
                              aria-hidden
                            />
                            {p.partido}
                          </span>
                          <span className="text-[11px] text-[var(--rx-muted,#717780)]">
                            {p.eleitos} eleitos · {p.candidatos} cand.
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              ) : itensGaveta.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[var(--rx-muted,#717780)]">
                  Nenhum candidato encontrado com esse filtro.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--rx-divider,#EBEDF0)]">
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
                          className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-[12.5px] transition-colors hover:bg-[#F7F8FA]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ResumoRank posicao={idx + 1} />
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
                              <p className="truncate font-semibold text-[var(--rx-text,#202328)]">
                                {nomeProprio(item.candidato.nome)}
                                {item.candidato.partido ? (
                                  <span className="font-normal text-[var(--rx-muted,#717780)]">
                                    {' '}
                                    · {item.candidato.partido}
                                  </span>
                                ) : null}
                              </p>
                              <p className="truncate text-[11px] text-[var(--rx-muted,#717780)]">
                                {abreviarCargo(item.candidato.cargo)} · nº {item.candidato.numero}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-bold tabular-nums text-[var(--rx-text,#202328)]">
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
