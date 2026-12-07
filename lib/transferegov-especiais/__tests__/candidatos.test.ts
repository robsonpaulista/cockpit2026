import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  avaliarCandidato,
  avaliarFinanceiro,
  avaliarOrigem,
  avaliarTemporal,
  localidadesDoTexto,
  type BaseCandidato,
  type ReferenciaEmenda,
} from '@/lib/transferegov-especiais/candidatos'

const refQuadra: ReferenciaEmenda = {
  valor: 400000,
  objeto: 'Construção de quadra poliesportiva na localidade Cruz, zona rural',
  cnpj: '06554000000100',
  municipio: 'Piracuruca',
  codigoEmenda: '202443980001',
  dataInicio: '2024-06-10',
  dataFimExecucao: '2025-12-31',
}

function base(p: Partial<BaseCandidato>): BaseCandidato {
  return { fonte: 'pncp', id: 'x', tipo: 'licitacao', titulo: 'Edital', descricao: '', valor: null, data: '2024-09-01', situacao: null, url: null, ...p }
}

test('show artístico numa quadra é descartado (falso positivo histórico)', () => {
  const texto = 'Contratação de show artístico com banda para o aniversário do município na quadra poliesportiva'
  const r = avaliarCandidato(refQuadra, base({ descricao: texto }), texto, { executorConfere: true })
  assert.ok('descarte' in r)
  assert.equal(r.descarte, 'natureza_incompativel')
})

test('combustível/material de consumo sem natureza de obra é descartado', () => {
  const texto = 'Aquisição de combustível para a frota municipal'
  const r = avaliarCandidato(refQuadra, base({ descricao: texto }), texto, { executorConfere: true })
  assert.ok('descarte' in r)
})

test('quadra no povoado Cruz: mesma natureza + localidade => forte, mesmo sem valor', () => {
  const texto = 'Construção de quadra poliesportiva no povoado Cruz'
  const r = avaliarCandidato(refQuadra, base({ descricao: texto, valor: null }), texto, { executorConfere: true })
  assert.ok('candidato' in r)
  assert.deepEqual(r.candidato.criterios.localidadesEmComum, ['cruz'])
  assert.equal(r.candidato.criterios.financeiro, 'indisponivel')
  assert.equal(r.candidato.nivel, 'forte')
})

test('merenda escolar não é candidata para construção de escola', () => {
  const ref: ReferenciaEmenda = { ...refQuadra, objeto: 'Construção de Escola Municipal em Pedro II', municipio: 'Pedro II' }
  const texto = 'Aquisição de gêneros alimentícios para merenda escolar da rede municipal'
  const r = avaliarCandidato(ref, base({ descricao: texto, valor: 1_700_000 }), texto, { executorConfere: true })
  assert.ok('descarte' in r)
  assert.equal(r.descarte, 'natureza_incompativel')
})

test('fornecimento de material escolar não é candidato para obra de escola (ação diferente)', () => {
  const ref: ReferenciaEmenda = { ...refQuadra, objeto: 'Construção de Escola Municipal em Pedro II', municipio: 'Pedro II' }
  const texto = 'Registro de preços para fornecimento de mobiliário escolar'
  const r = avaliarCandidato(ref, base({ descricao: texto }), texto, { executorConfere: true })
  assert.ok('descarte' in r)
})

test('equipamentos de saúde não casam com equipamentos para poços', () => {
  const ref: ReferenciaEmenda = { ...refQuadra, objeto: 'Perfuração de 5 poços artesianos. Aquisição de equipamentos para poços', municipio: 'Itaueira' }
  const saude = 'Aquisição de equipamentos para unidade básica de saúde'
  const r = avaliarCandidato(ref, base({ descricao: saude }), saude, { executorConfere: true })
  assert.ok('descarte' in r)
  const pocos = 'Registro de preços para perfuração de poços artesianos'
  const ok = avaliarCandidato(ref, base({ descricao: pocos }), pocos, { executorConfere: true })
  assert.ok('candidato' in ok)
})

