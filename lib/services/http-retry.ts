export type NivelLog = 'info' | 'aviso' | 'erro'
export type Logger = (nivel: NivelLog, mensagem: string) => void

export const loggerConsole: Logger = (nivel, mensagem) => {
  const linha = `[emendas-acompanhamento] ${mensagem}`
  if (nivel === 'erro') console.error(linha)
  else if (nivel === 'aviso') console.warn(linha)
  else console.info(linha)
}

export function pausa(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export type OpcoesRetry = {
  rotulo: string
  log: Logger
  tentativas?: number
  timeoutMs?: number
  /** Prazo total (incluindo esperas); a próxima tentativa só começa se couber. */
  prazoTotalMs?: number
  backoffBaseMs?: number
  /** Headers extras (ex.: chave-api-dados do Portal da Transparência). */
  headers?: Record<string, string>
}

/**
 * GET JSON com timeout por tentativa, retry com backoff exponencial + jitter e prazo total.
 * Erros 4xx (exceto 408/429) não são repetidos.
 */
export async function getJsonComRetry(
  url: string,
  opcoes: OpcoesRetry,
): Promise<{ ok: true; json: unknown } | { ok: false; erro: string }> {
  const tentativas = opcoes.tentativas ?? 4
  const timeoutMs = opcoes.timeoutMs ?? 25_000
  const backoff = opcoes.backoffBaseMs ?? 800
  const inicio = Date.now()
  let erro = 'falha desconhecida'

  for (let t = 1; t <= tentativas; t++) {
    const restante = opcoes.prazoTotalMs != null ? opcoes.prazoTotalMs - (Date.now() - inicio) : timeoutMs
    if (restante < 1_000) {
      erro = `${erro} (prazo esgotado)`
      break
    }
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'cockpit-x/1.0', ...opcoes.headers },
        cache: 'no-store',
        signal: AbortSignal.timeout(Math.min(timeoutMs, restante)),
      })
      if (res.ok) return { ok: true, json: await res.json() }
      erro = `HTTP ${res.status}`
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) break
    } catch (e) {
      erro = e instanceof Error ? e.message : 'erro de rede'
    }
    if (t < tentativas) {
      const espera = backoff * 2 ** (t - 1) + Math.floor(Math.random() * 300)
      opcoes.log('aviso', `${opcoes.rotulo}: tentativa ${t} falhou (${erro}); nova tentativa em ${espera} ms`)
      await pausa(espera)
    }
  }
  opcoes.log('erro', `${opcoes.rotulo}: desistiu (${erro})`)
  return { ok: false, erro }
}
