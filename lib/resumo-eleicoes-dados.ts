/** Tipos e agregações das tabelas por cargo (Resumo Eleições / Ficha de Atendimento). */

export interface ResultadoEleicao {
  uf: string
  municipio: string
  codigoCargo: string
  cargo: string
  numeroUrna: string
  nomeCandidato: string
  nomeUrnaCandidato: string
  partido: string
  coligacao: string
  turno: string
  situacao: string
  dataUltimaTotalizacao: string
  ue: string
  sequencialCandidato: string
  tipoDestinacaoVotos: string
  sequencialEleicao: string
  anoEleicao: string
  regiao: string
  percentualVotosValidos: string
  quantidadeVotosNominais: string
  quantidadeVotosConcorrentes: string
}

export interface PartidoResumoEleicao {
  partido: string
  votos: number
  eleitos: number
}

export const CANDIDATO_FEDERAL_DESTAQUE = 'JADYEL DA JUPI'
/** Nº de urna do federal em destaque nas tabelas 2026 (Jadyel). */
export const CANDIDATO_FEDERAL_NUMERO_2026 = '1000'

export type AnoVotacaoPartido = '2024' | '2026'

export function parseVotosEleicao(value: string): number {
  const parsed = Number.parseInt(value || '0', 10)
  return Number.isNaN(parsed) ? 0 : parsed
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Nome de urna sem nº embutido — só exibição; matching continua em numeroUrna / nomeUrnaCandidato. */
export function nomeCandidatoResumoExibicao(
  nomeUrnaCandidato: string,
  numeroUrna?: string,
): string {
  let nome = String(nomeUrnaCandidato ?? '').trim()
  if (!nome) return nome

  const nr = String(numeroUrna ?? '').replace(/\D/g, '')
  if (nr) {
    nome = nome.replace(new RegExp(`^${escapeRegExp(nr)}\\s*`, 'i'), '').trim()
    nome = nome.replace(new RegExp(`\\s+${escapeRegExp(nr)}$`, 'i'), '').trim()
  }

  nome = nome.replace(/\s+\d{2,5}$/, '').trim()
  nome = nome.replace(/^\d{2,5}\s+/, '').trim()

  return nome
}

export function includesNormalizedCargo(source: string, term: string): boolean {
  return source.toLowerCase().includes(term.toLowerCase())
}

/** Normaliza situação/cargo para comparação (sem acento). */
export function normalizeSituacaoEleicao(source: string): string {
  return String(source || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Situação de eleito de fato (TSE: ELEITO, ELEITO POR QP, ELEITO POR MÉDIA…).
 * Não confunde com "Não eleito" (substring "eleito").
 */
export function isSituacaoEleito(situacao: string): boolean {
  const n = normalizeSituacaoEleicao(situacao)
  if (!n) return false
  if (/\bnao\s+eleito\b/.test(n)) return false
  return /\beleito\b/.test(n)
}

export type SiglaSituacao = { sigla: 'E' | 'S' | 'N' | '—'; tom: 'amarelo' | 'verde' | 'neutro' }

/** Situação em uma letra (E eleito · S suplente · N não eleito), para quadros estreitos. */
export function siglaSituacao(situacao: string): SiglaSituacao {
  if (isSituacaoEleito(situacao)) return { sigla: 'E', tom: 'amarelo' }
  const texto = situacao.trim()
  if (/suplente/i.test(texto)) return { sigla: 'S', tom: 'verde' }
  if (!texto || texto.startsWith('#')) return { sigla: '—', tom: 'neutro' }
  return { sigla: 'N', tom: 'neutro' }
}

export function filtrarDeputadoEstadual2022(dados: ResultadoEleicao[]): ResultadoEleicao[] {
  return dados
    .filter((item) => includesNormalizedCargo(item.cargo, 'estadual') && item.anoEleicao === '2022')
    .sort((a, b) => parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais))
}

export function filtrarDeputadoFederal2022(dados: ResultadoEleicao[]): ResultadoEleicao[] {
  return dados
    .filter((item) => includesNormalizedCargo(item.cargo, 'federal') && item.anoEleicao === '2022')
    .sort((a, b) => parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais))
}

export function filtrarDeputadoEstadual2026(dados: ResultadoEleicao[]): ResultadoEleicao[] {
  return dados
    .filter((item) => includesNormalizedCargo(item.cargo, 'estadual') && item.anoEleicao === '2026')
    .sort((a, b) => parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais))
}

