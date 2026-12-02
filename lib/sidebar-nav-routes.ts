import type { MenuItem } from '@/types'
import {
  AGENDA_HREF,
  ATENDIMENTO_HREF,
  CHAPA_ESTADUAL_HREF,
  CHAPA_FEDERAL_HREF,
  VOTACAO_SECAO_HREF,
} from '@/lib/resumo-eleicoes-hub-route'
import { territorioCampoHref } from '@/lib/territorio-campo-route'

export interface SidebarMenuItemConfig extends MenuItem {
  children?: MenuItem[]
}

/** Mesma árvore da sidebar — fonte única para navegação do Jarvis. */
export const SIDEBAR_MENU_ITEMS: SidebarMenuItemConfig[] = [
  { id: 'agenda', label: 'Agenda', icon: 'Calendar', href: AGENDA_HREF },
  { id: 'backup', label: 'Backup', icon: 'Database', href: '/dashboard/backup' },
  {
    id: 'chapas-menu',
    label: 'Chapas',
    icon: 'Vote',
    href: CHAPA_FEDERAL_HREF,
    children: [
      { id: 'chapas', label: 'Federal', icon: 'Vote', href: CHAPA_FEDERAL_HREF },
      { id: 'chapas-estaduais', label: 'Estadual', icon: 'BarChart3', href: CHAPA_ESTADUAL_HREF },
    ],
  },
  { id: 'emendas', label: 'Emendas', icon: 'FileSpreadsheet', href: '/dashboard/emendas' },
  {
    id: 'oportunidades-federais',
    label: 'Oportunidades federais',
    icon: 'Landmark',
    href: '/dashboard/oportunidades-federais',
  },
  {
    id: 'ficha-atendimento',
    label: 'Ficha de Atendimento',
    icon: 'ClipboardList',
    href: '/dashboard/ficha-atendimento',
  },
  {
    id: 'gestao-pesquisas-menu',
    label: 'Gestão de Pesquisas',
    icon: 'ClipboardList',
    href: '/dashboard/gestao-pesquisas',
    children: [
      {
        id: 'gestao-pesquisas-config',
        label: 'Configurações',
        icon: 'Settings',
        href: '/dashboard/gestao-pesquisas/configuracoes',
      },
      {
        id: 'gestao-pesquisas-inicio',
        label: 'Visão geral',
        icon: 'ClipboardList',
        href: '/dashboard/gestao-pesquisas',
      },
    ],
  },
  { id: 'usuarios', label: 'Gestão de Usuários', icon: 'Shield', href: '/dashboard/usuarios' },
  { id: 'juridico', label: 'Jurídico', icon: 'Scale', href: '/dashboard/juridico' },
  {
    id: 'mobilizacao-menu',
    label: 'Arena',
    icon: 'Users',
    href: '/dashboard/mobilizacao',
    children: [
      { id: 'mobilizacao-config', label: 'Dashboard', icon: 'LayoutDashboard', href: '/dashboard/mobilizacao' },
      { id: 'mobilizacao-membros', label: 'Membros', icon: 'Users', href: '/dashboard/mobilizacao/membros' },
      { id: 'mobilizacao-painel', label: 'Painel apoiador', icon: 'Activity', href: '/dashboard/mobilizacao/painel' },
      { id: 'mobilizacao-config-legado', label: 'Config legado', icon: 'Settings', href: '/dashboard/mobilizacao/config' },
    ],
  },
  { id: 'obras', label: 'Obras', icon: 'Building2', href: '/dashboard/obras' },
  { id: 'pesquisa', label: 'Pesquisa & Relato', icon: 'BarChart3', href: '/dashboard/pesquisa' },
  { id: 'sei-pesquisa', label: 'Pesquisa SEI (teste)', icon: 'Search', href: '/dashboard/sei-pesquisa' },
  { id: 'proposicoes', label: 'Proposições', icon: 'ScrollText', href: '/dashboard/proposicoes' },
  {
    id: 'conteudo-menu',
    label: 'Redes Sociais',
    icon: 'MessageSquare',
    href: '/dashboard/conteudo',
    children: [
      { id: 'conteudo-agenda', label: 'Agenda campo', icon: 'Calendar', href: '/dashboard/conteudo/agenda' },
      { id: 'conteudo-analise', label: 'Análise', icon: 'BarChart3', href: '/dashboard/conteudo/analise' },
      { id: 'conteudo-referencias', label: 'Banco referências', icon: 'Image', href: '/dashboard/conteudo/referencias' },
      { id: 'conteudo-cards', label: 'Cards', icon: 'FileText', href: '/dashboard/conteudo/cards' },
      { id: 'conteudo-obras', label: 'Obras (cards)', icon: 'Building2', href: '/dashboard/conteudo/obras' },
      { id: 'conteudo-redes', label: 'Redes & Instagram', icon: 'MessageSquare', href: '/dashboard/conteudo/redes' },
      { id: 'conteudo-hub', label: 'Visão geral', icon: 'LayoutDashboard', href: '/dashboard/conteudo' },
    ],
  },
  {
    id: 'resumo-eleicoes-menu',
    label: 'Resumo Eleições',
    icon: 'BarChart3',
    href: ATENDIMENTO_HREF,
    children: [
      {
        id: 'resumo-eleicoes-principal',
        label: 'Atendimento',
        icon: 'ClipboardList',
        href: ATENDIMENTO_HREF,
      },
      {
        id: 'resumo-eleicoes-historico',
        label: 'Histórico federal',
        icon: 'History',
        href: '/dashboard/resumo-eleicoes/historico',
      },
      {
        id: 'resumo-eleicoes-secao',
        label: 'Votação por seção',
        icon: 'MapPinned',
        href: VOTACAO_SECAO_HREF,
      },
    ],
  },
  {
    id: 'resultado-2026',
    label: 'Resultado 2026',
    icon: 'Vote',
    href: '/dashboard/resumo-eleicoes/resultado-2026',
  },
  {
    id: 'war-room',
    label: 'Termômetro',
    icon: 'Activity',
    href: '/dashboard/war-room',
  },
  {
    id: 'territorio',
    label: 'Território & Campo',
    icon: 'MapPin',
    href: territorioCampoHref(),
  },
  { id: 'home', label: 'Visão Geral', icon: 'LayoutDashboard', href: '/dashboard' },
]

