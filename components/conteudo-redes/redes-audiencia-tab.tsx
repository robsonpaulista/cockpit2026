'use client'

import { useEffect, useState, type ComponentType, type SVGProps } from 'react'
import {
  BookmarkCheck,
  Eye,
  FileText,
  GalleryHorizontal,
  HeartHandshake,
  Image as ImageIcon,
  Play,
  TrendingUp,
  Trophy,
  UsersRound,
} from 'lucide-react'
import {
  CAMPEOES_INDICADORES,
  maiorPorIndicador,
  type CampeaoIndicadorId,
} from '@/components/conteudo-redes/instagram-campeoes'
import { RedesPostCard } from '@/components/conteudo-redes/redes-post-card'
import {
  TseBusca,
  TseCarregarMais,
  TseListaFiltro,
  TseSegmentado,
  TseVazio,
  tseCardClass,
  tseControleClass,
  tseLinkAcaoClass,
} from '@/components/tse/tse-ui'
import { idPostInstagram, type InstagramPost, type InstagramRedes } from '@/hooks/use-instagram-redes'
import {
  CONTENT_TYPE_LABELS,
  CONTENT_TYPE_ORDER,
  type ContentTypeKey,
} from '@/lib/instagram-content-type-comparison'
import { formatEngagementValue, formatFollowersDelta } from '@/lib/instagram-followers-history-chart'
import { cn } from '@/lib/utils'

type IconeLucide = ComponentType<SVGProps<SVGSVGElement>>
type FiltroImpulso = 'todas' | 'boosted' | 'organic'

const PAGE_SIZE = 30
const SEM_TEMA = '__sem_tema__'
const fmt = (n: number): string => n.toLocaleString('pt-BR')

const ICONE_TIPO: Record<ContentTypeKey, IconeLucide> = {
  image: ImageIcon,
  video: Play,
  carousel: GalleryHorizontal,
}