export function filtrarDeputadoFederal2026(dados: ResultadoEleicao[]): ResultadoEleicao[] {
  return dados
    .filter((item) => includesNormalizedCargo(item.cargo, 'federal') && item.anoEleicao === '2026')
    .sort((a, b) => parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais))
}

export function filtrarPrefeito2024(dados: ResultadoEleicao[]): ResultadoEleicao[] {
  return dados
    .filter((item) => includesNormalizedCargo(item.cargo, 'prefeito') && item.anoEleicao === '2024')
    .sort((a, b) => parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais))
}

export function filtrarVereador2024(dados: ResultadoEleicao[]): ResultadoEleicao[] {
  return dados
    .filter((item) => includesNormalizedCargo(item.cargo, 'vereador') && item.anoEleicao === '2024')
    .sort((a, b) => parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais))
}

function cargoNormalizado(item: ResultadoEleicao): string {
  return normalizeSituacaoEleicao(item.cargo)
}

/** Top N do cargo no município, no ano mais recente disponível entre os filtrados. */
export function topCandidatosCargo(
  dados: ResultadoEleicao[],
  predicado: (item: ResultadoEleicao) => boolean,
  limite: number,
): ResultadoEleicao[] {
  const filtrados = dados.filter(predicado)
  if (filtrados.length === 0 || limite <= 0) return []
  const anoMaisRecente = filtrados
    .map((item) => Number.parseInt(item.anoEleicao || '0', 10))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => b - a)[0]
  const doAno =
    anoMaisRecente != null
      ? filtrados.filter((item) => Number.parseInt(item.anoEleicao || '0', 10) === anoMaisRecente)
      : filtrados
  return [...doAno]
    .sort(
      (a, b) =>
        parseVotosEleicao(b.quantidadeVotosNominais) - parseVotosEleicao(a.quantidadeVotosNominais) ||
        nomeCandidatoResumoExibicao(a.nomeUrnaCandidato, a.numeroUrna).localeCompare(
          nomeCandidatoResumoExibicao(b.nomeUrnaCandidato, b.numeroUrna),
          'pt-BR',
        ),
    )
    .slice(0, limite)
}

export function filtrarSenadores(dados: ResultadoEleicao[], limite = 2): ResultadoEleicao[] {
  return topCandidatosCargo(
    dados,
    (item) => /\bsenador\b/.test(cargoNormalizado(item)),
    limite,
  )
}

export function filtrarGovernadores(dados: ResultadoEleicao[], limite = 1): ResultadoEleicao[] {
  return topCandidatosCargo(
    dados,
    (item) => {
      const cargo = cargoNormalizado(item)
      return /\bgovernador\b/.test(cargo) && !/\bvice\b/.test(cargo)
    },
    limite,
  )
}

/** Presidente da República (não confundir com presidente da câmara). */
export function filtrarPresidentes(dados: ResultadoEleicao[], limite = 1): ResultadoEleicao[] {
  return topCandidatosCargo(
    dados,
    (item) => {
      const cargo = cargoNormalizado(item)
      return /\bpresidente\b/.test(cargo) && !/\bcamara\b/.test(cargo)
    },
    limite,
  )
}

/* Ascensão e queda: a mesma pessoa (pelo nome civil) entre eleições, mesmo trocando de cargo. */

export const ANOS_MOVIMENTO_CANDIDATOS = ['2022', '2024', '2026'] as const

export type ParticipacaoCandidato = {
  ano: string
  cargo: string
  votos: number
  /** Quando a base comparada é de outra pessoa (herança de votação). */
  origem?: string
}

export type MovimentoCandidato = {
  chave: string
  nomeUrna: string
  partido: string
  anterior: ParticipacaoCandidato
  atual: ParticipacaoCandidato
  /** Todas as participações no município, da mais antiga para a mais recente. */
  trajetoria: ParticipacaoCandidato[]
  diferenca: number
  /** null quando a participação anterior teve 0 votos. */
  variacaoPct: number | null
}

