import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const dynamic = 'force-dynamic'

export async function GET() {
  const css = await readFile(
    path.join(process.cwd(), 'components/ficha-atendimento/ficha-pdf.css'),
    'utf8',
  )
  return new Response(css, {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': 'private, max-age=60',
    },
  })
}
