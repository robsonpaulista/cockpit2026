import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { montarFicha } from '@/lib/transferegov-especiais/ficha'
import { calcularPrazos, faixaDePrazo } from '@/lib/transferegov-especiais/prazos'
import type { FichaBruta } from '@/lib/transferegov-especiais/types'

function fixture(nome: string): FichaBruta {
  return JSON.parse(readFileSync(join(process.cwd(), 'lib/transferegov-especiais/__tests__/fixtures', nome), 'utf8')) as FichaBruta
}

const HOJE = new Date('2026-12-06T12:00:00Z')
const picos = fixture('picos-97625.json')
const wallFerraz = fixture('wall-ferraz-74751.json')
const paesLandim = fixture('paes-landim-85044.json')

function comPlanoTrabalho(b: FichaBruta, situacao: string): FichaBruta {
  if (!b.planosTrabalho.ok) return b
  return { ...b, planosTrabalho: { ok: true, dados: b.planosTrabalho.dados.map((pt) => ({ ...pt, situacao_plano_trabalho: situacao })) } }
}

test('faixas do art. 4º da IN TCU 93/2024', () => {
  assert.equal(faixaDePrazo(2_500_000).meses, 36)
  assert.equal(faixaDePrazo(2_500_000.01).meses, 48)
  assert.equal(faixaDePrazo(5_000_000).meses, 48)
  assert.equal(faixaDePrazo(5_000_000.01).meses, 60)
})

test('Picos 97625: R$ 3,33 mi recebidos em 2026 => 48 meses de 01/01/2027 a 31/12/2030', () => {
  const p = calcularPrazos(picos, HOJE)
  assert.equal(p.legal.estado, 'calculado')
  if (p.legal.estado !== 'calculado') return
  assert.equal(p.legal.meses, 48)
  assert.equal(p.legal.recebimentoEm, '2026-06-22')
  assert.equal(p.legal.inicioContagem, '2027-01-01')
  assert.equal(p.legal.fim, '2030-12-31')
  assert.equal(p.legal.transicao, false)
  assert.equal(p.declarado.estado === 'informado' && p.declarado.fim, '2028-06-22')
})

test('Picos 97625: sem alerta de prazo legal nem de relatório antes do primeiro 30/06 (2027)', () => {
  const f = montarFicha(picos, 97625, HOJE)
  assert.ok(!f.alertas.some((a) => a.id === 'prazo-legal' || a.id === 'teto-referencia'))
  assert.ok(!f.alertas.some((a) => a.id.startsWith('relatorio-')))
  assert.equal(f.prazos.relatorios.estado === 'avaliado' && f.prazos.relatorios.ciclos.length, 0)
})

test('Picos 97625: prazo legal vencido é crítico e ressalva a prorrogação do art. 5º', () => {
  const f = montarFicha(picos, 97625, new Date('2031-02-01T12:00:00Z'))
  const a = f.alertas.find((x) => x.id === 'prazo-legal')
  assert.ok(a)
  assert.equal(a.severidade, 'critico')
  assert.match(a.texto, /31\/12\/2030/)
  assert.match(a.texto, /art\. 5º/)
})

test('prorrogação justificada no plano de trabalho rebaixa o prazo legal vencido para atenção', () => {
  if (!picos.planosTrabalho.ok) throw new Error('fixture')
  const comProrrogacao: FichaBruta = {
    ...picos,
    planosTrabalho: {
      ok: true,
      dados: picos.planosTrabalho.dados.map((pt) => ({
        ...pt,
        ind_justificativa_prorrogacao_paralizacao_pt: true,
        justificativa_prorrogacao_pt: 'Obra embargada por decisão judicial',
      })),
    },
  }
  const f = montarFicha(comProrrogacao, 97625, new Date('2031-02-01T12:00:00Z'))
  const a = f.alertas.find((x) => x.id === 'prazo-legal')
  assert.equal(a?.severidade, 'atencao')
  assert.match(a?.texto ?? '', /paralisação/)
  assert.equal(f.prazos.legal.estado === 'calculado' && f.prazos.legal.prorrogacao?.paralisacao, true)
})