export type EstreanteCandidato = {
  chave: string
  nomeUrna: string
  partido: string
  cargo: string
  votos: number
  /** Fatia dos votos do cargo no município. */
  pctCargo: number
}

export type MovimentosCandidatos = {
  subidas: MovimentoCandidato[]
  quedas: MovimentoCandidato[]
  estreantes: EstreanteCandidato[]
}

const ANO_ESTREIA = '2026'

const chavePessoa = (item: ResultadoEleicao): string =>
  normalizeSituacaoEleicao(item.nomeCandidato || item.nomeUrnaCandidato)

/**
 * Georgiano era deputado estadual em 2022 e assumiu a cadeira federal do pai.
 * A comparação usa a votação de Júlio Cesar (dep. federal eleito em 2022) na mesma cidade.
 */
function ehGeorgiano(urna: string, civil: string): boolean {
  return urna === 'georgiano' || civil.startsWith('georgiano fernandes lima')
}

function ehJulioCesarFederal2022(item: ResultadoEleicao): boolean {
  if (item.anoEleicao !== '2022' || !includesNormalizedCargo(item.cargo, 'federal')) return false
  const urna = normalizeSituacaoEleicao(nomeCandidatoResumoExibicao(item.nomeUrnaCandidato, item.numeroUrna))
  const civil = normalizeSituacaoEleicao(item.nomeCandidato)
  if (/\bfilho\b|\bleite\b|\barcoverde\b/.test(`${urna} ${civil}`)) return false
  if (item.situacao && !isSituacaoEleito(item.situacao)) return false
  return urna === 'julio cesar' || civil === 'julio cesar' || civil.startsWith('julio cesar de carvalho lima')
}

function votosJulioCesarFederal2022(dados: ResultadoEleicao[]): { cargo: string; votos: number } {
  let votos = 0
  let cargo = 'Deputado Federal'
  for (const item of dados) {
    if (!ehJulioCesarFederal2022(item)) continue
    votos += parseVotosEleicao(item.quantidadeVotosNominais)
    cargo = item.cargo || cargo
  }
  return { cargo, votos }
}

/**
 * Anyara Santos estreia no estadual em 2026 herdando a base do marido,
 * Pablo Santos (dep. estadual eleito em 2022; urna "Dr Pablo Santos" / civil PABLO DANTAS…).
 */
function ehAnyaraSantos(urna: string, civil: string): boolean {
  return (
    urna === 'anyara santos' ||
    urna === 'anyara' ||
    civil.startsWith('anyara soares aires santos') ||
    civil.startsWith('anyara santos')
  )
}

function ehPabloSantosNome(urna: string, civil: string): boolean {
  const blob = `${urna} ${civil}`.trim()
  if (!blob) return false
  if (civil.startsWith('pablo dantas') || urna.startsWith('pablo dantas')) return true
  if (urna === 'dr pablo santos' || urna === 'pablo santos') return true
  if (civil === 'pablo santos' || civil.startsWith('pablo santos')) return true
  // Planilha às vezes traz o nome civil no campo de urna.
  return /\bpablo\b/.test(blob) && /\bsantos\b/.test(blob) && !/\bsindo\b/.test(blob)
}

function ehPabloSantosEstadual2022(item: ResultadoEleicao): boolean {
  if (item.anoEleicao !== '2022' || !includesNormalizedCargo(item.cargo, 'estadual')) return false
  const urna = normalizeSituacaoEleicao(nomeCandidatoResumoExibicao(item.nomeUrnaCandidato, item.numeroUrna))
  const civil = normalizeSituacaoEleicao(item.nomeCandidato)
  if (item.situacao && !isSituacaoEleito(item.situacao)) return false
  const nr = String(item.numeroUrna || '').replace(/\D/g, '')
  // Mesmo nº de urna que a Anyara usa em 2026 (15199).
  if (nr === '15199') return true
  return ehPabloSantosNome(urna, civil)
}

function votosPabloSantosEstadual2022(dados: ResultadoEleicao[]): { cargo: string; votos: number } {
  let votos = 0
  let cargo = 'Deputado Estadual'
  for (const item of dados) {
    if (!ehPabloSantosEstadual2022(item)) continue
    votos += parseVotosEleicao(item.quantidadeVotosNominais)
    cargo = item.cargo || cargo
  }
  return { cargo, votos }
}

