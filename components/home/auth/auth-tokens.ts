/** Tokens semânticos — abertura e autenticação COCKPIT X (Sculpted Command). */
export const AUTH_TOKENS = {
  '--auth-primary': '#FFCC00',
  '--auth-primary-highlight': '#FFD700',
  '--auth-primary-hover': '#FFD84A',
  '--auth-primary-dark': '#E0B000',
  '--auth-carbon': '#0E1012',
  '--auth-dark-bg': '#121212',
  '--auth-graphite': '#23272C',
  '--auth-input-bg': '#26292D',
  '--auth-input-border': 'rgba(255, 255, 255, 0.16)',
  '--auth-text': '#FFFFFF',
  '--auth-text-secondary': '#A0A0A0',
  '--auth-success': '#16845B',
  '--auth-error': '#EF4444',
  '--auth-ease': 'cubic-bezier(0.22, 1, 0.36, 1)',
  '--auth-font-mark':
    "var(--font-unbounded, Unbounded), Unbounded, system-ui, sans-serif",
  '--auth-font-brand':
    "var(--font-manrope, Manrope), Manrope, system-ui, sans-serif",
  /* UI = Source Sans 3 + Inter (mesmo stack do app; var() com fallback literal) */
  '--auth-font-ui':
    "var(--font-sans, 'Source Sans 3'), var(--font-sans-fallback, Inter), 'Source Sans 3', Inter, system-ui, sans-serif",
} as const

export type AuthTokens = typeof AUTH_TOKENS