export interface SidebarNavTarget {
  id: string
  label: string
  href: string
  aliases: string[]
}

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s&/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function labelAliases(label: string): string[] {
  const n = norm(label)
  const parts = [n]
  if (n.includes('&')) {
    parts.push(n.split('&').map((p) => p.trim()).join(' '))
    parts.push(...n.split('&').map((p) => p.trim()))
  }
  if (n.includes('(')) {
    parts.push(n.replace(/\([^)]*\)/g, '').trim())
  }
  return parts.filter(Boolean)
}

const EXTRA_ALIASES: Record<string, string[]> = {
  home: ['inicio', 'home', 'cockpit', 'painel', 'visao geral', 'dashboard', 'tela inicial'],
  'resumo-operacional': ['resumo operacional', 'resumo ops', 'briefing operacional'],
  narrativas: ['estrategia', 'narrativas'],
  territorio: ['territorio', 'territorio e campo', 'base', 'liderancas territorio', 'campo e agenda', 'campo', 'visitas'],
  agenda: ['agenda google', 'google calendar', 'compromissos', 'cronograma'],
  'ficha-atendimento': ['ficha', 'ficha de atendimento', 'atendimento'],
  pesquisa: ['pesquisa e relato', 'pesquisas', 'relato'],
  chapas: ['chapa federal', 'chapas federal', 'federal'],
  'chapas-estaduais': ['chapa estadual', 'chapas estadual', 'estadual'],
  'chapas-menu': ['chapas'],
  'resumo-eleicoes-principal': ['atendimento', 'resumo eleicoes', 'resumo por cidade', 'eleicoes por cidade'],
  'resumo-eleicoes-historico': ['historico federal', 'historico eleicoes'],
  'resultado-2026': [
    'resultado 2026',
    'resultado por secao 2026',
    'resultado jadyel',
    'apuracao 2026',
    'votos jadyel por secao',
  ],
  'resumo-eleicoes-secao': ['votacao por secao', 'por secao', 'secao eleitoral', 'resumo secao'],
  'resumo-eleicoes-menu': ['resumo eleicoes', 'eleicoes'],
  'conteudo-hub': ['redes sociais', 'presenca e conteudo', 'presenca conteudo', 'conteudo hub'],
  'conteudo-menu': ['redes sociais', 'redes', 'presenca', 'conteudo', 'presenca e conteudo'],
  'conteudo-obras': ['obras cards', 'conteudo obras'],
  'conteudo-agenda': ['agenda campo', 'agenda de conteudo'],
  'conteudo-cards': ['cards conteudo'],
  'conteudo-referencias': ['banco referencias', 'referencias'],
  'conteudo-analise': ['analise conteudo'],
  'conteudo-redes': ['instagram', 'redes sociais', 'redes instagram'],
  noticias: ['noticias', 'crises', 'noticias e crises', 'radar'],
  'noticias-menu': ['noticias', 'crises', 'radar', 'radar 224'],
  'noticias-monitoramento': ['monitoramento', 'google alerts', 'panorama', 'radar eleitoral'],
  'radar-224': ['radar 224', 'radar municipios', 'cobertura noticias', 'fontes regionais'],
  'noticias-youtube': ['youtube', 'radar youtube', 'menções youtube'],
  'mobilizacao-config': ['config mobilizacao', 'mobilizacao config'],
  'mobilizacao-menu': ['mobilizacao'],
  whatsapp: ['zap', 'whats'],
  'war-room': [
    'war room',
    'sala de guerra',
    'monitoramento',
    'tempo real',
    'cockpit war',
  ],
  'material-campanha': [
    'material',
    'materiais',
    'gestao de material',
    'panfleto',
    'praguinha',
    'estoque campanha',
  ],
  operacao: ['operacao equipe', 'operacao e equipe', 'equipe'],
  juridico: ['juridico', 'legal'],
  emendas: ['emendas parlamentares'],
  'oportunidades-federais': [
    'oportunidades federais',
    'programas federais',
    'transferegov',
    'recursos discricionarios',
    'propostas voluntarias',
  ],
  obras: ['obras modulo'],
  proposicoes: ['proposicoes camara', 'projetos de lei'],
  'sei-pesquisa': ['sei', 'pesquisa sei'],
  'gestao-pesquisas-inicio': ['gestao pesquisas', 'gestao de pesquisas'],
  'gestao-pesquisas-config': ['config gestao pesquisas', 'configuracoes pesquisas'],
  'gestao-pesquisas-menu': ['gestao pesquisas'],
  usuarios: ['usuarios', 'gestao usuarios', 'gestao de usuarios', 'permissoes'],
  backup: ['backup', 'backup supabase', 'backup banco', 'db backup'],
  'log-system': ['log system', 'log ia cockpit', 'logs agente', 'historico ia cockpit', 'log jarvis', 'historico jarvis'],
  'territorio-ipt': ['mapa diagnostico campanha', 'mapa diagnostico', 'ipt', 'diagnostico campanha'],
  'radar-eleitoral': [
    'radar eleitoral',
    'noticias',
    'crises',
    'monitoramento',
    'radar 224',
    'radar',
  ],
}

