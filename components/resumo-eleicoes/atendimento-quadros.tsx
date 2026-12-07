'use client'

import { type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Coins,
  Info,
  Target,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Vote,
  type LucideIcon,
} from 'lucide-react'
import { FotoCandidato } from '@/components/candidatos/foto-candidato'
import { tseLinkAcaoClass } from '@/components/tse/tse-ui'
import {
  parseVotosEleicao,
  siglaSituacao,
  type AnoVotacaoPartido,
  type EstreanteCandidato,
  type MovimentoCandidato,
  type MovimentosCandidatos,
  type ParticipacaoCandidato,
  type ResultadoEleicao,
} from '@/lib/resumo-eleicoes-dados'
import { cn } from '@/lib/utils'

const fmt = (n: number): string => n.toLocaleString('pt-BR')

/* Dados Gerais (faixas 2 e 3 do cabeçalho executivo horizontal) */

const fmtPct = (n: number): string => `${n.toFixed(1).replace('.', ',')}%`

function CelulaIndicador({
  icone: Icone,
  rotulo,
  valor,
  unidade,
  selo,
  lateral,
  children,
}: {
  icone: LucideIcon
  rotulo: string
  valor: string
  /** Complemento discreto ao lado do número (ex.: "urbana"). */
  unidade?: string
  selo?: ReactNode
  /** Ações empilhadas à direita da célula. */
  lateral?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 px-4 py-2.5">
      <Icone className="mt-0.5 h-6 w-6 shrink-0 stroke-[1.5] text-[var(--tse-muted)]" aria-hidden />
      <div className={cn('flex min-w-0 flex-col justify-between', !lateral && 'flex-1')}>
        <p className="truncate text-[10px] font-bold uppercase tracking-[0.05em] text-[var(--tse-muted)]">{rotulo}</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          {/* div, não span: o CSS global do war-room força 13px em todo p/span dentro de main */}
          <div className="text-[22px] font-extrabold leading-none tracking-tight tabular-nums text-[var(--tse-text)]">
            {valor}
          </div>
          {unidade ? <div className="text-[13px] font-medium text-[var(--tse-text)]">{unidade}</div> : null}
          {selo ? <div className="self-center">{selo}</div> : null}
        </div>
        {children ? (
          <div className="mt-1 text-[11px] leading-tight text-[var(--tse-muted)]">{children}</div>
        ) : null}
      </div>
      {lateral ? <div className="ml-4 flex shrink-0 flex-col items-start gap-1 self-end pb-0.5">{lateral}</div> : null}
    </div>
  )
}

/** "72,1%" => 72.1 */
function pctNumerico(texto: string | null | undefined): number | null {
  if (!texto) return null
  const n = Number.parseFloat(texto.replace('%', '').replace(',', '.'))
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : null
}

function SeloVariacao({ pct, titulo }: { pct: number; titulo: string }) {
  const Icone = pct > 0 ? ArrowUp : pct < 0 ? ArrowDown : null
  return (
    <span
      title={titulo}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
        pct > 0 && 'bg-[color-mix(in_srgb,var(--tse-olive)_14%,white)] text-[var(--tse-olive)]',
        pct < 0 && 'bg-red-50 text-red-700',
        pct === 0 && 'bg-[var(--tse-bar)] text-[var(--tse-muted)]',
      )}
    >
      {Icone ? <Icone className="h-3 w-3" aria-hidden /> : null}
      {fmtPct(Math.abs(pct))}
    </span>
  )
}