test('valor é indicador: obra maior que a emenda (outras fontes) continua candidata', () => {
  const texto = 'Construção de quadra poliesportiva no povoado Cruz'
  const r = avaliarCandidato(refQuadra, base({ descricao: texto, valor: 1_200_000 }), texto, { executorConfere: true })
  assert.ok('candidato' in r)
  assert.equal(r.candidato.criterios.financeiro, 'plausivel')
})

test('mesmo tema sem sinal específico nunca é "forte"', () => {
  const texto = 'Construção de quadra poliesportiva coberta no bairro Centro'
  const r = avaliarCandidato(refQuadra, base({ descricao: texto, valor: 900000 }), texto, { executorConfere: true })
  assert.ok('candidato' in r)
  assert.notEqual(r.candidato.nivel, 'forte')
})

test('origem divergente (convênio FNDE) reduz a pontuação', () => {
  const texto = 'Construção de quadra poliesportiva no povoado Cruz'
  const semOrigem = avaliarCandidato(refQuadra, base({ descricao: texto }), texto, { executorConfere: true })
  const divergente = avaliarCandidato(refQuadra, base({ descricao: texto }), texto, {
    executorConfere: true,
    textoOrigem: `${texto} - recursos do FNDE`,
  })
  assert.ok('candidato' in semOrigem && 'candidato' in divergente)
  assert.equal(divergente.candidato.criterios.origem, 'divergente')
  assert.ok(divergente.candidato.pontuacao < semOrigem.candidato.pontuacao)
})

test('origem compatível quando cita o código da emenda ou transferência especial', () => {
  assert.equal(avaliarOrigem('Recurso da transferência especial', null).origem, 'compativel')
  assert.equal(avaliarOrigem('emenda 202443980001', '202443980001').origem, 'compativel')
  assert.equal(avaliarOrigem('Convênio nº 123 FUNASA', null).origem, 'divergente')
})

test('licitação que cita número de convênio tem origem divergente (caso real de Paes Landim)', () => {
  const textos = [
    'Contratação de empresa de engenharia para recuperação de estradas vicinais na zona rural do município de Paes Landim-PI. Convênio no 950939/2023',
    'Adequação de estrada vicinal. Convênio nº 938971/2022',
    'Pavimentação. CONVENIO 945718/2023',
  ]
  for (const t of textos) assert.equal(avaliarOrigem(t, null).origem, 'divergente', t)
  assert.equal(avaliarOrigem('Recuperação de estradas vicinais na zona rural', null).origem, 'desconhecida')
})

test('janela temporal: muito antes do empenho ou muito depois do fim é incompatível', () => {
  assert.equal(avaliarTemporal(refQuadra, '2022-01-01'), 'incompativel')
  assert.equal(avaliarTemporal(refQuadra, '2024-01-15'), 'compativel')
  assert.equal(avaliarTemporal(refQuadra, '2027-06-01'), 'incompativel')
  assert.equal(avaliarTemporal(refQuadra, null), 'indisponivel')
})

test('faixas financeiras', () => {
  assert.equal(avaliarFinanceiro(100000, 100000.5), 'exato')
  assert.equal(avaliarFinanceiro(100000, 108000), 'proximo')
  assert.equal(avaliarFinanceiro(100000, 350000), 'plausivel')
  assert.equal(avaliarFinanceiro(100000, 5_000_000), 'atipico')
  assert.equal(avaliarFinanceiro(100000, null), 'indisponivel')
})

test('localidades citadas no objeto', () => {
  assert.deepEqual(localidadesDoTexto('Recuperação de estrada vicinal na localidade Cruz', 'Piracuruca'), ['cruz'])
  assert.deepEqual(localidadesDoTexto('Obra na sede do município', 'Piracuruca'), [])
})
