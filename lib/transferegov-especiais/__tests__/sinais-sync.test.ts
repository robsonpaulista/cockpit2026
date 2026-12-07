import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'
import { sinalDeCandidatos } from '@/lib/transferegov-especiais/sinais'
import type { CandidatoRow, ConsultaRow } from '@/lib/transferegov-especiais/persistencia'
import { descartesVazios, type ResultadoCandidatos } from '@/lib/transferegov-especiais/candidatos'
import { gravarCandidatos, registrarResultado } from '@/lib/services/emendas-acompanhamento-repo'
import { deveConsultar } from '@/lib/services/emendas-acompanhamento-sync'

const AGORA = Date.parse('2026-12-06T12:00:00Z')

function resultado(p: Partial<ResultadoCandidatos> = {}): ResultadoCandidatos {
  return { fonte: 'pncp', examinados: 40, incompleto: false, falhas: [], candidatos: [], descartados: descartesVazios(), geradoEm: '2026-12-05T10:00:00Z', ...p }
}

function consulta(p: Partial<ConsultaRow<ResultadoCandidatos>>): ConsultaRow<ResultadoCandidatos> {
  return {
    fonte: 'pncp',
    chave: 'pncp:1',
    ultimo_completo: null,
    ultimo_completo_em: null,
    ultimo_parcial: null,
    ultimo_parcial_em: null,
    ultimo_parcial_falhas: null,
    ultima_tentativa_em: null,
    ultima_tentativa_status: null,
    ultima_falha: null,
    falhas_seguidas: 0,
    em_execucao_desde: null,
    em_execucao_por: null,
    atualizado_em: '2026-12-05T10:00:00Z',
    ...p,
  }
}

function candidato(p: Partial<CandidatoRow>): CandidatoRow {
  return {
    id: 'c1',
    id_plano_acao: 1,
    fonte: 'pncp',
    id_externo: 'e1',
    tipo: 'licitacao',
    titulo: 'Edital',
    descricao: null,
    valor: null,
    data_referencia: null,
    situacao: null,
    url: null,
    nivel: 'media',
    pontuacao: 50,
    criterios: {
      natureza: { emenda: [], candidato: [], emComum: [] },
      acoes: { emenda: [], candidato: [] },
      palavrasEmComum: [],
      localidadesEmComum: [],
      origem: 'desconhecida',
      origemIndicios: [],
      temporal: 'indisponivel',
      financeiro: 'indisponivel',
      executorConfere: true,
    },
    dados: { consulta: 'completo' },
    ativo: true,
    decisao: 'pendente',
    decidido_por: null,
    decidido_em: null,
    justificativa: null,
    evidencia: null,
    primeira_deteccao_em: '2026-12-05T10:00:00Z',
    ultima_deteccao_em: '2026-12-05T10:00:00Z',
    ...p,
  }
}

test('sinal: nunca sincronizado => não testado', () => {
  assert.equal(sinalDeCandidatos('pncp', undefined, [], AGORA).estado, 'nao_testado')
})

test('sinal: consulta completa sem candidatos => não encontrado', () => {
  const c = consulta({ ultimo_completo: resultado(), ultimo_completo_em: '2026-12-05T10:00:00Z', ultima_tentativa_em: '2026-12-05T10:00:00Z', ultima_tentativa_status: 'completo' })
  assert.equal(sinalDeCandidatos('pncp', c, [], AGORA).estado, 'nao_encontrado')
})

test('sinal: só consulta parcial => sem dados (não afirma ausência)', () => {
  const c = consulta({ ultimo_parcial: resultado({ incompleto: true }), ultimo_parcial_em: '2026-12-05T10:00:00Z', ultima_tentativa_em: '2026-12-05T10:00:00Z', ultima_tentativa_status: 'parcial' })
  assert.equal(sinalDeCandidatos('pncp', c, [], AGORA).estado, 'sem_dados')
})

test('sinal: só falha => sem dados', () => {
  const c = consulta({ ultima_tentativa_em: '2026-12-05T10:00:00Z', ultima_tentativa_status: 'falha', ultima_falha: 'ECONNRESET', falhas_seguidas: 1 })
  assert.equal(sinalDeCandidatos('pncp', c, [], AGORA).estado, 'sem_dados')
})

test('sinal: falha depois de consulta completa mantém o resultado completo e avisa', () => {
  const c = consulta({
    ultimo_completo: resultado(),
    ultimo_completo_em: '2026-12-01T10:00:00Z',
    ultima_tentativa_em: '2026-12-05T10:00:00Z',
    ultima_tentativa_status: 'falha',
  })
  const s = sinalDeCandidatos('pncp', c, [], AGORA)
  assert.equal(s.estado, 'nao_encontrado')
  assert.ok(s.detalhes.some((d) => /mantido o resultado completo/.test(d)))
})

test('sinal: candidato pendente => candidatos; fracos não contam', () => {
  assert.equal(sinalDeCandidatos('pncp', consulta({}), [candidato({})], AGORA).estado, 'candidatos')
  const soFraco = sinalDeCandidatos('pncp', consulta({ ultima_tentativa_em: '2026-12-05T10:00:00Z' }), [candidato({ nivel: 'fraca' })], AGORA)
  assert.notEqual(soFraco.estado, 'candidatos')
})