/**
 * Compara as duas participações mais recentes de cada pessoa no município.
 * Destacável = diferença de ao menos 1% dos votos do maior cargo da cidade (mín. 50) e de 20% sobre a anterior.
 * Estreantes = votação de 2026 acima desse mesmo mínimo, sem disputa anterior na base (2020 a 2024).
 * `dados` traz só o município; `jaDisputaramNoEstado` cobre quem disputou em outra cidade.
 * Sem esse conjunto, a lista de estreantes fica vazia para não apontar falsos outsiders.
 */
export function movimentosCandidatos(
  dados: ResultadoEleicao[],
  { limite = 8, jaDisputaramNoEstado }: { limite?: number; jaDisputaramNoEstado?: ReadonlySet<string> | null } = {},
): MovimentosCandidatos {
  const anos = new Set<string>(ANOS_MOVIMENTO_CANDIDATOS)
  type Participacao = ParticipacaoCandidato & { nomeUrna: string; partido: string }
  const pessoas = new Map<string, Map<string, Participacao>>()
  const totalPorCargoAno = new Map<string, number>()
  const jaDisputou = new Set<string>()

  for (const item of dados) {
    const chave = chavePessoa(item)
    if (!chave) continue
    if (item.anoEleicao < ANO_ESTREIA) jaDisputou.add(chave)
    if (!anos.has(item.anoEleicao)) continue
    const votos = parseVotosEleicao(item.quantidadeVotosNominais)
    const cargoAno = `${item.anoEleicao}|${item.cargo}`
    totalPorCargoAno.set(cargoAno, (totalPorCargoAno.get(cargoAno) ?? 0) + votos)

    const porAno = pessoas.get(chave) ?? new Map<string, Participacao>()
    const existente = porAno.get(item.anoEleicao)
    porAno.set(item.anoEleicao, {
      ano: item.anoEleicao,
      cargo: existente?.cargo ?? item.cargo,
      votos: (existente?.votos ?? 0) + votos,
      nomeUrna: existente?.nomeUrna ?? nomeCandidatoResumoExibicao(item.nomeUrnaCandidato, item.numeroUrna),
      partido: existente?.partido ?? item.partido,
    })
    pessoas.set(chave, porAno)
  }

  const maiorTotal = Math.max(0, ...totalPorCargoAno.values())
  const minimo = Math.max(50, Math.round(maiorTotal * 0.01))
  const movimentos: MovimentoCandidato[] = []
  const estreantes: EstreanteCandidato[] = []

  // Doadores de base: a trajetória 2022→2024 deles cede lugar à herança 2022→herdeiro 2026.
  let temAnyaraEstadual2026 = false
  let temGeorgianoFederal2026 = false
  for (const [chave, porAno] of pessoas) {
    const estreia = porAno.get(ANO_ESTREIA)
    if (!estreia) continue
    const urna = normalizeSituacaoEleicao(estreia.nomeUrna)
    if (ehAnyaraSantos(urna, chave) && includesNormalizedCargo(estreia.cargo, 'estadual')) {
      temAnyaraEstadual2026 = true
    }
    if (ehGeorgiano(urna, chave) && includesNormalizedCargo(estreia.cargo, 'federal')) {
      temGeorgianoFederal2026 = true
    }
  }

  for (const [chave, porAno] of pessoas) {
    const participacoes = [...porAno.values()].sort((a, b) => a.ano.localeCompare(b.ano))
    const estreia = porAno.get(ANO_ESTREIA)
    const urnaEstreia = estreia ? normalizeSituacaoEleicao(estreia.nomeUrna) : ''
    const herdaBaseDoPai =
      !!estreia &&
      ehGeorgiano(urnaEstreia, chave) &&
      includesNormalizedCargo(estreia.cargo, 'federal')
    const herdaBaseDoMarido =
      !!estreia &&
      ehAnyaraSantos(urnaEstreia, chave) &&
      includesNormalizedCargo(estreia.cargo, 'estadual')
    const herdaBase = herdaBaseDoPai || herdaBaseDoMarido

    // Herança de base (pai/marido) não é estreia política — sai do quadro de estreantes.
    if (
      jaDisputaramNoEstado &&
      estreia &&
      !herdaBase &&
      participacoes.length === 1 &&
      !jaDisputou.has(chave) &&
      !jaDisputaramNoEstado.has(chave) &&
      estreia.votos >= minimo
    ) {
      const totalCargo = totalPorCargoAno.get(`${ANO_ESTREIA}|${estreia.cargo}`) ?? 0
      estreantes.push({
        chave,
        nomeUrna: estreia.nomeUrna,
        partido: estreia.partido,
        cargo: estreia.cargo,
        votos: estreia.votos,
        pctCargo: totalCargo > 0 ? (estreia.votos / totalCargo) * 100 : 0,
      })
    }
    const atual = participacoes[participacoes.length - 1]
    const urnaAtual = normalizeSituacaoEleicao(atual.nomeUrna)

    // Pablo/Júlio doam a base ao herdeiro 2026 — não comparar o doador com 2024.
    if (
      !herdaBase &&
      ((temAnyaraEstadual2026 && ehPabloSantosNome(urnaAtual, chave)) ||
        (temGeorgianoFederal2026 &&
          (urnaAtual === 'julio cesar' ||
            chave === 'julio cesar' ||
            chave.startsWith('julio cesar de carvalho lima'))))
    ) {
      continue
    }

    if (participacoes.length < 2 && !herdaBase) continue
    let anterior = participacoes.length >= 2 ? participacoes[participacoes.length - 2] : atual
    let origem: string | undefined
    if (herdaBaseDoPai) {
      const basePai = votosJulioCesarFederal2022(dados)
      anterior = {
        ano: '2022',
        cargo: basePai.cargo,
        votos: basePai.votos,
        nomeUrna: atual.nomeUrna,
        partido: atual.partido,
      }
      origem = 'Júlio Cesar'
    } else if (herdaBaseDoMarido) {
      const baseMarido = votosPabloSantosEstadual2022(dados)
      anterior = {
        ano: '2022',
        cargo: baseMarido.cargo,
        votos: baseMarido.votos,
        nomeUrna: atual.nomeUrna,
        partido: atual.partido,
      }
      origem = 'Pablo Santos'
    }
    const diferenca = atual.votos - anterior.votos
    const variacaoPct = anterior.votos > 0 ? (diferenca / anterior.votos) * 100 : null
    // Match de herança sempre aparece; demais candidaturas seguem o filtro de destaque.
    if (!herdaBase) {
      if (Math.abs(diferenca) < minimo) continue
      if (variacaoPct !== null && Math.abs(variacaoPct) < 20) continue
    }
    const semRotulo = ({ ano, cargo, votos }: Participacao): ParticipacaoCandidato => ({ ano, cargo, votos })
    movimentos.push({
      chave,
      nomeUrna: atual.nomeUrna,
      partido: atual.partido,
      anterior: { ...semRotulo(anterior), ...(origem ? { origem } : {}) },
      atual: semRotulo(atual),
      trajetoria: participacoes.map(semRotulo),
      diferenca,
      variacaoPct,
    })
  }

  const porTamanho = (a: MovimentoCandidato, b: MovimentoCandidato) => Math.abs(b.diferenca) - Math.abs(a.diferenca)
  return {
    subidas: movimentos.filter((m) => m.diferenca > 0).sort(porTamanho).slice(0, limite),
    quedas: movimentos.filter((m) => m.diferenca < 0).sort(porTamanho).slice(0, limite),
    estreantes: estreantes.sort((a, b) => b.votos - a.votos).slice(0, limite),
  }
}