const normalizar = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export function RedesAudienciaTab({ redes }: { redes: InstagramRedes }) {
  const { postsPeriodo, classificacoes, metrics, metricsHistory, periodLabel } = redes
  const [filtroTema, setFiltroTema] = useState<string | null>(null)
  const [filtroTipo, setFiltroTipo] = useState<ContentTypeKey | null>(null)
  const [filtroImpulso, setFiltroImpulso] = useState<FiltroImpulso>('todas')
  const [campeaoAtivo, setCampeaoAtivo] = useState<CampeaoIndicadorId | null>(null)
  const [busca, setBusca] = useState<string>('')
  const [limite, setLimite] = useState<number>(PAGE_SIZE)

  useEffect(() => {
    setLimite(PAGE_SIZE)
  }, [filtroTema, filtroTipo, filtroImpulso, busca, postsPeriodo])

  const classificacaoDe = (post: InstagramPost) => classificacoes[idPostInstagram(post)] ?? {}

  const engajamentoPorTema = new Map<string, { posts: number; engajamento: number }>()
  const engajamentoPorTipo = new Map<ContentTypeKey, { posts: number; engajamento: number }>()
  let semTema = 0
  let engajamentoSemTema = 0
  let impulsionadas = 0
  for (const post of postsPeriodo) {
    const c = classificacaoDe(post)
    const eng = post.metrics.engagement || 0
    if (c.theme) {
      const atual = engajamentoPorTema.get(c.theme) ?? { posts: 0, engajamento: 0 }
      engajamentoPorTema.set(c.theme, { posts: atual.posts + 1, engajamento: atual.engajamento + eng })
    } else {
      semTema += 1
      engajamentoSemTema += eng
    }
    if (CONTENT_TYPE_ORDER.includes(post.type as ContentTypeKey)) {
      const tipo = post.type as ContentTypeKey
      const atual = engajamentoPorTipo.get(tipo) ?? { posts: 0, engajamento: 0 }
      engajamentoPorTipo.set(tipo, { posts: atual.posts + 1, engajamento: atual.engajamento + eng })
    }
    if (c.isBoosted) impulsionadas += 1
  }
  const mediaEngajamento = (posts: number, total: number): number => (posts > 0 ? total / posts : 0)
  const valorMedia = (media: number): string => (media > 0 ? formatEngagementValue(media) : '—')
  const temasComMedia = [...engajamentoPorTema].map(([tema, stats]) => ({
    tema,
    posts: stats.posts,
    media: mediaEngajamento(stats.posts, stats.engajamento),
  }))
  const maiorEngajamentoMedio = temasComMedia.reduce(
    (melhor, atual) => (atual.media > melhor ? atual.media : melhor),
    0,
  )
  const temasOrdenados = [
    ...temasComMedia.sort(
      (a, b) => b.media - a.media || b.posts - a.posts || a.tema.localeCompare(b.tema, 'pt-BR'),
    ),
    ...(semTema > 0
      ? [{ tema: SEM_TEMA, posts: semTema, media: mediaEngajamento(semTema, engajamentoSemTema) }]
      : []),
  ]

  const tiposComMedia = CONTENT_TYPE_ORDER.map((tipo) => {
    const stats = engajamentoPorTipo.get(tipo) ?? { posts: 0, engajamento: 0 }
    return {
      tipo,
      posts: stats.posts,
      media: mediaEngajamento(stats.posts, stats.engajamento),
    }
  }).filter((item) => item.posts > 0)
  const maiorEngajamentoTipo = tiposComMedia.reduce(
    (melhor, atual) => (atual.media > melhor ? atual.media : melhor),
    0,
  )
  const itensTipo = tiposComMedia
    .sort((a, b) => b.media - a.media || b.posts - a.posts)
    .map(({ tipo, posts, media }) => {
      const destaque = maiorEngajamentoTipo > 0 && media === maiorEngajamentoTipo
      return {
        id: tipo,
        label: CONTENT_TYPE_LABELS[tipo],
        valor: posts,
        Icone: ICONE_TIPO[tipo],
        extra: valorMedia(media),
        destaque,
      }
    })

  const itensCampeao = CAMPEOES_INDICADORES.map((indicador) => {
    const post = maiorPorIndicador(postsPeriodo, indicador.valor)
    const valor = post ? indicador.valor(post) : 0
    return { ...indicador, post, valor }
  })
  const campeaoSelecionado = itensCampeao.find((item) => item.id === campeaoAtivo) ?? null

  const termo = normalizar(busca.trim())
  const postsCronologicos = [...postsPeriodo].sort(
    (a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime(),
  )
  const posts = postsCronologicos.filter((post) => {
    const c = classificacaoDe(post)
    if (filtroTema === SEM_TEMA ? Boolean(c.theme) : filtroTema && c.theme !== filtroTema) return false
    if (filtroTipo && post.type !== filtroTipo) return false
    if (filtroImpulso === 'boosted' && !c.isBoosted) return false
    if (filtroImpulso === 'organic' && c.isBoosted) return false
    return !termo || normalizar(post.caption || '').includes(termo)
  })

  const engajamentoTotal = postsPeriodo.reduce((s, p) => s + (p.metrics.engagement || 0), 0)
  const crescimento = metricsHistory?.summary?.growth
  const crescimentoPct = metricsHistory?.summary?.growthPercentage
  const visitas = metrics?.insights?.profileViews ?? metricsHistory?.summary?.totalProfileViews ?? 0
  const classificados = postsPeriodo.filter((p) => Boolean(classificacaoDe(p).theme)).length
  const pctClassificados = postsPeriodo.length ? (classificados / postsPeriodo.length) * 100 : 0
  const engajamentoMedio = postsPeriodo.length ? engajamentoTotal / postsPeriodo.length : 0
  const hasFiltros = Boolean(filtroTema || filtroTipo || filtroImpulso !== 'todas' || termo || campeaoAtivo)

  const postCampeao = campeaoSelecionado?.post ?? null
  const anteriorCampeao = postCampeao
    ? (postsCronologicos[postsCronologicos.findIndex((p) => p.id === postCampeao.id) + 1] ?? null)
    : null

  const limparFiltros = () => {
    setFiltroTema(null)
    setFiltroTipo(null)
    setFiltroImpulso('todas')
    setCampeaoAtivo(null)
    setBusca('')
  }

  const escolherCampeao = (id: CampeaoIndicadorId) => {
    setCampeaoAtivo((atual) => (atual === id ? null : id))
  }

  const deltaNegativo = typeof crescimento === 'number' && crescimento < 0
  const kpis: {
    label: string
    valor: string
    Icone: IconeLucide
    detalhe?: string
    detalheAlerta?: boolean
    barra?: number
  }[] = [
    {
      label: 'Seguidores',
      valor: fmt(metrics?.followers?.total ?? 0),
      Icone: UsersRound,
      detalhe:
        typeof crescimento === 'number'
          ? `${formatFollowersDelta(crescimento)}${
              typeof crescimentoPct === 'number' ? ` / ${crescimentoPct.toLocaleString('pt-BR')}%` : ''
            }`
          : undefined,
      detalheAlerta: deltaNegativo,
    },
    {
      label: 'Publicações',
      valor: fmt(postsPeriodo.length),
      Icone: FileText,
    },
    {
      label: 'Engajamento total',
      valor: fmt(engajamentoTotal),
      Icone: HeartHandshake,
    },
    {
      label: 'Engajamento médio',
      valor: formatEngagementValue(engajamentoMedio),
      Icone: TrendingUp,
    },
    {
      label: 'Visitas ao perfil',
      valor: fmt(visitas),
      Icone: Eye,
    },
    {
      label: 'Classificadas',
      valor: `${fmt(classificados)} / ${fmt(postsPeriodo.length)}`,
      Icone: BookmarkCheck,
      barra: pctClassificados,
      detalhe: `${Math.round(pctClassificados)}%`,
    },
  ]

  return (
    <div className="space-y-4">
      <section
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
        aria-label="Indicadores do Instagram"
      >
        {kpis.map(({ label, valor, Icone, detalhe, detalheAlerta, barra }) => (
          <div
            key={label}
            className="flex items-start gap-2.5 rounded-[10px] border border-[#E2E5E9] bg-white px-3 py-2.5 shadow-[0_2px_6px_rgba(16,24,40,0.025)]"
          >
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF5CF] text-[#9A7A00]"
              aria-hidden
            >
              <Icone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[24px] font-extrabold leading-none tabular-nums text-[#202328]">
                {valor}
              </p>
              <p className="mt-1.5 text-[11px] font-medium leading-snug text-[#717780]">{label}</p>
              {barra != null ? (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EBEDF0]">
                  <div
                    className="h-full rounded-full bg-[#1F7A4D]"
                    style={{ width: `${Math.min(100, Math.max(0, barra))}%` }}
                  />
                </div>
              ) : null}
              {detalhe ? (
                <p
                  className={cn(
                    'mt-1 text-[11px] font-semibold tabular-nums',
                    detalheAlerta ? 'text-[#B42318]' : 'text-[#1F7A4D]',
                  )}
                >
                  {detalhe}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-[0_2px_6px_rgba(16,24,40,0.025)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-bold text-[#022B3A]">Desempenho por tema</h2>
              {filtroTema ? (
                <button type="button" onClick={() => setFiltroTema(null)} className={tseLinkAcaoClass}>
                  Todos
                </button>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] text-[#6B7280]">Ordenado por engajamento médio</p>

            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_3rem_4.25rem] gap-x-2 px-1 text-[10.5px] font-bold uppercase tracking-wide text-[#6B7280]">
              <span>Tema</span>
              <span className="text-right">Posts</span>
              <span className="text-right">Eng. méd.</span>
            </div>

            {temasOrdenados.length === 0 ? (
              <p className="mt-3 text-[12.5px] text-[#6B7280]">Nenhum tema classificado no período.</p>
            ) : (
              <ul className="mt-1">
                {temasOrdenados.map(({ tema, posts: qtd, media }) => {
                  const id = tema
                  const label = tema === SEM_TEMA ? 'Sem tema' : tema
                  const ativo = filtroTema === id
                  const destaque = tema !== SEM_TEMA && maiorEngajamentoMedio > 0 && media === maiorEngajamentoMedio
                  const largura =
                    maiorEngajamentoMedio > 0 ? Math.max(8, (media / maiorEngajamentoMedio) * 100) : 0
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setFiltroTema(ativo ? null : id)}
                        aria-pressed={ativo}
                        className={cn(
                          'grid w-full grid-cols-[minmax(0,1fr)_3rem_4.25rem] items-center gap-x-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-[#F7F8FA]',
                          ativo && 'bg-[#FFF8D6]',
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[12.5px] font-semibold leading-tight text-[#202328]">
                            {label}
                          </span>
                          <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-[#EBEDF0]">
                            <span
                              className="block h-full rounded-full"
                              style={{
                                width: `${largura}%`,
                                backgroundColor: destaque ? '#EBB402' : '#C5CAD1',
                              }}
                            />
                          </span>
                        </span>
                        <strong className="text-right text-[12.5px] tabular-nums text-[#202328]">
                          {fmt(qtd)}
                        </strong>
                        <span className="text-right text-[12.5px] font-semibold tabular-nums text-[#4B5563]">
                          {valorMedia(media)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {itensTipo.length > 0 ? (
            <section className="rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-[0_2px_6px_rgba(16,24,40,0.025)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13.5px] font-bold text-[#022B3A]">Tipo de conteúdo</h2>
                {filtroTipo ? (
                  <button type="button" onClick={() => setFiltroTipo(null)} className={tseLinkAcaoClass}>
                    Todos
                  </button>
                ) : null}
              </div>
              <div className="mt-3 grid grid-cols-[minmax(0,1fr)_3rem_4.5rem] gap-x-2 px-1 text-[10.5px] font-bold uppercase tracking-wide text-[#6B7280]">
                <span>Tipo</span>
                <span className="text-right">Posts</span>
                <span className="text-right">Eng.méd</span>
              </div>
              <ul className="mt-1">
                {itensTipo.map((item) => {
                  const ativo = filtroTipo === item.id
                  const IconeTipo = item.Icone
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setFiltroTipo(ativo ? null : item.id)}
                        aria-pressed={ativo}
                        className={cn(
                          'grid w-full grid-cols-[minmax(0,1fr)_3rem_4.5rem] items-center gap-x-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-[#F7F8FA]',
                          ativo && 'bg-[#FFF8D6]',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <IconeTipo className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" aria-hidden />
                          <span className="truncate text-[12.5px] font-semibold leading-tight text-[#202328]">
                            {item.label}
                          </span>
                        </span>
                        <strong className="text-right text-[12.5px] tabular-nums text-[#202328]">
                          {fmt(item.valor)}
                        </strong>
                        <span
                          className={cn(
                            'inline-flex items-center justify-end gap-1 text-right text-[12.5px] font-semibold tabular-nums',
                            item.destaque ? 'text-[#9A7A00]' : 'text-[#6B7280]',
                          )}
                        >
                          {item.destaque ? <Trophy className="h-3 w-3 shrink-0" aria-hidden /> : null}
                          {item.extra}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          {postsPeriodo.length > 0 ? (
            <section className={tseCardClass}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-bold">Campeões por indicador</h2>
                {campeaoAtivo ? (
                  <button type="button" onClick={() => setCampeaoAtivo(null)} className={tseLinkAcaoClass}>
                    Todos
                  </button>
                ) : null}
              </div>
              <ul className="mt-3 space-y-1 text-[13px]">
                {itensCampeao.map((item) => {
                  const sel = item.id === campeaoAtivo
                  const disponivel = item.post != null && item.valor > 0
                  const Icone = item.icone
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={!disponivel}
                        onClick={() => escolherCampeao(item.id)}
                        aria-pressed={sel}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-[var(--tse-yellow-soft)] disabled:cursor-not-allowed disabled:opacity-50',
                          sel && 'bg-[var(--tse-yellow-soft)] font-bold',
                        )}
                      >
                        <Icone className="h-3.5 w-3.5 shrink-0 text-[var(--tse-gold-text)]" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{item.titulo}</span>
                        <strong className="shrink-0 tabular-nums text-[var(--tse-muted)]">
                          {disponivel ? fmt(item.valor) : '—'}
                        </strong>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          <TseListaFiltro<FiltroImpulso>
            titulo="Impulsionamento"
            itens={[
              { id: 'boosted', label: 'Impulsionadas', valor: impulsionadas, cor: 'var(--tse-gold-text)' },
              {
                id: 'organic',
                label: 'Orgânicas',
                valor: postsPeriodo.length - impulsionadas,
                cor: 'var(--tse-zero)',
              },
            ]}
            ativo={filtroImpulso === 'todas' ? null : filtroImpulso}
            onChange={(id) => setFiltroImpulso(id ?? 'todas')}
          />
        </aside>

        <main className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtroTema ?? ''}
                onChange={(e) => setFiltroTema(e.target.value || null)}
                className={tseControleClass}
                aria-label="Filtrar por tema"
              >
                <option value="">Todos os temas</option>
                {redes.temasDisponiveis.map((tema) => (
                  <option key={tema} value={tema}>
                    {tema}
                  </option>
                ))}
                <option value={SEM_TEMA}>Sem tema</option>
              </select>
              <TseSegmentado<FiltroImpulso>
                opcoes={[
                  { id: 'todas', label: 'Todas' },
                  { id: 'boosted', label: 'Impulsionadas' },
                  { id: 'organic', label: 'Orgânicas' },
                ]}
                valor={filtroImpulso}
                onChange={setFiltroImpulso}
              />
            </div>
            <TseBusca value={busca} onChange={setBusca} placeholder="Buscar na legenda" />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--tse-muted)]">
            <p>
              {postCampeao
                ? `Campeão · ${campeaoSelecionado?.titulo ?? ''} · últimos ${periodLabel}`
                : `${fmt(posts.length)} ${posts.length === 1 ? 'publicação' : 'publicações'}${
                    hasFiltros ? ' com os filtros aplicados' : ''
                  } · últimos ${periodLabel}`}
            </p>
            {hasFiltros ? (
              <button type="button" onClick={limparFiltros} className={tseLinkAcaoClass}>
                Limpar filtros
              </button>
            ) : null}
          </div>

          {postCampeao ? (
            <div className="mt-3 grid grid-cols-1 gap-3">
              <RedesPostCard
                post={postCampeao}
                anterior={anteriorCampeao}
                classificacao={classificacaoDe(postCampeao)}
                temas={redes.temasDisponiveis}
                obras={redes.obrasMapa}
                onClassificar={(tema, impulsionado, obraId) =>
                  redes.classificar(postCampeao, tema, impulsionado, obraId)
                }
                onAdicionarTema={redes.adicionarTema}
              />
            </div>
          ) : posts.length === 0 ? (
            <div className="mt-3">
              <TseVazio>Nenhuma publicação encontrada para os filtros selecionados.</TseVazio>
            </div>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-1 gap-3">
                {posts.slice(0, limite).map((post, index) => (
                  <RedesPostCard
                    key={post.id}
                    post={post}
                    anterior={posts[index + 1] ?? null}
                    classificacao={classificacaoDe(post)}
                    temas={redes.temasDisponiveis}
                    obras={redes.obrasMapa}
                    onClassificar={(tema, impulsionado, obraId) =>
                      redes.classificar(post, tema, impulsionado, obraId)
                    }
                    onAdicionarTema={redes.adicionarTema}
                  />
                ))}
              </div>
              <TseCarregarMais
                restantes={posts.length - limite}
                onClick={() => setLimite((n) => n + PAGE_SIZE)}
              />
            </>
          )}
        </main>
      </div>
    </div>
  )
}
