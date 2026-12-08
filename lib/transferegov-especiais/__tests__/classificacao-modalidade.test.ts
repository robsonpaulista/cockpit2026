import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  classificarEscopoModalidade,
  familiaColetorPendente,
  familiaUsaPortal,
  familiaUsaTransferegovEspecial,
  roteamentoFontes,
  situacaoAcompanhamento,
} from '@/lib/transferegov-especiais/classificacao-modalidade'

test('RP6 TE explícita → contemplada · coletor Transferegov Especial', () => {
  const r = roteamentoFontes({ bloco: 'Individual RP6 - Transferência Especial', emenda: 'Individual RP6 - TE' })
  assert.equal(r.familia, 'rp6_te')
  assert.equal(r.escopo, 'contemplada')
  assert.equal(r.coletor, 'transferegov_especial')
  assert.equal(familiaUsaTransferegovEspecial(r.familia), true)
  assert.equal(familiaUsaPortal(r.familia), false)
})

test('bancada RP7 → Portal, nunca Transferegov Especial', () => {
  const r = roteamentoFontes({ bloco: 'Bancada RP7', emenda: 'Emenda de bancada estadual' })
  assert.equal(r.familia, 'rp7')
  assert.equal(r.coletor, 'portal_transparencia')
  assert.equal(familiaUsaTransferegovEspecial(r.familia), false)
  assert.equal(familiaUsaPortal(r.familia), true)
})

test('RP8 comissão → Portal', () => {
  const r = roteamentoFontes({ bloco: 'RP8', emenda: 'Emenda de comissão RP8' })
  assert.equal(r.familia, 'rp8')
  assert.equal(familiaUsaPortal(r.familia), true)
})

test('RP2 → SIOP pendente, fora do Especial e do Portal', () => {
  const r = roteamentoFontes({ bloco: 'RP2', emenda: 'Dotação RP2' })
  assert.equal(r.familia, 'rp2')
  assert.equal(r.coletor, 'siop')
  assert.equal(familiaColetorPendente(r.familia), true)
  assert.equal(familiaUsaTransferegovEspecial(r.familia), false)
  assert.equal(familiaUsaPortal(r.familia), false)
})

test('Saúde → Portal', () => {
  const r = roteamentoFontes({ bloco: 'Saúde', emenda: 'Emenda saúde FNS', objeto: 'UBS' })
  assert.equal(r.familia, 'saude')
  assert.equal(r.coletor, 'portal_transparencia')
})

test('RP6 sem TE → Portal (finalidade definida)', () => {
  const r = roteamentoFontes({ bloco: 'Individual RP6', emenda: 'RP6 com finalidade definida' })
  assert.equal(r.familia, 'rp6_finalidade')
  assert.equal(familiaUsaTransferegovEspecial(r.familia), false)
  assert.equal(familiaUsaPortal(r.familia), true)
})

test('campos vazios → modalidade não identificada', () => {
  assert.equal(classificarEscopoModalidade({}), 'nao_identificada')
  assert.equal(roteamentoFontes({}).coletor, 'nenhum')
})

test('situação: fora de TE usa ZIP do Portal (nunca “não encontrada” no Especial)', () => {
  const rp7 = roteamentoFontes({ bloco: 'Bancada RP7', emenda: 'bancada' })
  assert.equal(situacaoAcompanhamento(rp7, 'nao_encontrada'), 'fora_do_escopo')
  assert.equal(situacaoAcompanhamento(rp7, 'nao_encontrada', 'encontrada'), 'portal_encontrada')
  assert.equal(situacaoAcompanhamento(rp7, 'nao_encontrada', 'nao_encontrada'), 'portal_nao_encontrada')
})

test('situação: RP2 sem sync Portal → coletor pendente; com ZIP → vínculo Portal', () => {
  const rp2 = roteamentoFontes({ emenda: 'RP2' })
  assert.equal(situacaoAcompanhamento(rp2, 'nao_encontrada'), 'coletor_nao_implementado')
  assert.equal(situacaoAcompanhamento(rp2, 'nao_encontrada', 'encontrada'), 'portal_encontrada')
})

test('situação: TE sem sync → sem dados; TE sem plano → não encontrada', () => {
  const te = roteamentoFontes({ bloco: 'Individual RP6 - Transferência Especial', emenda: 'TE' })
  assert.equal(situacaoAcompanhamento(te, 'nao_sincronizada'), 'sem_dados')
  assert.equal(situacaoAcompanhamento(te, 'nao_encontrada'), 'nao_encontrada')
  assert.equal(situacaoAcompanhamento(te, 'provavel'), 'provavel')
})