/**
 * Agrega votos por partido no município.
 * 2026: só cargos de deputado; 2024: vereador + prefeito (sem vice).
 */
export function agruparPartidoPorAno(
  dados: ResultadoEleicao[],
  ano: AnoVotacaoPartido,
): PartidoResumoEleicao[] {
  const grouped = new Map<string, PartidoResumoEleicao>()

  for (const item of dados) {
    const cargo = item.cargo
    const entra =
      ano === '2026'
        ? item.anoEleicao === '2026' && includesNormalizedCargo(cargo, 'deputado')
        : item.anoEleicao === '2024' &&
          (includesNormalizedCargo(cargo, 'vereador') ||
            (includesNormalizedCargo(cargo, 'prefeito') && !includesNormalizedCargo(cargo, 'vice')))
    if (!entra) continue
    const key = item.partido || '-'
    const current = grouped.get(key) || { partido: key, votos: 0, eleitos: 0 }
    current.votos += parseVotosEleicao(item.quantidadeVotosNominais)
    if (isSituacaoEleito(item.situacao)) {
      current.eleitos += 1
    }
    grouped.set(key, current)
  }

  return Array.from(grouped.values()).sort((a, b) => b.votos - a.votos)
}

export function agruparPartido2024(dados: ResultadoEleicao[]): PartidoResumoEleicao[] {
  return agruparPartidoPorAno(dados, '2024')
}