function buildTarget(item: MenuItem): SidebarNavTarget {
  const aliases = new Set<string>([
    ...labelAliases(item.label),
    norm(item.id).replace(/-/g, ' '),
    ...(EXTRA_ALIASES[item.id] ?? []),
  ])
  return {
    id: item.id,
    label: item.label,
    href: item.href,
    aliases: [...aliases].filter(Boolean),
  }
}

function flattenMenu(items: SidebarMenuItemConfig[]): SidebarNavTarget[] {
  const out: SidebarNavTarget[] = []
  const seen = new Set<string>()

  for (const item of items) {
    const target = buildTarget(item)
    if (!seen.has(target.href)) {
      seen.add(target.href)
      out.push(target)
    }
    for (const child of item.children ?? []) {
      const childTarget = buildTarget(child)
      if (!seen.has(childTarget.href)) {
        seen.add(childTarget.href)
        out.push(childTarget)
      }
    }
  }

  return out
}

export const SIDEBAR_NAV_TARGETS: SidebarNavTarget[] = [
  ...flattenMenu(SIDEBAR_MENU_ITEMS),
  buildTarget({
    id: 'agenda-gabinete',
    label: 'Agenda de Gabinete',
    icon: 'Users',
    href: '/dashboard/agenda-gabinete',
  }),
  buildTarget({
    id: 'territorio-ipt',
    label: 'Mapa Campanha',
    icon: 'MapPin',
    href: '/dashboard/territorio/ipt',
  }),
  buildTarget({
    id: 'radar-eleitoral',
    label: 'Radar Eleitoral',
    icon: 'Radar',
    href: '/dashboard/noticias/monitoramento',
  }),
]

export function findSidebarNavTargetByHref(href: string): SidebarNavTarget | undefined {
  return SIDEBAR_NAV_TARGETS.find((t) => t.href === href)
}

export function findSidebarNavTargetById(id: string): SidebarNavTarget | undefined {
  return SIDEBAR_NAV_TARGETS.find((t) => t.id === id)
}

/** Busca páginas do menu por rótulo ou alias (topbar “Buscar no sistema”). */
export function searchSidebarNavTargets(query: string, limit = 8): SidebarNavTarget[] {
  const q = norm(query)
  if (!q) return []
  const scored = SIDEBAR_NAV_TARGETS.map((t) => {
    const hay = norm([t.label, ...t.aliases].join(' '))
    let score = 0
    if (hay === q) score = 100
    else if (hay.startsWith(q)) score = 80
    else if (hay.includes(q)) score = 50
    else if (t.aliases.some((a) => norm(a).startsWith(q))) score = 40
    return { t, score }
  })
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.t.label.localeCompare(b.t.label, 'pt-BR'))
    .slice(0, limit)
    .map((s) => s.t)
}

export function sidebarNavTargetListForPrompt(max = 24): string {
  return SIDEBAR_NAV_TARGETS.slice(0, max)
    .map((t) => `${t.label} → ${t.href}`)
    .join('; ')
}

export { norm as normalizeSidebarNavText }
