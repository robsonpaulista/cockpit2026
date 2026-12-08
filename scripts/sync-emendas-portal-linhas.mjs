#!/usr/bin/env node
/**
 * Extrai linhas do ZIP EmendasParlamentares (Portal / dados abertos) para o
 * parlamentar do Cockpit (Jadyel) e grava JSON usado no acompanhamento.
 *
 * Usa principalmente PorFavorecido (município + valor recebido), mais o
 * resumo por código e os planos TE (quando houver).
 *
 * Sem API key. Uso: node scripts/sync-emendas-portal-linhas.mjs
 * Saída: data/emendas-portal-linhas.json
 */

import { createWriteStream } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'

const execFileAsync = promisify(execFile)

const ZIP_URL =
  'https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/emendas-parlamentares/EmendasParlamentares.zip'
const AUTOR_FILTRO = 'JADYEL'
const CODIGO_AUTOR = '4398'
const YEARS = ['2023', '2024', '2025', '2026']
const OUT = path.join(process.cwd(), 'data', 'emendas-portal-linhas.json')

async function downloadZip(dest) {
  const res = await fetch(ZIP_URL)
  if (!res.ok || !res.body) throw new Error(`Download ZIP ${res.status}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest))
}

async function main() {
  const work = path.join(tmpdir(), `emendas-linhas-${Date.now()}`)
  await mkdir(work, { recursive: true })
  const zipPath = path.join(work, 'EmendasParlamentares.zip')

  console.log('1/3 Baixando ZIP do Portal…')
  await downloadZip(zipPath)

  console.log('2/3 Extraindo CSVs…')
  await execFileAsync('unzip', [
    '-o',
    zipPath,
    'EmendasParlamentares.csv',
    'EmendasParlamentares_PorFavorecido.csv',
    'EmendasParlamentares_PlanodeTrabalhoTransferenciasEspeciais.csv',
    'EmendasParlamentares_Parcerias.csv',
    '-d',
    work,
  ])

  console.log(`3/3 Filtrando autor ~ ${AUTOR_FILTRO} / código ${CODIGO_AUTOR}…`)
  const py = `
import csv, json, sys, unicodedata, re
from collections import defaultdict
from datetime import datetime, timezone

work = sys.argv[1]
autor_filtro = sys.argv[2]
codigo_autor = sys.argv[3]
years = set(json.loads(sys.argv[4]))

def norm(s):
    s = unicodedata.normalize('NFD', s or '')
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'\\s+', ' ', s).strip().upper()

def money(s):
    if not s: return 0.0
    try:
        return float(str(s).replace('.','').replace(',','.'))
    except Exception:
        return 0.0

def is_autor(nome, cod=None):
    if codigo_autor and cod and str(cod).strip() == codigo_autor:
        return True
    return autor_filtro in norm(nome or '')

# --- PorFavorecido: agrega por código + município ---
fav = defaultdict(lambda: {
    'valorPago': 0.0, 'autor': None, 'tipoEmenda': None, 'ano': None, 'uf': None, 'meses': 0
})
with open(f'{work}/EmendasParlamentares_PorFavorecido.csv', encoding='latin-1', newline='') as f:
    for row in csv.DictReader(f, delimiter=';'):
        if not is_autor(row.get('Nome do Autor da Emenda'), row.get('Código do Autor da Emenda')):
            continue
        codigo = (row.get('Código da Emenda') or '').strip()
        am = (row.get('Ano/Mês') or '').strip()
        ano = am[:4] if len(am) >= 4 else ''
        if years and ano and ano not in years:
            continue
        mun = (row.get('Município Favorecido') or '').strip() or 'Sem informação'
        key = (codigo, mun, ano)
        g = fav[key]
        g['valorPago'] += money(row.get('Valor Recebido'))
        g['autor'] = (row.get('Nome do Autor da Emenda') or '').strip()
        g['tipoEmenda'] = (row.get('Tipo de Emenda') or '').strip() or None
        g['ano'] = int(ano) if ano.isdigit() else None
        g['uf'] = (row.get('UF Favorecido') or '').strip() or None
        g['meses'] += 1

linhas_fav = []
for (codigo, mun, ano), g in fav.items():
    linhas_fav.append({
        'codigoEmenda': codigo,
        'ano': g['ano'],
        'autor': g['autor'],
        'tipoEmenda': g['tipoEmenda'],
        'funcao': None,
        'subfuncao': None,
        'municipio': mun,
        'uf': g['uf'],
        'valorEmpenhado': None,
        'valorLiquidado': None,
        'valorPago': round(g['valorPago'], 2),
        'numeroAjuste': None,
        'idPlanoAcao': None,
        'origem': 'por_favorecido',
        'meses': g['meses'],
    })

# --- Resumo por código (EmendasParlamentares.csv) ---
linhas_resumo = []
with open(f'{work}/EmendasParlamentares.csv', encoding='latin-1', newline='') as f:
    for row in csv.DictReader(f, delimiter=';'):
        if not is_autor(row.get('Nome do Autor da Emenda')):
            continue
        ano = (row.get('Ano da Emenda') or '').strip()
        if years and ano not in years:
            continue
        linhas_resumo.append({
            'codigoEmenda': (row.get('Código da Emenda') or '').strip(),
            'ano': int(ano) if ano.isdigit() else None,
            'autor': (row.get('Nome do Autor da Emenda') or '').strip(),
            'tipoEmenda': (row.get('Tipo de Emenda') or '').strip() or None,
            'funcao': (row.get('Nome Função') or row.get('Função') or '').strip() or None,
            'subfuncao': (row.get('Nome Subfunção') or '').strip() or None,
            'municipio': (row.get('Município') or '').strip() or None,
            'uf': (row.get('UF') or '').strip() or None,
            'valorEmpenhado': money(row.get('Valor Empenhado')) or None,
            'valorLiquidado': money(row.get('Valor Liquidado')) or None,
            'valorPago': money(row.get('Valor Pago')) or None,
            'numeroAjuste': None,
            'idPlanoAcao': None,
            'origem': 'resumo_emenda',
        })

# --- Planos TE ---
linhas_te = []
with open(f'{work}/EmendasParlamentares_PlanodeTrabalhoTransferenciasEspeciais.csv', encoding='latin-1', newline='') as f:
    for row in csv.DictReader(f, delimiter=';'):
        if not is_autor(row.get('Autor da Emenda')):
            continue
        codigo = (row.get('Emenda Parlamentar') or '').strip()
        ano = codigo[:4] if len(codigo) >= 4 and codigo[:4].isdigit() else ''
        if years and ano and ano not in years:
            continue
        plano = (row.get('Plano de Ação') or '').strip()
        # Ex.: 0903-007441/2024 → tenta extrair id numérico se houver só dígitos no meio
        id_plano = None
        m = re.search(r'-(\\d+)/', plano)
        if m:
            id_plano = int(m.group(1))
        benef = (row.get('Beneficiário') or '').strip()
        mun = benef
        if benef.upper().startswith('MUNICIPIO DE '):
            mun = benef[13:].strip()
        elif benef.upper().startswith('MUNICÍPIO DE '):
            mun = benef[13:].strip()
        linhas_te.append({
            'codigoEmenda': codigo,
            'ano': int(ano) if ano.isdigit() else None,
            'autor': (row.get('Autor da Emenda') or '').strip(),
            'tipoEmenda': 'Emenda Individual - Transferências Especiais',
            'funcao': None,
            'subfuncao': None,
            'municipio': mun or None,
            'uf': (row.get('UF do Beneficiário') or '').strip() or None,
            'valorEmpenhado': money(row.get('Valor')) or None,
            'valorLiquidado': None,
            'valorPago': money(row.get('Valor')) or None,
            'numeroAjuste': None,
            'idPlanoAcao': id_plano,
            'cnpjBeneficiario': (row.get('CNPJ do Beneficiário') or '').strip() or None,
            'planoAcao': plano or None,
            'origem': 'plano_te',
        })

# --- Parcerias (detalhe município × valor — equivalente ao “documentos/parcerias” do site) ---
linhas_par = []
with open(f'{work}/EmendasParlamentares_Parcerias.csv', encoding='latin-1', newline='') as f:
    for row in csv.DictReader(f, delimiter=';'):
        if not is_autor(row.get('Autor da Emenda')):
            continue
        codigo = (row.get('Emenda Parlamentar') or '').strip()
        ano = codigo[:4] if len(codigo) >= 4 and codigo[:4].isdigit() else ''
        if years and ano and ano not in years:
            continue
        mun = (row.get('Município') or '').strip()
        valor = money(row.get('Valor (R$)'))
        linhas_par.append({
            'codigoEmenda': codigo,
            'ano': int(ano) if ano.isdigit() else None,
            'autor': (row.get('Autor da Emenda') or '').strip(),
            'tipoEmenda': None,
            'funcao': None,
            'subfuncao': None,
            'municipio': mun or None,
            'uf': (row.get('UF') or '').strip() or None,
            'valorEmpenhado': valor or None,
            'valorLiquidado': None,
            'valorPago': valor or None,
            'numeroAjuste': (row.get('Código da Parceria') or '').strip() or None,
            'idPlanoAcao': None,
            'cnpjBeneficiario': (row.get('CNPJ Beneficiário (Ente Recebedor)') or '').strip() or None,
            'origem': 'parceria',
        })

linhas = linhas_fav + linhas_resumo + linhas_te + linhas_par
out = {
    'geradoEm': datetime.now(timezone.utc).isoformat(),
    'fonte': 'Portal da Transparência · ZIP (PorFavorecido + resumo + planos TE + Parcerias)',
    'fonteUrl': 'https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares',
    'autorFiltro': autor_filtro,
    'anos': sorted(years),
    'qtd': len(linhas),
    'qtdPorFavorecido': len(linhas_fav),
    'qtdResumo': len(linhas_resumo),
    'qtdPlanosTe': len(linhas_te),
    'qtdParcerias': len(linhas_par),
    'linhas': linhas,
}
print(json.dumps(out, ensure_ascii=False))
`
  const { stdout } = await execFileAsync(
    'python3',
    ['-c', py, work, AUTOR_FILTRO, CODIGO_AUTOR, JSON.stringify(YEARS)],
    { maxBuffer: 128 * 1024 * 1024 },
  )
  const payload = JSON.parse(stdout)
  await mkdir(path.dirname(OUT), { recursive: true })
  await writeFile(OUT, JSON.stringify(payload, null, 2), 'utf8')
  console.log(
    `OK → ${OUT} (${payload.qtd} linhas: ${payload.qtdPorFavorecido} favorecido · ${payload.qtdResumo} resumo · ${payload.qtdPlanosTe} planos TE · ${payload.qtdParcerias} parcerias)`,
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