/** Célula da candidatura própria: votos à esquerda, comparação com a eleição anterior à direita. */
function CardCandidatura({
  candidato,
  eleicao,
  votos,
  votosBase,
  rotuloBase,
  pct,
  cenarioOculto,
  onAlternarCenario,
}: {
  candidato: string
  eleicao: string
  votos: number | null
  votosBase: number
  rotuloBase: string
  pct: number | null
  cenarioOculto: boolean
  onAlternarCenario?: () => void
}) {
  const IconeVariacao = pct !== null && pct > 0 ? ArrowUp : pct !== null && pct < 0 ? ArrowDown : null
  const sinal = pct !== null && pct > 0 ? '+' : pct !== null && pct < 0 ? '−' : ''
  const divisor = 'w-px self-stretch bg-[color-mix(in_srgb,var(--tse-yellow)_35%,white)]'

  return (
    <div data-tse-escopo="" className="min-w-0 p-1.5">
      <div className="flex h-full min-w-0 items-center gap-3 rounded-lg border border-[color-mix(in_srgb,var(--tse-yellow)_40%,white)] border-l-[3px] border-l-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] py-[5px] pl-2.5 pr-3">
        <Vote className="h-6 w-6 shrink-0 stroke-[1.5] text-[var(--tse-gold-text)]" aria-hidden />
        <div className={divisor} aria-hidden />

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="truncate text-[12px] font-extrabold uppercase leading-tight tracking-[0.03em] text-[var(--tse-text)]">
            {candidato}
          </div>
          <div className="truncate text-[11px] leading-tight text-[var(--tse-muted)]">{eleicao}</div>
          <div className="mt-1 flex items-baseline gap-1 whitespace-nowrap">
            <div className="text-[22px] font-extrabold leading-none tracking-tight tabular-nums text-[var(--tse-text)]">
              {votos !== null ? fmt(votos) : '—'}
            </div>
            <div className="text-[11px] text-[var(--tse-muted)]">votos</div>
          </div>
        </div>

        <div className={divisor} aria-hidden />

        <div className="flex shrink-0 flex-col items-start text-[10.5px] leading-tight text-[var(--tse-muted)]">
          {pct !== null ? (
            <div
              title={`Em relação a ${rotuloBase.replace('vs. ', '')}`}
              className={cn(
                'mb-0.5 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11.5px] font-bold tabular-nums',
                pct > 0 && 'bg-[color-mix(in_srgb,var(--tse-olive)_14%,white)] text-[var(--tse-olive)]',
                pct < 0 && 'bg-red-100 text-red-800',
                pct === 0 && 'bg-[var(--tse-bar)] text-[var(--tse-muted)]',
              )}
            >
              {IconeVariacao ? <IconeVariacao className="h-3 w-3" aria-hidden /> : null}
              {sinal}
              {fmtPct(Math.abs(pct))}
            </div>
          ) : null}
          <div>{rotuloBase}</div>
          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <div className="font-semibold tabular-nums text-[var(--tse-text)]">{fmt(votosBase)}</div>
            <div>votos</div>
          </div>
          {onAlternarCenario ? (
            <button
              type="button"
              onClick={onAlternarCenario}
              aria-expanded={!cenarioOculto}
              className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap font-semibold text-[var(--tse-olive)] underline-offset-2 hover:underline"
            >
              {cenarioOculto ? 'Ver expectativa' : 'Ocultar expectativa'}
              {cenarioOculto ? <ArrowRight className="h-3 w-3" aria-hidden /> : <ArrowLeft className="h-3 w-3" aria-hidden />}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export type IndicadorIbge = {
  rotulo: string
  valor: string
  descricao?: string
}

export function AtendimentoDadosGerais({
  rendaPerCapita,
  taxaUrbana,
  taxaRural,
  votos2022,
  votos2026,
  rotuloCenario,
  votosCenario,
  liderancas,
  acoesLiderancas,
  cenarioOculto = false,
  onAlternarCenario,
}: {
  rendaPerCapita?: string | null
  taxaUrbana?: string | null
  taxaRural?: string | null
  votos2022: number
  votos2026: number | null
  rotuloCenario: string
  votosCenario: number
  liderancas: number
  acoesLiderancas?: ReactNode
  /** Expectativa 2026 começa oculta; o link em Votos 2026 revela ou esconde a coluna. */
  cenarioOculto?: boolean
  onAlternarCenario?: () => void
}) {
  const destaque = 'font-semibold text-[var(--tse-text)]'
  const variacao = (atual: number, base: number): number | null => (base > 0 ? ((atual - base) / base) * 100 : null)
  const pctVs2022 = votos2026 !== null ? variacao(votos2026, votos2022) : null
  const pctVsExpectativa = votos2026 !== null ? variacao(votos2026, votosCenario) : null
  const saldoVsExpectativa = votos2026 !== null ? votos2026 - votosCenario : 0
  const liderancasFmt = liderancas > 0 && liderancas < 10 ? String(liderancas).padStart(2, '0') : fmt(liderancas)
  const urbanaPct = pctNumerico(taxaUrbana)

  return (
    <div
      className={cn(
        'grid grid-cols-1 divide-y divide-[#F0F0EC] border-t border-[#F0F0EC] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x lg:divide-[#F0F0EC]',
        !cenarioOculto && 'xl:grid-cols-5',
      )}
    >
      <CelulaIndicador icone={Coins} rotulo="Renda per capita" valor={rendaPerCapita ?? '—'}>
        <p className="truncate">Censo 2022 · IBGE</p>
      </CelulaIndicador>

      <CelulaIndicador
        icone={Building2}
        rotulo="Ocupação territorial"
        valor={taxaUrbana ?? '—'}
        unidade={taxaUrbana ? 'urbana' : undefined}
      >
        {urbanaPct !== null ? (
          <div className="flex items-center gap-2">
            <div
              className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--tse-zero)]"
              role="img"
              aria-label={`${taxaUrbana} urbana, ${taxaRural ?? '—'} rural`}
            >
              <div className="h-full rounded-full bg-[var(--tse-olive)]" style={{ width: `${urbanaPct}%` }} />
            </div>
            <p className="shrink-0 whitespace-nowrap">
              <span className={destaque}>{taxaRural ?? '—'}</span> rural
            </p>
          </div>
        ) : (
          <p className="truncate">Urbana / Rural · IBGE</p>
        )}
      </CelulaIndicador>

      <CardCandidatura
        candidato="Jadyel"
        eleicao="Eleições 2026"
        votos={votos2026}
        votosBase={votos2022}
        rotuloBase="vs. 2022"
        pct={pctVs2022}
        cenarioOculto={cenarioOculto}
        onAlternarCenario={onAlternarCenario}
      />

      {cenarioOculto ? null : (
        <CelulaIndicador
          icone={Target}
          rotulo={rotuloCenario}
          valor={fmt(votosCenario)}
          selo={
            pctVsExpectativa !== null ? (
              <SeloVariacao pct={pctVsExpectativa} titulo="Resultado 2026 em relação à expectativa" />
            ) : null
          }
        >
          {votos2026 === null ? (
            <p>Aguardando resultado 2026</p>
          ) : saldoVsExpectativa === 0 ? (
            <p>Igual à expectativa</p>
          ) : (
            <p>
              <span className={destaque}>{fmt(Math.abs(saldoVsExpectativa))}</span> votos{' '}
              {saldoVsExpectativa > 0 ? 'acima' : 'abaixo'}
            </p>
          )}
        </CelulaIndicador>
      )}

      <CelulaIndicador icone={Users} rotulo="Lideranças" valor={liderancasFmt} lateral={acoesLiderancas} />
    </div>
  )
}

export function AtendimentoPerfilIbgeCard({
  indicadoresIbge,
}: {
  indicadoresIbge: IndicadorIbge[]
}) {
  if (indicadoresIbge.length === 0) return null
  return (
    <section className="mt-3 rounded-[10px] border border-[#EAEAE5] bg-[var(--tse-bar)] px-4 py-3 shadow-sm">
      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:gap-5">
        <div className="flex shrink-0 items-center gap-2">
          <BarChart3 className="h-4 w-4 shrink-0 text-[var(--tse-text)]" aria-hidden />
          <div className="whitespace-nowrap text-[13px] font-bold text-[var(--tse-text)]">
            Perfil socioeconômico{' '}
            <span className="text-[11px] font-normal text-[var(--tse-muted)]">(IBGE · Censo 2022)</span>
          </div>
        </div>
        <div
          className={cn(
            'grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4 xl:gap-x-0 xl:divide-x xl:divide-[#E6E6E3]',
            indicadoresIbge.length >= 7 ? 'xl:grid-cols-7' : 'xl:grid-cols-6',
          )}
        >
          {indicadoresIbge.map((item) => (
            <div key={item.rotulo} title={item.descricao || item.rotulo} className="min-w-0 xl:px-4">
              <div className="text-[14px] font-extrabold leading-tight tracking-tight tabular-nums text-[var(--tse-text)]">
                {item.valor}
              </div>
              <p className="truncate text-[10.5px] leading-tight text-[var(--tse-muted)]">{item.rotulo}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* Quadros dos cargos */

const thClass = 'px-1.5 py-2 text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]'
const tdClass = 'px-1.5 py-1.5'
/** Em telas menores os cinco quadros ficam estreitos; a coluna de partido sai para dar espaço ao nome. */
const colunaPartidoClass = 'hidden min-[1700px]:table-cell'
const checkboxClass = 'h-3.5 w-3.5 cursor-pointer accent-[var(--tse-olive)]'

function Paginacao({
  pagina,
  totalItens,
  porPagina,
  onPagina,
}: {
  pagina: number
  totalItens: number
  porPagina: number
  onPagina: (pagina: number) => void
}) {
  const total = Math.ceil(totalItens / porPagina)
  if (total <= 1) return null
  const botao =
    'rounded-md p-1 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)] hover:text-[var(--tse-olive)] disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--tse-muted)]">
      <button
        type="button"
        onClick={() => onPagina(Math.max(1, pagina - 1))}
        disabled={pagina === 1}
        aria-label="Página anterior"
        className={botao}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="tabular-nums">
        {pagina}/{total}
      </span>
      <button
        type="button"
        onClick={() => onPagina(Math.min(total, pagina + 1))}
        disabled={pagina === total}
        aria-label="Próxima página"
        className={botao}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  )
}

function Quadro({
  titulo,
  extra,
  qtdSelecionados,
  votosSelecionados,
  onLimpar,
  paginacao,
  children,
}: {
  titulo: string
  extra?: ReactNode
  qtdSelecionados: number
  votosSelecionados: number
  onLimpar: () => void
  paginacao: ReactNode
  children: ReactNode
}) {
  return (
    <section className="flex h-full min-w-0 flex-col rounded-[10px] border border-[#EAEAE5] bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2 px-1.5">
        <h3 className="text-[14px] font-bold">{titulo}</h3>
        {extra}
      </div>
      <div className="mt-2 min-w-0 flex-1">{children}</div>
      <div className="mt-auto flex items-center justify-between gap-1.5 whitespace-nowrap border-t border-[#F2F2EE] px-1.5 pt-2 text-[11px] text-[var(--tse-muted)]">
        <span className="truncate">
          Seleção <strong className="text-[var(--tse-text)]">{qtdSelecionados}</strong> · Votos{' '}
          <strong className="tabular-nums text-[var(--tse-text)]">{fmt(votosSelecionados)}</strong>
          {qtdSelecionados > 0 ? (
            <button type="button" onClick={onLimpar} className={cn(tseLinkAcaoClass, 'ml-1.5 text-[10px]')}>
              Limpar
            </button>
          ) : null}
        </span>
        {paginacao}
      </div>
    </section>
  )
}

function classeLinha(selecionada: boolean, destaque: boolean): string {
  return cn(
    'border-t border-[#F2F2EE] transition-colors',
    selecionada ? 'bg-[var(--tse-yellow-soft)]' : 'hover:bg-[var(--tse-bar)]/70',
    destaque && 'font-bold shadow-[inset_3px_0_0_var(--tse-yellow)]',
  )
}

export function QuadroCandidatos({
  titulo,
  chaveTabela,
  itens,
  pagina,
  porPagina,
  onPagina,
  selecao,
  onAlternar,
  onLimpar,
  onIncluirLideranca,
  renderNome,
  formatarPartido,
  destacar,
  iconeDestaque,
  mostrarSituacao = false,
  onDuploClique,
  dicaLinha,
}: {
  titulo: string
  chaveTabela: string
  itens: ResultadoEleicao[]
  pagina: number
  porPagina: number
  onPagina: (pagina: number) => void
  selecao: Record<string, number>
  onAlternar: (rowId: string, votos: number) => void
  onLimpar: () => void
  onIncluirLideranca: (event: ReactMouseEvent, item: ResultadoEleicao, votos: number) => void
  renderNome: (item: ResultadoEleicao) => ReactNode
  formatarPartido: (partido: string) => string
  destacar?: (item: ResultadoEleicao) => boolean
  iconeDestaque?: ReactNode
  mostrarSituacao?: boolean
  onDuploClique?: (item: ResultadoEleicao) => void
  dicaLinha?: string
}) {
  const visiveis = itens.slice((pagina - 1) * porPagina, pagina * porPagina)
  const total = itens.reduce((acc, i) => acc + parseVotosEleicao(i.quantidadeVotosNominais), 0)
  const votosSelecionados = Object.values(selecao).reduce((a, b) => a + b, 0)

  return (
    <Quadro
      titulo={titulo}
      qtdSelecionados={Object.keys(selecao).length}
      votosSelecionados={votosSelecionados}
      onLimpar={onLimpar}
      paginacao={<Paginacao pagina={pagina} totalItens={itens.length} porPagina={porPagina} onPagina={onPagina} />}
    >
      <table className="w-full table-fixed text-[12px]" data-tse-tabela>
        <thead className="bg-[var(--tse-bar)] text-left">
          <tr>
            <th className={cn(thClass, 'w-7 text-center')}>
              <span className="sr-only">Selecionar</span>
            </th>
            <th className={thClass}>Candidato</th>
            <th className={cn(thClass, colunaPartidoClass, 'w-[4.25rem]')}>Partido</th>
            <th className={cn(thClass, 'w-14 text-right')}>Votos</th>
            {mostrarSituacao ? (
              <th className={cn(thClass, 'w-10 text-center')} title="Situação: E eleito · S suplente · N não eleito">
                Sit.
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {visiveis.map((item) => {
            const rowId = `${chaveTabela}:${item.nomeUrnaCandidato}:${item.numeroUrna}`
            const votos = parseVotosEleicao(item.quantidadeVotosNominais)
            const selecionada = selecao[rowId] !== undefined
            const destaque = destacar?.(item) ?? false
            const situacao = siglaSituacao(item.situacao)
            const partido = formatarPartido(item.partido)
            return (
              <tr
                key={`${item.nomeUrnaCandidato}-${item.numeroUrna}`}
                className={cn(classeLinha(selecionada, destaque), onDuploClique && destaque && 'select-none')}
                onDoubleClick={onDuploClique ? () => onDuploClique(item) : undefined}
                title={dicaLinha}
              >
                <td className={cn(tdClass, 'text-center')}>
                  <input
                    type="checkbox"
                    checked={selecionada}
                    onChange={() => onAlternar(rowId, votos)}
                    onContextMenu={(e) => onIncluirLideranca(e, item, votos)}
                    title="Botão direito: incluir como liderança"
                    aria-label={`Selecionar ${item.nomeUrnaCandidato}`}
                    className={checkboxClass}
                  />
                </td>
                <td className={cn(tdClass, 'min-w-0')}>
                  <span className="flex min-w-0 items-center gap-1.5">
                    {item.anoEleicao === '2024' || item.anoEleicao === '2026' ? (
                      <FotoCandidato
                        ano={item.anoEleicao}
                        sq={item.sequencialCandidato}
                        municipio={item.municipio}
                        cargo={item.cargo}
                        situacao={item.situacao}
                      />
                    ) : null}
                    <span className="min-w-0 truncate">{renderNome(item)}</span>
                    {destaque ? iconeDestaque : null}
                  </span>
                </td>
                <td
                  className={cn(tdClass, colunaPartidoClass, 'truncate text-[11px] text-[var(--tse-muted)]')}
                  title={partido}
                >
                  {partido || '—'}
                </td>
                <td className={cn(tdClass, 'text-right tabular-nums')}>{fmt(votos)}</td>
                {mostrarSituacao ? (
                  <td className={cn(tdClass, 'text-center')} title={item.situacao || undefined}>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[10px] font-bold',
                        situacao.tom === 'verde' && 'text-[var(--tse-olive)]',
                        situacao.tom === 'amarelo' && 'text-[var(--tse-gold-text)]',
                        situacao.tom === 'neutro' && 'text-[var(--tse-muted)]',
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          situacao.tom === 'verde' && 'bg-[var(--tse-olive)]',
                          situacao.tom === 'amarelo' && 'bg-[var(--tse-yellow)]',
                          situacao.tom === 'neutro' && 'bg-[#C9C9C2]',
                        )}
                        aria-hidden
                      />
                      {situacao.sigla}
                    </span>
                  </td>
                ) : null}
              </tr>
            )
          })}
          <tr className="border-t border-[#EAEAE5] bg-[var(--tse-bar)]/75 font-bold">
            <td className={tdClass} />
            <td className={cn(tdClass, 'text-[11px] uppercase tracking-wide')}>Total</td>
            <td className={cn(tdClass, colunaPartidoClass)} />
            <td className={cn(tdClass, 'text-right tabular-nums')}>{fmt(total)}</td>
            {mostrarSituacao ? <td className={tdClass} /> : null}
          </tr>
        </tbody>
      </table>
    </Quadro>
  )
}

export type PartidoQuadro = { partido: string; votos: number; eleitos: number }

export type { AnoVotacaoPartido }

const ANOS_VOTACAO_PARTIDO: readonly AnoVotacaoPartido[] = ['2024', '2026']

function SeletorAnoPartido({
  ano,
  onChange,
}: {
  ano: AnoVotacaoPartido
  onChange: (ano: AnoVotacaoPartido) => void
}) {
  return (
    <div
      role="group"
      aria-label="Eleição da votação por partido"
      className="flex shrink-0 rounded-md bg-[var(--tse-bar)] p-0.5 text-[11px] font-bold"
    >
      {ANOS_VOTACAO_PARTIDO.map((opcao) => (
        <button
          key={opcao}
          type="button"
          aria-pressed={ano === opcao}
          onClick={() => onChange(opcao)}
          className={cn(
            'rounded px-1.5 py-0.5 tabular-nums',
            ano === opcao
              ? 'bg-[var(--tse-yellow-strong)] text-[var(--tse-text)]'
              : 'text-[var(--tse-muted)] hover:text-[var(--tse-text)]',
          )}
        >
          {opcao}
        </button>
      ))}
    </div>
  )
}

export function QuadroPartidos({
  itens,
  ano,
  onAno,
  pagina,
  porPagina,
  onPagina,
  selecao,
  onAlternar,
  onLimpar,
  ativo,
  onFiltrar,
}: {
  itens: PartidoQuadro[]
  ano: AnoVotacaoPartido
  onAno: (ano: AnoVotacaoPartido) => void
  pagina: number
  porPagina: number
  onPagina: (pagina: number) => void
  selecao: Record<string, number>
  onAlternar: (rowId: string, votos: number) => void
  onLimpar: () => void
  ativo: (partido: string) => boolean
  onFiltrar: (partido: string) => void
}) {
  const visiveis = itens.slice((pagina - 1) * porPagina, pagina * porPagina)
  return (
    <Quadro
      titulo="Partido"
      extra={<SeletorAnoPartido ano={ano} onChange={onAno} />}
      qtdSelecionados={Object.keys(selecao).length}
      votosSelecionados={Object.values(selecao).reduce((a, b) => a + b, 0)}
      onLimpar={onLimpar}
      paginacao={<Paginacao pagina={pagina} totalItens={itens.length} porPagina={porPagina} onPagina={onPagina} />}
    >
      <table className="w-full table-fixed text-[12px]" data-tse-tabela>
        <thead className="bg-[var(--tse-bar)] text-left">
          <tr>
            <th className={cn(thClass, 'w-7 text-center')}>
              <span className="sr-only">Selecionar</span>
            </th>
            <th className={thClass}>Partido</th>
            <th className={cn(thClass, 'w-16 text-right')}>Votos</th>
            <th className={cn(thClass, 'w-11 text-right')} title="Eleitos">
              Eleit.
            </th>
          </tr>
        </thead>
        <tbody>
          {visiveis.map((item) => {
            const rowId = `partido_${ano}:${item.partido}`
            const selecionada = selecao[rowId] !== undefined
            const filtrado = ativo(item.partido)
            return (
              <tr
                key={item.partido}
                className={classeLinha(selecionada || filtrado, filtrado)}
                title="Duplo clique no partido filtra os demais quadros"
              >
                <td className={cn(tdClass, 'text-center')}>
                  <input
                    type="checkbox"
                    checked={selecionada}
                    onChange={() => onAlternar(rowId, item.votos)}
                    aria-label={`Selecionar ${item.partido}`}
                    className={checkboxClass}
                  />
                </td>
                <td className={cn(tdClass, 'cursor-pointer truncate')} onDoubleClick={() => onFiltrar(item.partido)}>
                  {item.partido}
                </td>
                <td className={cn(tdClass, 'text-right tabular-nums')}>{fmt(item.votos)}</td>
                <td className={cn(tdClass, 'text-right tabular-nums')}>{item.eleitos}</td>
              </tr>
            )
          })}
          <tr className="border-t border-[#EAEAE5] bg-[var(--tse-bar)]/75 font-bold">
            <td className={tdClass} />
            <td className={cn(tdClass, 'text-[11px] uppercase tracking-wide')}>Total</td>
            <td className={cn(tdClass, 'text-right tabular-nums')}>{fmt(itens.reduce((a, i) => a + i.votos, 0))}</td>
            <td className={cn(tdClass, 'text-right tabular-nums')}>{itens.reduce((a, i) => a + i.eleitos, 0)}</td>
          </tr>
        </tbody>
      </table>
    </Quadro>
  )
}

/* Ascensão e queda entre eleições */

function abreviarCargoMovimento(cargo: string): string {
  return cargo.replace(/^Deputado Federal$/i, 'Dep. Fed.').replace(/^Deputado Estadual$/i, 'Dep. Est.')
}

function Participacao({ p }: { p: ParticipacaoCandidato }) {
  return (
    <span className="whitespace-nowrap">
      {abreviarCargoMovimento(p.cargo)} {p.ano}
      {p.origem ? ` · ${p.origem}` : ''} · <span className="font-semibold text-[var(--tse-text)]">{fmt(p.votos)}</span>
    </span>
  )
}

type TomMovimento = 'sobe' | 'cai' | 'estreia'

const TOM_MOVIMENTO: Record<TomMovimento, { cabecalho: string; borda: string; texto: string; selo: string; icone: LucideIcon }> = {
  sobe: {
    cabecalho: 'bg-[color-mix(in_srgb,var(--tse-olive)_9%,white)]',
    borda: 'border-[color-mix(in_srgb,var(--tse-olive)_22%,white)]',
    texto: 'text-[var(--tse-olive)]',
    selo: 'bg-[var(--tse-olive)] text-white',
    icone: TrendingUp,
  },
  cai: {
    cabecalho: 'bg-red-50',
    borda: 'border-red-100',
    texto: 'text-red-700',
    selo: 'bg-red-700 text-white',
    icone: TrendingDown,
  },
  estreia: {
    cabecalho: 'bg-[var(--tse-yellow-soft)]',
    borda: 'border-[color-mix(in_srgb,var(--tse-yellow)_30%,white)]',
    texto: 'text-[var(--tse-gold-text)]',
    selo: 'bg-[color-mix(in_srgb,var(--tse-yellow)_30%,white)] text-[var(--tse-gold-text)]',
    icone: UserPlus,
  },
}

const ehCandidaturaPropria = (nomeUrna: string): boolean => /jadyel/i.test(nomeUrna)

function ColunaMovimento({
  tom,
  titulo,
  subtitulo,
  total,
  vazio,
  children,
}: {
  tom: TomMovimento
  titulo: string
  subtitulo: string
  total: number
  vazio: string
  children: ReactNode
}) {
  const t = TOM_MOVIMENTO[tom]
  const Icone = t.icone
  return (
    <div className={cn('min-w-0 overflow-hidden rounded-[10px] border bg-white', t.borda)}>
      <div className={cn('flex items-center gap-2.5 border-b px-3 py-2', t.cabecalho, t.borda)}>
        <Icone className={cn('h-5 w-5 shrink-0', t.texto)} aria-hidden />
        <div className="min-w-0 flex-1 leading-tight">
          <div className={cn('text-[14px] font-bold', t.texto)}>{titulo}</div>
          <p className="truncate text-[11px] text-[var(--tse-muted)]">{subtitulo}</p>
        </div>
        <div className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums', t.selo)}>
          {String(total).padStart(2, '0')}
        </div>
      </div>
      {total === 0 ? (
        <p className="px-3 py-3 text-[12px] text-[var(--tse-muted)]">{vazio}</p>
      ) : (
        <ul className="divide-y divide-[#F2F2EE] px-3">{children}</ul>
      )}
    </div>
  )
}

function LinhaMovimento({
  nomeUrna,
  partido,
  detalhe,
  valor,
  complemento,
  corValor,
}: {
  nomeUrna: string
  partido: string
  detalhe: ReactNode
  valor: string
  complemento: string
  corValor: string
}) {
  const propria = ehCandidaturaPropria(nomeUrna)
  return (
    <li
      className={cn(
        'flex items-center justify-between gap-3 py-1.5',
        propria && '-mx-3 border-l-[3px] border-l-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] pl-[9px] pr-3',
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-[12px] font-bold uppercase text-[var(--tse-text)]">
          {nomeUrna}
          {partido ? <span className="ml-1.5 font-semibold text-[var(--tse-muted)]">{partido}</span> : null}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--tse-muted)]">{detalhe}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className={cn('text-[14px] font-extrabold leading-tight tabular-nums', corValor)}>{valor}</div>
        <p className="text-[11px] tabular-nums text-[var(--tse-muted)]">{complemento}</p>
      </div>
    </li>
  )
}

function ListaMovimentos({ itens, sobe }: { itens: MovimentoCandidato[]; sobe: boolean }) {
  const tom: TomMovimento = sobe ? 'sobe' : 'cai'
  const sinal = sobe ? '+' : '−'
  return (
    <ColunaMovimento
      tom={tom}
      titulo={sobe ? 'Em ascensão' : 'Em queda'}
      subtitulo={sobe ? 'Crescimento em votos' : 'Redução em votos'}
      total={itens.length}
      vazio="Nenhum movimento destacável."
    >
      {itens.map((m) => (
        <LinhaMovimento
          key={m.chave}
          nomeUrna={m.nomeUrna}
          partido={m.partido}
          corValor={TOM_MOVIMENTO[tom].texto}
          valor={`${sinal}${fmt(Math.abs(m.diferenca))}`}
          complemento={m.variacaoPct === null ? 'novo' : `${sinal}${fmtPct(Math.abs(m.variacaoPct))}`}
          detalhe={
            <>
              <Participacao p={m.anterior} />
              <span aria-hidden>→</span>
              <Participacao p={m.atual} />
            </>
          }
        />
      ))}
    </ColunaMovimento>
  )
}

function ListaEstreantes({ itens }: { itens: EstreanteCandidato[] }) {
  return (
    <ColunaMovimento
      tom="estreia"
      titulo="Estreantes"
      subtitulo="Novas candidaturas no recorte"
      total={itens.length}
      vazio="Nenhum estreante com votação expressiva."
    >
      {itens.map((e) => (
        <LinhaMovimento
          key={e.chave}
          nomeUrna={e.nomeUrna}
          partido={e.partido}
          corValor={TOM_MOVIMENTO.estreia.texto}
          valor={fmt(e.votos)}
          complemento={`${fmtPct(e.pctCargo)} do cargo`}
          detalhe={<span>{abreviarCargoMovimento(e.cargo)} 2026 · sem disputa desde 2020</span>}
        />
      ))}
    </ColunaMovimento>
  )
}

const botaoCabecalhoMovimentoClass =
  'inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E6E6E3] bg-white px-2.5 text-[12px] font-semibold text-[var(--tse-text)]'

export function QuadroMovimentosCandidatos({
  municipio,
  movimentos,
}: {
  municipio: string
  movimentos: MovimentosCandidatos
}) {
  return (
    <section className="mt-3 rounded-[10px] border border-[#EAEAE5] bg-white px-5 py-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--tse-text)]">
            <span className="h-5 w-1 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
            Dinâmica eleitoral
          </h2>
          <p className="text-[12px] text-[var(--tse-muted)]">{municipio} · Evolução do cenário político municipal</p>
        </div>
        <div className="flex items-center gap-2">
          <div className={botaoCabecalhoMovimentoClass} title="Período comparado">
            <CalendarDays className="h-4 w-4 text-[var(--tse-muted)]" aria-hidden />
            2022 — 2026
          </div>
          <div className="group relative">
            <button
              type="button"
              className={cn(botaoCabecalhoMovimentoClass, 'hover:bg-[#F4F4F2] focus:outline-none focus:ring-2 focus:ring-[var(--tse-yellow)]')}
              aria-describedby="metodologia-dinamica-eleitoral"
            >
              <Info className="h-4 w-4 text-[var(--tse-muted)]" aria-hidden />
              Metodologia
            </button>
            <div
              id="metodologia-dinamica-eleitoral"
              role="tooltip"
              className="pointer-events-none invisible absolute right-0 top-full z-30 mt-1.5 w-80 rounded-lg border border-[#E5E5DF] bg-white px-3 py-2.5 text-[11px] leading-relaxed text-[var(--tse-text)] opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
            >
              <ul className="list-disc space-y-1 pl-4">
                <li>Mesma pessoa identificada pelo nome, entre 2022, 2024 e 2026.</li>
                <li>Compara as duas últimas disputas, mesmo em cargos diferentes.</li>
                <li>Georgiano herda a base do pai, Júlio Cesar (dep. federal 2022 → federal 2026).</li>
                <li>
                  Anyara Santos herda a base do marido, Pablo Santos (dep. estadual 2022 → estadual 2026); a prefeitura
                  2024 do Pablo não entra nessa comparação.
                </li>
                <li>Estreante: sem candidatura em 2020, 2022 ou 2024 em nenhum município.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <ListaMovimentos itens={movimentos.subidas} sobe />
        <ListaMovimentos itens={movimentos.quedas} sobe={false} />
        <ListaEstreantes itens={movimentos.estreantes} />
      </div>
      <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[var(--tse-muted)]">
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
        Comparação das duas últimas disputas, entre 2022, 2024 e 2026, conforme regras de sucessão de base e metodologia
        do sistema.
      </p>
    </section>
  )
}
