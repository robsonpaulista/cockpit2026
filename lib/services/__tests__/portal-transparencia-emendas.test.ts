import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  casarEmendaComPortal,
  montarResultadoPortal,
  normalizarEmendaPortal,
} from '@/lib/services/portal-transparencia-emendas'
import {
  familiaUsaPortal,
  familiaUsaTransferegovEspecial,
  roteamentoFontes,
} from '@/lib/transferegov-especiais/classificacao-modalidade'

test('casarEmendaComPortal: município + valor + ano', () => {
  const lista = [
    normalizarEmendaPortal({
      codigoEmenda: '202443980099',
      ano: 2024,
      municipio: 'Oeiras',
      valorPago: 500000,
      valorEmpenhado: 500000,
    }),
    normalizarEmendaPortal({
      codigoEmenda: '202443980088',
      ano: 2024,
      municipio: 'Teresina',
      valorPago: 500000,
    }),
  ]
  const hits = casarEmendaComPortal(
    {
      id: '1',
      emenda: 'Saúde RP7',
      exercicio: 2024,
      municipio_beneficiario: 'Oeiras',
      valor_indicado: null,
      valor_empenhado: null,
      valor_pago: 500000,
    },
    lista,
  )
  assert.equal(hits.length, 1)
  assert.equal(hits[0]?.codigoEmenda, '202443980099')
})

test('casarEmendaComPortal: prioriza código oficial no nome da emenda', () => {
  const lista = [
    normalizarEmendaPortal({
      codigoEmenda: '202443980007',
      ano: 2025,
      municipio: 'Miguel Alves',
      valorPago: 1188000,
    }),
  ]
  const hits = casarEmendaComPortal(
    {
      id: '1',
      emenda: '43980007 - TE',
      exercicio: 2025,
      municipio_beneficiario: 'Outro Município',
      valor_indicado: null,
      valor_empenhado: null,
      valor_pago: 1,
    },
    lista,
  )
  assert.equal(hits.length, 1)
  assert.equal(hits[0]?.codigoEmenda, '202443980007')
})

test('casarEmendaComPortal: PRF casa por valor no resumo (como no site do Portal)', () => {
  const lista = [
    {
      ...normalizarEmendaPortal({
        codigoEmenda: '202543980003',
        ano: 2025,
        municipio: 'Sem informação',
        valorEmpenhado: 499998.49,
        funcao: 'Segurança pública',
      }),
      origem: 'resumo_emenda',
    },
  ]
  const hits = casarEmendaComPortal(
    {
      id: '1',
      emenda: 'Individual',
      exercicio: 2025,
      municipio_beneficiario: 'PRF',
      valor_indicado: null,
      valor_empenhado: 499999,
      valor_pago: 499999,
    },
    lista,
  )
  assert.equal(hits.length, 1)
  assert.equal(hits[0]?.codigoEmenda, '202543980003')
})

test('montarResultadoPortal: nao_encontrada quando não casa', () => {
  const r = montarResultadoPortal(
    {
      id: '1',
      emenda: 'Bancada',
      exercicio: 2025,
      municipio_beneficiario: 'Picos',
      valor_indicado: null,
      valor_empenhado: null,
      valor_pago: 1000,
    },
    [],
  )
  assert.equal(r.estado, 'nao_encontrada')
})

test('roteamento: RP7/Saúde usam Portal; TE usa Especial; RP2 não usa nenhum dos dois', () => {
  const te = roteamentoFontes({ bloco: 'Individual RP6 - Transferência Especial', emenda: 'TE' })
  const rp7 = roteamentoFontes({ bloco: 'Bancada RP7', emenda: 'bancada' })
  const saude = roteamentoFontes({ bloco: 'Saúde', emenda: 'MAC' })
  const rp2 = roteamentoFontes({ emenda: 'RP2' })

  assert.equal(familiaUsaTransferegovEspecial(te.familia), true)
  assert.equal(familiaUsaPortal(te.familia), false)

  assert.equal(familiaUsaTransferegovEspecial(rp7.familia), false)
  assert.equal(familiaUsaPortal(rp7.familia), true)

  assert.equal(familiaUsaPortal(saude.familia), true)
  assert.equal(familiaUsaTransferegovEspecial(rp2.familia), false)
  assert.equal(familiaUsaPortal(rp2.familia), false)
})
