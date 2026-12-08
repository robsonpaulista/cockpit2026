import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ligarEmenda, municipiosIguais } from '@/lib/transferegov-especiais/ligacao'
import { montarFicha } from '@/lib/transferegov-especiais/ficha'
import { referenciaDaFichaBruta } from '@/lib/transferegov-especiais/candidatos'
import type { FichaBruta, PlanoResumo } from '@/lib/transferegov-especiais/types'

function plano(p: Partial<PlanoResumo> & { idPlanoAcao: number }): PlanoResumo {
  return {
    anoEmenda: 2025,
    numeroEmenda: '202543980007',
    codigoParlamentar: '4398',
    sequencial: 7,
    beneficiario: 'MUNICIPIO DE COCAL',
    cnpj: null,
    situacao: null,
    valor: 300000,
    ...p,
  }
}

const emenda = {
  emenda: '43980007 - TE',
  exercicio: 2025,
  municipio_beneficiario: 'Cocal',
  valor_indicado: 300000,
  valor_empenhado: 300000,
  valor_pago: 300000,
}

test('ligação: código + município + valor => ligada', () => {
  const r = ligarEmenda(emenda, [plano({ idPlanoAcao: 1 }), plano({ idPlanoAcao: 2, beneficiario: 'MUNICIPIO DE PEDRO II' })])
  assert.equal(r.estado, 'ligada')
  assert.equal(r.planoId, 1)
})

test('ligação: dois planos com mesmo município e valor => ambígua, sem escolha silenciosa', () => {
  const r = ligarEmenda(emenda, [plano({ idPlanoAcao: 1 }), plano({ idPlanoAcao: 2 })])
  assert.equal(r.estado, 'ambigua')
  assert.equal(r.planoId, null)
  assert.equal(r.candidatos.length, 2)
})

test('ligação: valor diferente => não encontrada (valor é obrigatório na ligação com o Transferegov)', () => {
  const r = ligarEmenda(emenda, [plano({ idPlanoAcao: 1, valor: 250000 })])
  assert.equal(r.estado, 'nao_encontrada')
})

test('ligação: código diferente com município e valor iguais => provável', () => {
  const r = ligarEmenda(emenda, [plano({ idPlanoAcao: 1, sequencial: 9 })])
  assert.equal(r.estado, 'provavel')
})

test('municípios: "do Piauí" é tolerado, nomes diferentes não', () => {
  assert.ok(municipiosIguais('Bela Vista', 'MUNICIPIO DE BELA VISTA DO PIAUI'))
  assert.ok(!municipiosIguais('Pedro II', 'Pedro Laurentino'))
})

const bruta = JSON.parse(
  readFileSync(join(process.cwd(), 'lib/transferegov-especiais/__tests__/fixtures/paes-landim-85044.json'), 'utf8'),
) as FichaBruta

test('ficha Paes Landim: prazo declarado vencido é crítico e "sem execução" não afirma obra parada', () => {
  const f = montarFicha(bruta, 85044, new Date('2026-12-06T12:00:00Z'))
  const prazo = f.alertas.find((a) => a.id === 'prazo-declarado')
  assert.ok(prazo, 'alerta de prazo declarado presente')
  assert.equal(prazo.severidade, 'critico')
  assert.match(prazo.titulo, /plano de trabalho/i)
  const semExec = f.alertas.find((a) => a.id === 'sem-execucao-informada')
  assert.ok(semExec, 'alerta de sem execução presente')
  assert.match(semExec.texto, /não prova/i)
  assert.ok(!f.alertas.some((a) => /obra parada/i.test(a.titulo)))
})

test('ficha: pagamento confirmado; contrato/obra continuam não testados na ficha base', () => {
  const f = montarFicha(bruta, 85044, new Date('2026-12-06T12:00:00Z'))
  assert.equal(f.sinais.find((s) => s.id === 'pagamento')?.estado, 'confirmado')
  assert.equal(f.sinais.find((s) => s.id === 'contrato')?.estado, 'nao_testado')
  assert.ok((f.documentosPagamento?.length ?? 0) > 0, 'documentos de pagamento estruturados')
  assert.ok(f.documentosPagamento?.some((d) => d.tipo === 'empenho'))
})

test('ficha: tabela que falhou vira "sem dados", não "não encontrado"', () => {
  const comFalha: FichaBruta = { ...bruta, relatoriosGestao: { ok: false, erro: 'timeout' } }
  const f = montarFicha(comFalha, 85044, new Date('2026-12-06T12:00:00Z'))
  assert.equal(f.sinais.find((s) => s.id === 'relatorio_gestao')?.estado, 'sem_dados')
})

test('referência da emenda: objeto, CNPJ e datas extraídos da cadeia', () => {
  const ref = referenciaDaFichaBruta(bruta)
  assert.ok(ref)
  assert.ok(ref.objeto.length > 10)
  assert.ok(ref.dataInicio)
  assert.ok(ref.valor && ref.valor > 0)
})