export interface HistoricoEleitoralItem {
  anoEleicao: string
  cargo: string
  numeroUrna: string
  partido: string
  votos: number
  situacaoLabel: 'Eleito' | 'Suplente' | 'Não eleito' | '—'
  situacaoTom: 'amarelo' | 'verde' | 'neutro'
  situacaoOriginal: string
}

function normalizarNomeHistorico(valor: string): string {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
}

export function classificarSituacaoHistorico(situacao: string): {
  label: 'Eleito' | 'Suplente' | 'Não eleito' | '—'
  tom: 'amarelo' | 'verde' | 'neutro'
} {
  if (isSituacaoEleito(situacao)) return { label: 'Eleito', tom: 'amarelo' }
  const texto = String(situacao ?? '').trim()
  if (/suplente/i.test(texto)) return { label: 'Suplente', tom: 'verde' }
  if (!texto || texto.startsWith('#')) return { label: '—', tom: 'neutro' }
  return { label: 'Não eleito', tom: 'neutro' }
}

/**
 * Extrai o histórico eleitoral de um candidato nos resultados do município
 * (ex.: 2020, 2022, 2024, 2026), casando por nome civil e fallback por nome de urna.
 */
export function extrairHistoricoEleitoralCandidato(
  candidato: Pick<ResultadoEleicao, 'nomeCandidato' | 'nomeUrnaCandidato' | 'numeroUrna'>,
  dadosMunicipio: ResultadoEleicao[],
): HistoricoEleitoralItem[] {
  const civilAlvo = normalizarNomeHistorico(candidato.nomeCandidato)
  const urnaAlvo = normalizarNomeHistorico(
    nomeCandidatoResumoExibicao(candidato.nomeUrnaCandidato, candidato.numeroUrna),
  )
  if (!civilAlvo && !urnaAlvo) return []

  const porAnoCargo = new Map<string, HistoricoEleitoralItem>()

  for (const item of dadosMunicipio) {
    const ano = String(item.anoEleicao ?? '').trim()
    if (!ano) continue

    const civilItem = normalizarNomeHistorico(item.nomeCandidato)
    const urnaItem = normalizarNomeHistorico(
      nomeCandidatoResumoExibicao(item.nomeUrnaCandidato, item.numeroUrna),
    )

    const bate =
      civilAlvo && civilItem
        ? civilItem === civilAlvo
        : Boolean(urnaAlvo && urnaItem && urnaItem === urnaAlvo) ||
          Boolean(civilAlvo && urnaItem && urnaItem === civilAlvo) ||
          Boolean(urnaAlvo && civilItem && civilItem === urnaAlvo)

    if (!bate) continue

    const cargoNorm = normalizarNomeHistorico(item.cargo)
    const chave = `${ano}|${cargoNorm}`
    const votos = parseVotosEleicao(item.quantidadeVotosNominais)
    const sit = classificarSituacaoHistorico(item.situacao)
    const existente = porAnoCargo.get(chave)

    if (!existente || votos > existente.votos) {
      porAnoCargo.set(chave, {
        anoEleicao: ano,
        cargo: item.cargo || '—',
        numeroUrna: item.numeroUrna || '—',
        partido: item.partido || '—',
        votos,
        situacaoLabel: sit.label,
        situacaoTom: sit.tom,
        situacaoOriginal: item.situacao || '',
      })
    }
  }

  return Array.from(porAnoCargo.values()).sort((a, b) => {
    const cmpAno = a.anoEleicao.localeCompare(b.anoEleicao)
    if (cmpAno !== 0) return cmpAno
    return b.votos - a.votos
  })
}
