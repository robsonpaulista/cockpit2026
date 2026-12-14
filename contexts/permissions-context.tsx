'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export interface UsePermissionsResult {
  permissions: string[] | null
  isAdmin: boolean
  loading: boolean
  canAccess: (pageKey: string) => boolean
}

type PermissionsPayload = {
  permissions?: string[]
  is_admin?: boolean
}

const PermissionsContext = createContext<UsePermissionsResult | undefined>(undefined)

async function carregarPermissoes(tentativas = 3): Promise<PermissionsPayload> {
  let ultimoErro: unknown = null
  for (let i = 0; i < tentativas; i += 1) {
    try {
      const res = await fetch('/api/auth/permissions', { cache: 'no-store' })
      // 404/502 transitórios acontecem com next dev + .next limpo / dois processos.
      if (res.status === 404 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 350 * (i + 1)))
        continue
      }
      if (res.status === 401 || res.status === 403) {
        return { permissions: [], is_admin: false }
      }
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 350 * (i + 1)))
        continue
      }
      return (await res.json()) as PermissionsPayload
    } catch (erro) {
      ultimoErro = erro
      await new Promise((r) => setTimeout(r, 350 * (i + 1)))
    }
  }
  if (ultimoErro) throw ultimoErro
  return { permissions: [], is_admin: false }
}

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<string[] | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    void carregarPermissoes()
      .then((data) => {
        if (!mounted) return
        setPermissions(data.permissions ?? [])
        setIsAdmin(Boolean(data.is_admin))
      })
      .catch(() => {
        if (mounted) {
          setPermissions([])
          setIsAdmin(false)
        }
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const canAccess = useCallback(
    (pageKey: string): boolean => {
      if (isAdmin) return true
      if (permissions === null) return false
      return permissions.includes(pageKey)
    },
    [isAdmin, permissions],
  )

  const value = useMemo(
    () => ({ permissions, isAdmin, loading, canAccess }),
    [permissions, isAdmin, loading, canAccess],
  )

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>
}

export function usePermissionsContext(): UsePermissionsResult {
  const context = useContext(PermissionsContext)
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionsProvider')
  }
  return context
}
