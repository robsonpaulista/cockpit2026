'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, ChevronDown, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePermissions } from '@/hooks/use-permissions'
import { canAccessDashboardPage, canAccessSidebarItem } from '@/lib/page-access'
import {
  hrefSidebarQuickAccess,
  isSidebarQuickAccessActive,
  SIDEBAR_QUICK_ACCESS_ITEMS,
  type SidebarQuickAccessItem,
} from '@/lib/sidebar-quick-access'
import { SIDEBAR_MENU_ITEMS } from '@/lib/sidebar-nav-routes'
import {
  AGENDA_HREF,
  ATENDIMENTO_HREF,
  resumoEleicoesHref,
} from '@/lib/resumo-eleicoes-hub-route'
import { ATENDIMENTO_FLUXO_STORAGE_KEY } from '@/components/atendimento-fluxo/atendimento-fluxo-types'
import { persistResumoEleicoesCidade } from '@/lib/resumo-eleicoes-hub-persist'
import { SPLASH_PREVIEW_EVENT } from '@/lib/splash-screen-config'
import { TopbarSystemSearch } from '@/components/dashboard/topbar-system-search'
import { UserMenu } from '@/components/user-menu'

const PRIMARIOS = [
  'quick-resultado-2026',
  'quick-agenda',
  'quick-agenda-gabinete',
  'quick-atendimentos',
  'quick-liderancas',
  'quick-emendas',
  'quick-proposicoes',
] as const

const ROTULO_PRIMARIO: Record<(typeof PRIMARIOS)[number], string> = {
  'quick-resultado-2026': 'Resultados 2026',
  'quick-agenda': 'Agenda',
  'quick-agenda-gabinete': 'Gabinete',
  'quick-atendimentos': 'Atendimentos',
  'quick-liderancas': 'Lideranças',
  'quick-emendas': 'Emendas',
  'quick-proposicoes': 'Proposições',
}

type ModuloLink = { id: string; label: string; href: string }

function municipioDoFluxoSalvo(): string | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const raw = sessionStorage.getItem(ATENDIMENTO_FLUXO_STORAGE_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as { municipio?: unknown }
    return typeof parsed.municipio === 'string' && parsed.municipio.trim()
      ? parsed.municipio.trim()
      : undefined
  } catch {
    return undefined
  }
}

function estaNoAtendimento(pathname: string): boolean {
  return pathname === ATENDIMENTO_HREF || pathname === `${ATENDIMENTO_HREF}/`
}

