/**
 * Stack tipográfico institucional da aplicação.
 * Source Sans 3 (principal) + Inter (fallback via next/font).
 *
 * Sempre use fallbacks literais em var() — se a variável next/font vier vazia
 * (cache/HMR desalinhado), `var(--x)` sem fallback invalida o font-family
 * inteiro e o browser cai em Times.
 */
export const APP_FONT_STACK_CSS =
  "var(--font-sans, 'Source Sans 3'), var(--font-sans-fallback, Inter), 'Source Sans 3', Inter, ui-sans-serif, system-ui, sans-serif"

/** Classes Tailwind — preferir `font-sans` quando possível. */
export const APP_FONT_BODY_CLASS = 'font-sans'
