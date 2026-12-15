import type { Metadata, Viewport } from 'next'
import { Inter, Source_Sans_3 } from 'next/font/google'
import './globals.css'
import { RegisterPwa } from '@/components/register-pwa'
import { DevChunkRecovery } from '@/components/dev-chunk-recovery'

/**
 * Só Source Sans 3 + Inter via next/font no build.
 * Manrope / Michroma / Unbounded entram por <link> em runtime —
 * evita falha de deploy quando fonts.gstatic.com oscila (next/font quebra o webpack).
 */
const sourceSans3 = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans-fallback',
  display: 'swap',
})

const appFontVariables = `${sourceSans3.variable} ${inter.variable}`

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: '#0a0a0c',
}

export const metadata: Metadata = {
  title: {
    default: 'Cockpit X',
    template: '%s · Cockpit X',
  },
  description: 'Comando de campanha — cobertura, território e inteligência em tempo real',
  applicationName: 'Cockpit X',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Cockpit X',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icons/32', sizes: '32x32', type: 'image/png' },
      { url: '/icons/192', sizes: '192x192', type: 'image/png' },
      { url: '/icons/512', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/180', sizes: '180x180', type: 'image/png' }],
  },
}

const DISPLAY_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Michroma&family=Unbounded:wght@700;800;900&display=swap'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={appFontVariables}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={DISPLAY_FONTS_HREF} />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              :root {
                --font-manrope: 'Manrope', ui-sans-serif, system-ui, sans-serif;
                --font-michroma: 'Michroma', ui-sans-serif, system-ui, sans-serif;
                --font-unbounded: 'Unbounded', ui-sans-serif, system-ui, sans-serif;
              }
            `,
          }}
        />
        {/* Script inline para aplicar tema antes do React hidratar (evita flash) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var t = localStorage.getItem('cockpit-theme');
                if (t === 'cockpit' || t === 'premium') {
                  t = 'republicanos';
                  localStorage.setItem('cockpit-theme', 'republicanos');
                }
                var valid = t === 'agentes' || t === 'republicanos';
                document.documentElement.setAttribute('data-theme', valid ? t : 'republicanos');
                var a = localStorage.getItem('cockpit-appearance');
                var ap = a === 'dark' ? 'dark' : 'light';
                document.documentElement.setAttribute('data-appearance', ap);
                document.documentElement.style.colorScheme = ap;
              } catch(e) {
                document.documentElement.setAttribute('data-theme', 'republicanos');
                document.documentElement.setAttribute('data-appearance', 'light');
                document.documentElement.style.colorScheme = 'light';
              }
            `,
          }}
        />
      </head>
      <body className={`${sourceSans3.className} ${appFontVariables} font-sans antialiased`}>
        <RegisterPwa />
        <DevChunkRecovery />
        {children}
      </body>
    </html>
  )
}