export function SignatureNavigation({
  onTelaClassica,
}: {
  onTelaClassica?: () => void
} = {}) {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const { canAccess, loading } = usePermissions()
  const [modulosAbertos, setModulosAbertos] = useState(false)
  const [menuMobile, setMenuMobile] = useState(false)
  const modulosRef = useRef<HTMLDivElement>(null)
  const mostrarTelaClassica = Boolean(onTelaClassica) || estaNoAtendimento(pathname)

  useEffect(() => {
    function fechar(evento: MouseEvent) {
      if (!modulosRef.current?.contains(evento.target as Node)) setModulosAbertos(false)
    }
    document.addEventListener('mousedown', fechar)
    return () => document.removeEventListener('mousedown', fechar)
  }, [])

  const permitidos = useMemo(() => {
    if (loading) return [] as SidebarQuickAccessItem[]
    return SIDEBAR_QUICK_ACCESS_ITEMS.filter((item) =>
      canAccessDashboardPage(canAccess, item.pageKey, item.href),
    )
  }, [canAccess, loading])

  const primarios = PRIMARIOS.flatMap((id) => {
    const item = permitidos.find((candidato) => candidato.id === id)
    return item ? [{ item, label: ROTULO_PRIMARIO[id] }] : []
  })

  const modulos = useMemo(() => {
    const idsPrimarios = new Set<string>(PRIMARIOS)
    const links: ModuloLink[] = permitidos
      .filter((item) => !idsPrimarios.has(item.id))
      .map((item) => ({
        id: item.id,
        label: item.label,
        href: hrefSidebarQuickAccess(item, canAccess),
      }))

    const hrefs = new Set(links.map((link) => link.href))
    for (const item of SIDEBAR_MENU_ITEMS) {
      if (!canAccessSidebarItem(canAccess, item.id)) continue
      if (item.href && !hrefs.has(item.href) && !permitidos.some((q) => q.href === item.href)) {
        links.push({ id: item.id, label: item.label, href: item.href })
        hrefs.add(item.href)
      }
      for (const filho of item.children ?? []) {
        if (!filho.href || hrefs.has(filho.href)) continue
        if (!canAccessSidebarItem(canAccess, filho.id)) continue
        links.push({ id: filho.id, label: `${item.label} · ${filho.label}`, href: filho.href })
        hrefs.add(filho.href)
      }
    }
    return links
  }, [canAccess, permitidos])

  const abrirTelaClassica = () => {
    setModulosAbertos(false)
    setMenuMobile(false)
    if (onTelaClassica) {
      onTelaClassica()
      return
    }
    const municipio = municipioDoFluxoSalvo()
    if (municipio) persistResumoEleicoesCidade(municipio, { buscaIniciada: true })
    router.push(
      resumoEleicoesHref('atendimento', {
        cidade: municipio,
        fluxo: 'legado',
      }),
    )
  }

  const abrirTelaDescanso = () => {
    setModulosAbertos(false)
    setMenuMobile(false)
    window.dispatchEvent(new Event(SPLASH_PREVIEW_EVENT))
  }

  const linksPrimarios = (
    <>
      {primarios.map(({ item, label }) => {
        const ativo =
          item.id === 'quick-atendimentos'
            ? estaNoAtendimento(pathname)
            : isSidebarQuickAccessActive(item, pathname)
        return (
          <Link
            key={item.id}
            href={hrefSidebarQuickAccess(item, canAccess)}
            aria-current={ativo ? 'page' : undefined}
            className={cn(
              'inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[14px] font-medium transition-colors duration-150',
              ativo
                ? 'bg-[var(--sig-brand-soft)] text-[var(--sig-text)]'
                : 'text-[var(--sig-text-secondary)] hover:bg-[var(--sig-surface-hover)] hover:text-[var(--sig-text)]',
            )}
          >
            {label}
          </Link>
        )
      })}
    </>
  )

  return (
    <header className="signature-nav">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center gap-4 px-4 sm:px-8 lg:px-12">
        <Link href="/dashboard" className="flex shrink-0 items-baseline gap-1 text-[15px] font-semibold tracking-tight">
          <span>COCKPIT</span>
          <span className="text-[var(--sig-brand)]">X</span>
        </Link>
        <span className="hidden h-6 w-px bg-[var(--sig-border)] lg:block" aria-hidden />

        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex" aria-label="Navegação principal">
          {linksPrimarios}
          <div className="relative" ref={modulosRef}>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[14px] font-medium text-[var(--sig-text-secondary)] transition-colors duration-150 hover:bg-[var(--sig-surface-hover)] hover:text-[var(--sig-text)]"
              aria-expanded={modulosAbertos}
              aria-haspopup="menu"
              onClick={() => setModulosAbertos((aberto) => !aberto)}
            >
              Módulos
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            </button>
            {modulosAbertos ? (
              <div
                role="menu"
                className="absolute left-0 top-[calc(100%+8px)] z-50 max-h-[70vh] w-64 overflow-y-auto rounded-[16px] border border-[var(--sig-border)] bg-white py-2 shadow-[var(--sig-shadow-floating)]"
              >
                {mostrarTelaClassica ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full px-4 py-2 text-left text-[14px] text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)]"
                    onClick={abrirTelaClassica}
                  >
                    Tela clássica
                  </button>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full px-4 py-2 text-left text-[14px] text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)]"
                  onClick={abrirTelaDescanso}
                >
                  Tela de descanso
                </button>
                {modulos.map((modulo) => (
                  <Link
                    key={modulo.id}
                    role="menuitem"
                    href={modulo.href}
                    className="flex px-4 py-2 text-[14px] text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)]"
                    onClick={() => setModulosAbertos(false)}
                  >
                    {modulo.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <TopbarSystemSearch />
          <Link
            href={AGENDA_HREF}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--sig-text)] transition-colors duration-150 hover:bg-[var(--sig-surface-hover)]"
            aria-label="Agenda"
            title="Agenda"
          >
            <Bell className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </Link>
          <UserMenu avatarOnly />
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)] lg:hidden"
            aria-label={menuMobile ? 'Fechar módulos' : 'Abrir navegação'}
            aria-expanded={menuMobile}
            onClick={() => setMenuMobile((aberto) => !aberto)}
          >
            {menuMobile ? <X className="h-4 w-4" aria-hidden /> : <Menu className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>

      {menuMobile ? (
        <div className="absolute inset-x-0 top-[72px] z-50 max-h-[70vh] overflow-y-auto border-b border-[var(--sig-border)] bg-white px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Navegação principal">
            {primarios.map(({ item, label }) => (
              <Link
                key={item.id}
                href={hrefSidebarQuickAccess(item, canAccess)}
                className="rounded-full px-3 py-2 text-[14px] font-medium text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)]"
                onClick={() => setMenuMobile(false)}
              >
                {label}
              </Link>
            ))}
            {mostrarTelaClassica ? (
              <button
                type="button"
                className="rounded-full px-3 py-2 text-left text-[14px] font-medium text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)]"
                onClick={abrirTelaClassica}
              >
                Tela clássica
              </button>
            ) : null}
            <button
              type="button"
              className="rounded-full px-3 py-2 text-left text-[14px] font-medium text-[var(--sig-text)] hover:bg-[var(--sig-surface-hover)]"
              onClick={abrirTelaDescanso}
            >
              Tela de descanso
            </button>
            {modulos.map((modulo) => (
              <Link
                key={modulo.id}
                href={modulo.href}
                className="rounded-full px-3 py-2 text-[14px] text-[var(--sig-text-secondary)] hover:bg-[var(--sig-surface-hover)]"
                onClick={() => setMenuMobile(false)}
              >
                {modulo.label}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  )
}