test('sinal: só confirmação humana produz "confirmado"', () => {
  assert.equal(sinalDeCandidatos('pncp', consulta({}), [candidato({ nivel: 'forte', pontuacao: 90 })], AGORA).estado, 'candidatos')
  assert.equal(sinalDeCandidatos('pncp', consulta({}), [candidato({ decisao: 'confirmado' })], AGORA).estado, 'confirmado')
})

test('cache: TTL após sucesso e espera crescente após falhas', () => {
  const h = 3600_000
  assert.equal(deveConsultar(null, 24 * h, AGORA), true)
  assert.equal(deveConsultar({ ultima_tentativa_em: new Date(AGORA - 2 * h).toISOString(), ultima_tentativa_status: 'completo', falhas_seguidas: 0 }, 24 * h, AGORA), false)
  assert.equal(deveConsultar({ ultima_tentativa_em: new Date(AGORA - 25 * h).toISOString(), ultima_tentativa_status: 'completo', falhas_seguidas: 0 }, 24 * h, AGORA), true)
  // 1 falha: espera 30 min; 3 falhas: 2 h.
  assert.equal(deveConsultar({ ultima_tentativa_em: new Date(AGORA - 40 * 60_000).toISOString(), ultima_tentativa_status: 'falha', falhas_seguidas: 1 }, 24 * h, AGORA), true)
  assert.equal(deveConsultar({ ultima_tentativa_em: new Date(AGORA - 40 * 60_000).toISOString(), ultima_tentativa_status: 'falha', falhas_seguidas: 3 }, 24 * h, AGORA), false)
})

type Encadeavel = { eq: () => Encadeavel; not: () => Encadeavel; then: (ok: (v: { error: null }) => void) => void }

/** Cliente falso que registra `update` e `upsert`. */
function dbFalso(): { db: SupabaseClient; patches: Array<Record<string, unknown>>; upserts: Array<Record<string, unknown>> } {
  const patches: Array<Record<string, unknown>> = []
  const upserts: Array<Record<string, unknown>> = []
  const encadeavel: Encadeavel = { eq: () => encadeavel, not: () => encadeavel, then: (ok) => ok({ error: null }) }
  const db = {
    from: () => ({
      update: (patch: Record<string, unknown>) => {
        patches.push(patch)
        return encadeavel
      },
      upsert: (linhas: Array<Record<string, unknown>>) => {
        upserts.push(...linhas)
        return encadeavel
      },
    }),
  }
  return { db: db as unknown as SupabaseClient, patches, upserts }
}

test('registrarResultado: falha não toca na última consulta completa nem na parcial', async () => {
  const { db, patches } = dbFalso()
  const atual = consulta({ ultimo_completo: resultado(), ultimo_completo_em: '2026-12-01T10:00:00Z', falhas_seguidas: 2 })
  await registrarResultado(db, atual, { status: 'falha', erro: 'timeout' })
  const p = patches[0]
  assert.ok(!('ultimo_completo' in p))
  assert.ok(!('ultimo_parcial' in p))
  assert.equal(p.ultima_tentativa_status, 'falha')
  assert.equal(p.falhas_seguidas, 3)
  assert.equal(p.em_execucao_desde, null)
})

test('registrarResultado: parcial é guardada à parte; completa zera falhas', async () => {
  const { db, patches } = dbFalso()
  const atual = consulta({ ultimo_completo: resultado(), ultimo_completo_em: '2026-12-01T10:00:00Z' })
  await registrarResultado(db, atual, { status: 'parcial', dados: resultado({ incompleto: true }), falhas: ['reset'] })
  assert.ok(!('ultimo_completo' in patches[0]))
  assert.ok('ultimo_parcial' in patches[0])
  await registrarResultado(db, atual, { status: 'completo', dados: resultado() })
  assert.ok('ultimo_completo' in patches[1])
  assert.equal(patches[1].falhas_seguidas, 0)
})

test('nenhuma escrita da sincronização inclui colunas de decisão humana', async () => {
  const { db, patches, upserts } = dbFalso()
  await registrarResultado(db, consulta({}), { status: 'completo', dados: resultado() })
  const c = candidato({})
  await gravarCandidatos(
    db,
    1,
    'pncp',
    resultado({
      candidatos: [
        { fonte: 'pncp', id: 'e1', tipo: 'licitacao', titulo: 'Edital', descricao: '', valor: null, data: null, situacao: null, url: null, pontuacao: 50, nivel: 'media', criterios: c.criterios },
      ],
    }),
    'sync-1',
  )
  assert.equal(upserts.length, 1)
  // Consulta completa desativa os que sumiram, mas só mexe em `ativo`.
  assert.deepEqual(patches[1], { ativo: false })
  for (const linha of [patches[0], upserts[0]]) {
    for (const coluna of ['decisao', 'decidido_por', 'decidido_em', 'justificativa', 'evidencia']) {
      assert.ok(!(coluna in linha), `coluna ${coluna} não deve ser escrita`)
    }
  }
})