test('Picos 97625: relatório de 30/06/2027 ausente vira atenção sem afirmar descumprimento', () => {
  const f = montarFicha(picos, 97625, new Date('2027-07-15T12:00:00Z'))
  const a = f.alertas.find((x) => x.id === 'relatorio-anual')
  assert.ok(a)
  assert.equal(a.severidade, 'atencao')
  assert.match(a.titulo, /30\/06\/2027/)
  assert.match(a.texto, /não comprova descumprimento/)
})

test('Picos 97625: relatório em elaboração não conta como entregue', () => {
  const comRascunho: FichaBruta = {
    ...picos,
    relatoriosGestao: {
      ok: true,
      dados: [
        {
          id_relatorio_gestao_novo: 1,
          id_plano_acao: 97625,
          data_e_hora_relatorio_gestao_novo: '2027-05-10T10:00:00',
          tipo_relatorio_gestao_novo: 'Parcial',
          valor_executado_relatorio_gestao_novo: 0,
          valor_pendente_relatorio_gestao_novo: 3329272.99,
          situacao_relatorio_gestao_novo: 'EM_ELABORACAO',
        },
      ],
    },
  }
  const p = calcularPrazos(comRascunho, new Date('2027-07-15T12:00:00Z'))
  assert.equal(p.relatorios.estado === 'avaliado' && p.relatorios.ciclos[0]?.situacao, 'em_elaboracao')
})

test('Wall Ferraz 74751: relatório do modelo antigo é reconhecido (não "não localizado")', () => {
  const f = montarFicha(wallFerraz, 74751, HOJE)
  const sinal = f.sinais.find((s) => s.id === 'relatorio_gestao')
  assert.equal(sinal?.estado, 'confirmado')
  assert.match(sinal?.resumo ?? '', /modelo antigo/i)
  assert.ok(!f.alertas.some((a) => /não localizado|nenhum relatório/i.test(`${a.titulo} ${a.texto}`)))
  assert.ok(!f.alertas.some((a) => a.severidade !== 'info' && a.id.startsWith('relatorio-')))
})

test('Wall Ferraz 74751: R$ 2,29 mi recebidos em 03/07/2024 => 36 meses até 31/12/2027', () => {
  const f = montarFicha(wallFerraz, 74751, HOJE)
  assert.equal(f.prazos.legal.estado, 'calculado')
  if (f.prazos.legal.estado !== 'calculado') return
  assert.equal(f.prazos.legal.meses, 36)
  assert.equal(f.prazos.legal.fim, '2027-12-31')
  assert.equal(f.prazos.legal.transicao, false)
  assert.ok(!f.alertas.some((a) => a.id === 'prazo-legal'))
  const aviso = montarFicha(wallFerraz, 74751, new Date('2027-08-01T12:00:00Z')).alertas.find((a) => a.id === 'prazo-legal')
  assert.equal(aviso?.severidade, 'atencao')
})

test('Wall Ferraz 74751: situação "Legado ADPF 854 / NT-TCU" não significa objeto concluído', () => {
  const f = montarFicha(wallFerraz, 74751, HOJE)
  assert.equal(f.prazos.concluido, false)
  assert.match(f.sinais.find((s) => s.id === 'plano_trabalho')?.resumo ?? '', /análise prévia dispensada/)
  assert.ok(!f.sinais.some((s) => /Concluído \(NT TCU\)/.test(s.resumo)))
})

