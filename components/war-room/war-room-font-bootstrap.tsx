'use client'

import { useEffect } from 'react'

/**
 * Expõe --font-wr-fallback no <html> enquanto a War Room está montada.
 * Usa Inter (já carregado em app/layout via next/font) — evita baixar Outfit
 * no build (next/font/google falha o deploy se fonts.gstatic.com cair).
 */
export function WarRoomFontBootstrap() {
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty(
      '--font-wr-fallback',
      "var(--font-sans-fallback, Inter), Inter, ui-sans-serif, system-ui, sans-serif",
    )
    return () => {
      root.style.removeProperty('--font-wr-fallback')
    }
  }, [])

  return null
}