test('objeto concluído só com relatório final disponibilizado pelo ente', () => {
  const relatorio = {
    id_relatorio_gestao_novo: 9,
    id_plano_acao: 97625,
    data_e_hora_relatorio_gestao_novo: '2028-07-01T10:00:00',
    tipo_relatorio_gestao_novo: 'Final',
    valor_executado_relatorio_gestao_novo: 3329272.99,
    valor_pendente_relatorio_gestao_novo: 0,
    situacao_relatorio_gestao_novo: 'DISPONIBILIZADO',
  }
  const enviado: FichaBruta = { ...picos, relatoriosGestao: { ok: true, dados: [relatorio] } }
  const rascunho: FichaBruta = { ...picos, relatoriosGestao: { ok: true, dados: [{ ...relatorio, situacao_relatorio_gestao_novo: 'EM_ELABORACAO' }] } }
  assert.equal(calcularPrazos(enviado, HOJE).concluido, true)
  assert.equal(calcularPrazos(rascunho, HOJE).concluido, false)
})

test('Wall Ferraz 74751: cópia antiga sem a consulta ao modelo antigo não afirma ausência', () => {
  const semAntigos: FichaBruta = { ...wallFerraz }
  delete semAntigos.relatoriosGestaoAntigos
  const f = montarFicha(semAntigos, 74751, HOJE)
  const sinal = f.sinais.find((s) => s.id === 'relatorio_gestao')
  assert.equal(sinal?.estado, 'sem_dados')
  assert.match(sinal?.resumo ?? '', /modelo antigo ainda não foi consultado/)
  assert.ok(!f.alertas.some((a) => a.severidade !== 'info' && a.id.startsWith('relatorio-')))
})

test('Wall Ferraz 74751: falha no endpoint antigo vira "sem dados"', () => {
  const comFalha: FichaBruta = { ...wallFerraz, relatoriosGestaoAntigos: { ok: false, erro: 'timeout' } }
  const f = montarFicha(comFalha, 74751, HOJE)
  assert.equal(f.sinais.find((s) => s.id === 'relatorio_gestao')?.estado, 'sem_dados')
  assert.equal(f.prazos.relatorios.estado, 'sem_dados')
})

test('transição do art. 8º: recebimento antes de 18/01/2024 conta a partir de 02/01/2025', () => {
  if (!wallFerraz.ordensBancarias.ok) throw new Error('fixture')
  const antigo: FichaBruta = comPlanoTrabalho(
    {
      ...wallFerraz,
      ordensBancarias: { ok: true, dados: wallFerraz.ordensBancarias.dados.map((o) => ({ ...o, data_emissao_ob: '2023-08-10' })) },
    },
    'APROVADO',
  )
  const p = calcularPrazos(antigo, HOJE)
  assert.equal(p.legal.estado, 'calculado')
  if (p.legal.estado !== 'calculado') return
  assert.equal(p.legal.transicao, true)
  assert.equal(p.legal.inicioContagem, '2025-01-02')
  assert.equal(p.legal.fim, '2028-01-01')
  assert.equal(p.relatorios.estado === 'avaliado' && p.relatorios.ciclos[0]?.marco, '2025-06-30')
})

test('Paes Landim 85044: prazo declarado segue crítico; legal até 31/12/2028; relatório final com aplicabilidade a confirmar', () => {
  const f = montarFicha(paesLandim, 85044, HOJE)
  assert.equal(f.alertas.find((a) => a.id === 'prazo-declarado')?.severidade, 'critico')
  assert.equal(f.prazos.legal.estado === 'calculado' && f.prazos.legal.fim, '2028-12-31')
  const final = f.alertas.find((a) => a.id === 'relatorio-final')
  assert.ok(final)
  assert.equal(final.severidade, 'info')
  assert.match(final.texto, /aplicabilidade a confirmar/)
  const ciclo = f.prazos.relatorios.estado === 'avaliado' ? f.prazos.relatorios.ciclos.at(-1) : undefined
  assert.equal(ciclo?.marco, '2026-06-30')
  assert.equal(ciclo?.situacao, 'localizado')
})

test('sem OB: prazo legal não calculável, sem alerta legal', () => {
  const semOb: FichaBruta = { ...picos, ordensBancarias: { ok: true, dados: [] } }
  const f = montarFicha(semOb, 97625, HOJE)
  assert.equal(f.prazos.legal.estado, 'nao_calculavel')
  assert.ok(!f.alertas.some((a) => a.id === 'prazo-legal'))
})
