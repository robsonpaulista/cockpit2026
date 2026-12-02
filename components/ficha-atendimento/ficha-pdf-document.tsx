'use client'

import './ficha-pdf.css'
import { FotoCandidato, srcFotoCandidatoTse } from '@/components/candidatos/foto-candidato'
import { cn } from '@/lib/utils'
import {
  CANDIDATO_FEDERAL_NUMERO_2026,
  nomeCandidatoResumoExibicao,
  parseVotosEleicao,
  type ResultadoEleicao,
} from '@/lib/resumo-eleicoes-dados'
import { MODALIDADE_LIMITE_LABEL } from '@/lib/emenda-modalidade'
import {
  formatarMoedaFicha,
  formatarSaldoFicha,
  percentualVotosCandidato,
  type DadosFichaLideranca,
  type TotaisEmendaExercicio,
} from '@/lib/ficha-lideranca-resumo'
import { monogramaPartido } from '@/lib/partido-cores'
type BlocoTop = {
  chave: string
  rotulo: string
  itens: ResultadoEleicao[]
  basePct: ResultadoEleicao[]
}

function tomSituacaoFns(situacao: string): string {
  const n = situacao
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (/pago\s+integral|pago\s+total|integralmente\s+pago/.test(n)) return 'ficha-pdf__sit--pago'
  if (/pago\s+parcial|parcialmente\s+pago/.test(n)) return 'ficha-pdf__sit--parcial'
  return ''
}

function formatarDataCabecalho(d: Date): string {
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

/** Sentence case: primeira letra maiúscula, restante como veio (sem forçar ALL CAPS). */
function fraseCurta(valor: string): string {
  const t = valor.trim()
  if (!t) return t
  // Se o texto inteiro estiver em maiúsculas, normaliza para sentence case.
  const soMaiusculas = t === t.toUpperCase() && /[A-ZÀ-Ú]/.test(t)
  if (!soMaiusculas) return t
  const lower = t.toLocaleLowerCase('pt-BR')
  return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1)
}

function Dado({
  rotulo,
  valor,
  destaque = false,
  accent = false,
  span2 = false,
}: {
  rotulo: string
  valor: string
  destaque?: boolean
  accent?: boolean
  span2?: boolean
}) {
  return (
    <div className={cn('min-w-0', span2 && 'ficha-pdf__span-2')}>
      <p className="ficha-pdf__dado-rotulo">{rotulo}</p>
      <p
        className={cn(
          'ficha-pdf__dado-valor',
          destaque && 'ficha-pdf__dado-valor--destaque',
          accent && 'ficha-pdf__dado-valor--accent',
        )}
      >
        {valor}
      </p>
    </div>
  )
}

function CelulaDupla({
  label,
  mac,
  pap,
}: {
  label: string
  mac: string
  pap: string
}) {
  return (
    <tr className="ficha-pdf__tr-alt">
      <td className="ficha-pdf__td ficha-pdf__td--strong">{label}</td>
      <td className="ficha-pdf__td ficha-pdf__td--right ficha-pdf__td--moeda tabular">{mac}</td>
      <td className="ficha-pdf__td ficha-pdf__td--right ficha-pdf__td--moeda tabular">{pap}</td>
    </tr>
  )
}

function SecaoRecursos({ bloco }: { bloco: TotaisEmendaExercicio }) {
  const temItens = bloco.itens.length > 0
  const temValores =
    bloco.valorIndicado > 0 || bloco.valorEmpenhado > 0 || bloco.valorPago > 0

  return (
    <section className="ficha-pdf__section">
      <div className="ficha-pdf__section-head">
        <h3 className="ficha-pdf__section-title">
          Recursos destinados em {bloco.exercicio}
        </h3>
        <span className="ficha-pdf__section-hint">Emendas do mandato</span>
      </div>

      <div className="ficha-pdf__kpis">
        <div className="ficha-pdf__kpi">
          <p className="ficha-pdf__kpi-rotulo">Valor indicado</p>
          <p className="ficha-pdf__kpi-valor tabular">{formatarMoedaFicha(bloco.valorIndicado)}</p>
        </div>
        <div className="ficha-pdf__kpi">
          <p className="ficha-pdf__kpi-rotulo">Valor empenhado</p>
          <p className="ficha-pdf__kpi-valor tabular">{formatarMoedaFicha(bloco.valorEmpenhado)}</p>
        </div>
        <div className="ficha-pdf__kpi">
          <p className="ficha-pdf__kpi-rotulo">Valor pago</p>
          <p className="ficha-pdf__kpi-valor ficha-pdf__kpi-valor--pago tabular">
            {formatarMoedaFicha(bloco.valorPago)}
          </p>
        </div>
      </div>

      {!temValores && !temItens ? (
        <p className="ficha-pdf__empty">Nenhuma emenda do mandato neste exercício.</p>
      ) : null}

      {temItens ? (
        <table className="ficha-pdf__tabela-recursos">
          <colgroup>
            <col className="ficha-pdf__col-emenda" />
            <col className="ficha-pdf__col-objeto" />
            <col className="ficha-pdf__col-moeda" />
            <col className="ficha-pdf__col-moeda" />
            <col className="ficha-pdf__col-moeda" />
          </colgroup>
          <thead>
            <tr>
              <th className="ficha-pdf__th">Emenda</th>
              <th className="ficha-pdf__th">Objeto</th>
              <th className="ficha-pdf__th ficha-pdf__th--right">Indicado</th>
              <th className="ficha-pdf__th ficha-pdf__th--right">Empenhado</th>
              <th className="ficha-pdf__th ficha-pdf__th--right">Pago</th>
            </tr>
          </thead>
          <tbody>
            {bloco.itens.map((e) => (
              <tr key={e.id} className="ficha-pdf__tr-alt">
                <td className="ficha-pdf__td">{e.emenda}</td>
                <td className="ficha-pdf__td">{e.objeto || '—'}</td>
                <td className="ficha-pdf__td ficha-pdf__td--right ficha-pdf__td--moeda tabular">
                  {formatarMoedaFicha(e.valor_indicado)}
                </td>
                <td className="ficha-pdf__td ficha-pdf__td--right ficha-pdf__td--moeda tabular">
                  {formatarMoedaFicha(e.valor_empenhado)}
                </td>
                <td className="ficha-pdf__td ficha-pdf__td--right ficha-pdf__td--moeda tabular">
                  {formatarMoedaFicha(e.valor_pago)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  )
}

export type FichaPdfDocumentProps = {
  municipio: string
  candidato: ResultadoEleicao
  tituloCargo: string
  nomeExibicao: string
  situacao: string
  votos: number
  pct: string
  fotoFalhou: boolean
  onFotoFalhou: () => void
  dados: DadosFichaLideranca
  depFed: ResultadoEleicao | undefined
  depEst1: ResultadoEleicao | undefined
  depEst2: ResultadoEleicao | undefined
  depFedEhDestaque: boolean
  blocosTopCidade: BlocoTop[]
  geradoEm: Date
}

export function FichaPdfDocument({
  municipio,
  candidato,
  tituloCargo,
  nomeExibicao,
  situacao,
  votos,
  pct,
  fotoFalhou,
  onFotoFalhou,
  dados,
  depFed,
  depEst1,
  depEst2,
  depFedEhDestaque,
  blocosTopCidade,
  geradoEm,
}: FichaPdfDocumentProps) {
  const temFoto =
    !fotoFalhou &&
    Boolean(
      srcFotoCandidatoTse(candidato.anoEleicao, candidato.sequencialCandidato, {
        municipio: candidato.municipio,
        cargo: candidato.cargo,
        situacao: candidato.situacao,
      }),
    )

  const maxRank =
    blocosTopCidade.length > 0
      ? Math.max(...blocosTopCidade.map((b) => b.itens.length), 0)
      : 0

  const propostas = dados.linhasFns
  const totalPropostas = propostas.reduce((acc, p) => acc + p.valor, 0)
  const exFns = dados.exercicioAtivo

  return (
    <div className="ficha-pdf" id="ficha-lideranca-print">
      <header className="ficha-pdf__hero">
        <div className="ficha-pdf__hero-top">
          <span className="ficha-pdf__brand">Cockpit</span>
          <span className="ficha-pdf__brand-sub">Inteligência de Gabinete</span>
        </div>
        <div className="ficha-pdf__hero-rule" />
        <h1 className="ficha-pdf__municipio" style={{ color: '#ffffff' }}>
          {fraseCurta(municipio)}
        </h1>
        <p className="ficha-pdf__hero-sub">Ficha de atendimento institucional</p>
        <div className="ficha-pdf__hero-meta">
          <span>Piauí · {formatarDataCabecalho(geradoEm)}</span>
          <span>Executive briefing</span>
        </div>
      </header>

      {/* Perfil */}
      <section className="ficha-pdf__section">
        <div className="ficha-pdf__section-head">
          <h3 className="ficha-pdf__section-title">Perfil da liderança</h3>
          <span className="ficha-pdf__section-hint">Dados cadastrais, eleitorais e apoios</span>
        </div>
        <div className="ficha-pdf__perfil">
          {temFoto ? (
            <div className="ficha-pdf__foto">
              <FotoCandidato
                ano={candidato.anoEleicao}
                sq={candidato.sequencialCandidato}
                municipio={candidato.municipio}
                cargo={candidato.cargo}
                situacao={candidato.situacao}
                variante="ficha"
                alt={candidato.nomeUrnaCandidato}
                onFalhou={onFotoFalhou}
                className="!h-full !w-full !border-0"
              />
            </div>
          ) : (
            <div className="ficha-pdf__foto-vazia">Sem foto</div>
          )}

          <div className="ficha-pdf__perfil-body">
            <div className="ficha-pdf__perfil-id">
              <p className="ficha-pdf__cargo">{fraseCurta(tituloCargo)}</p>
              <h2 className="ficha-pdf__nome">{fraseCurta(nomeExibicao)}</h2>
            </div>
            <div className="ficha-pdf__grid-dados">
              <Dado rotulo="Partido" valor={candidato.partido || '—'} />
              <Dado rotulo="Nº urna" valor={candidato.numeroUrna?.trim() || '—'} />
              <Dado rotulo="Situação" valor={situacao} />
              <Dado
                rotulo="Votos obtidos"
                valor={`${votos.toLocaleString('pt-BR')} (${pct})`}
                destaque
              />
              <Dado rotulo="Eleição" valor={candidato.anoEleicao || '—'} />
              <Dado rotulo="Município" valor={municipio || '—'} />
            </div>
            <div className="ficha-pdf__apoios">
              <Dado
                rotulo="Dep. Federal 2026"
                valor={
                  depFed
                    ? `${nomeCandidatoResumoExibicao(depFed.nomeUrnaCandidato, depFed.numeroUrna)} (${depFed.partido || '—'})`
                    : '—'
                }
                accent={depFedEhDestaque}
              />
              <Dado
                rotulo="Dep. Estadual 2026"
                valor={
                  [depEst1, depEst2]
                    .filter(Boolean)
                    .map(
                      (d) =>
                        `${nomeCandidatoResumoExibicao(d!.nomeUrnaCandidato, d!.numeroUrna)} (${d!.partido || '—'})`,
                    )
                    .join(' · ') || '—'
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* Ranking */}
      {blocosTopCidade.length > 0 ? (
        <section className="ficha-pdf__section">
          <div className="ficha-pdf__section-head">
            <h3 className="ficha-pdf__section-title">Mais votados na cidade</h3>
            <span className="ficha-pdf__section-hint">
              Eleição 2026 · federal, estadual, senador, governador e presidente
            </span>
          </div>
          <table>
            <thead>
              <tr>
                <th className="ficha-pdf__th ficha-pdf__th--center" style={{ width: 28 }}>
                  #
                </th>
                {blocosTopCidade.map((bloco) => (
                  <th key={bloco.chave} className="ficha-pdf__th ficha-pdf__th--center">
                    {bloco.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: maxRank }, (_, idx) => (
                <tr key={`rank-${idx + 1}`} className="ficha-pdf__tr-alt">
                  <td className="ficha-pdf__td ficha-pdf__td--center ficha-pdf__td--muted tabular">
                    {idx + 1}
                  </td>
                  {blocosTopCidade.map((bloco) => {
                    const item = bloco.itens[idx]
                    if (!item) {
                      return (
                        <td
                          key={`${bloco.chave}-vazio-${idx}`}
                          className="ficha-pdf__td ficha-pdf__td--center ficha-pdf__td--muted"
                        >
                          —
                        </td>
                      )
                    }
                    const votosItem = parseVotosEleicao(item.quantidadeVotosNominais)
                    const pctItem = percentualVotosCandidato(item, bloco.basePct)
                    const nome = nomeCandidatoResumoExibicao(
                      item.nomeUrnaCandidato,
                      item.numeroUrna,
                    )
                    const destaqueFed =
                      bloco.chave === 'federal' &&
                      item.numeroUrna?.trim() === CANDIDATO_FEDERAL_NUMERO_2026
                    return (
                      <td
                        key={`${bloco.chave}-${item.sequencialCandidato || item.numeroUrna}-${idx}`}
                        className={cn('ficha-pdf__td', destaqueFed && 'ficha-pdf__td--jadyel')}
                      >
                        <p className="ficha-pdf__cand-nome">
                          {nome}
                          <span className="ficha-pdf__cand-partido">
                            {item.partido ? monogramaPartido(item.partido) : '—'}
                          </span>
                        </p>
                        <p className="ficha-pdf__cand-meta">
                          <span className="tabular ficha-pdf__cand-votos">
                            {votosItem.toLocaleString('pt-BR')}
                          </span>
                          <span className="tabular ficha-pdf__cand-pct">({pctItem})</span>
                        </p>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {/* Tetos */}
      <section className="ficha-pdf__section">
        <div className="ficha-pdf__section-head">
          <h3 className="ficha-pdf__section-title">Tetos e contexto do município</h3>
          <span className="ficha-pdf__section-hint">
            Individual, coletiva, programa, MAC, PAP e SUAS
          </span>
        </div>

        <div className="ficha-pdf__tetos-wrap">
          {(['individual', 'coletiva'] as const).map((mod) => (
            <div key={mod} className="ficha-pdf__tetos-grupo">
              <table>
                <colgroup>
                  <col className="ficha-pdf__col-rotulo" />
                  <col className="ficha-pdf__col-mac" />
                  <col className="ficha-pdf__col-pap" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="ficha-pdf__th ficha-pdf__th--grupo">
                      Emendas {MODALIDADE_LIMITE_LABEL[mod]}
                    </th>
                    <th className="ficha-pdf__th ficha-pdf__th--center">MAC</th>
                    <th className="ficha-pdf__th ficha-pdf__th--center">PAP</th>
                  </tr>
                </thead>
                <tbody>
                  <CelulaDupla
                    label="Limite (teto)"
                    mac={formatarMoedaFicha(dados.resumoMac[mod].limite)}
                    pap={formatarMoedaFicha(dados.resumoPap[mod].limite)}
                  />
                  <CelulaDupla
                    label="Propostas"
                    mac={formatarMoedaFicha(dados.resumoMac[mod].propostas)}
                    pap={formatarMoedaFicha(dados.resumoPap[mod].propostas)}
                  />
                  <CelulaDupla
                    label="Saldo"
                    mac={formatarSaldoFicha(dados.resumoMac[mod].saldo)}
                    pap={formatarSaldoFicha(dados.resumoPap[mod].saldo)}
                  />
                  <CelulaDupla
                    label="A pagar"
                    mac={formatarMoedaFicha(dados.resumoMac[mod].valorPagar)}
                    pap={formatarMoedaFicha(dados.resumoPap[mod].valorPagar)}
                  />
                </tbody>
              </table>
            </div>
          ))}

          <div className="ficha-pdf__tetos-grupo">
            <table>
              <colgroup>
                <col className="ficha-pdf__col-rotulo" />
                <col className="ficha-pdf__col-mac" />
                <col className="ficha-pdf__col-pap" />
              </colgroup>
              <thead>
                <tr>
                  <th className="ficha-pdf__th ficha-pdf__th--grupo">
                    Programa (Port. 10.169)
                  </th>
                  <th className="ficha-pdf__th ficha-pdf__th--center">MAC</th>
                  <th className="ficha-pdf__th ficha-pdf__th--center">PAP</th>
                </tr>
              </thead>
              <tbody>
                <CelulaDupla
                  label="Limite (teto)"
                  mac={formatarMoedaFicha(dados.resumoPrograma.mac.limite)}
                  pap={formatarMoedaFicha(dados.resumoPrograma.pap.limite)}
                />
                <CelulaDupla
                  label="Propostas"
                  mac={formatarMoedaFicha(dados.resumoPrograma.mac.propostas)}
                  pap={formatarMoedaFicha(dados.resumoPrograma.pap.propostas)}
                />
                <CelulaDupla
                  label="Saldo"
                  mac={formatarSaldoFicha(dados.resumoPrograma.mac.saldo)}
                  pap={formatarSaldoFicha(dados.resumoPrograma.pap.saldo)}
                />
                <CelulaDupla
                  label="A pagar"
                  mac={formatarMoedaFicha(dados.resumoPrograma.mac.valorPagar)}
                  pap={formatarMoedaFicha(dados.resumoPrograma.pap.valorPagar)}
                />
              </tbody>
            </table>
          </div>
        </div>

        <div className="ficha-pdf__suas-faixa" style={{ marginTop: 8 }}>
          <span>
            <strong>SUAS</strong> · {dados.classificacaoSuas.porte}
          </span>
          <span>
            Valor: <strong className="tabular">{dados.classificacaoSuas.valorFormatado}</strong>
          </span>
          {dados.populacao != null ? (
            <span>
              População:{' '}
              <strong className="tabular">{dados.populacao.toLocaleString('pt-BR')}</strong>
            </span>
          ) : null}
        </div>
      </section>

      {/* Página 2+ — recursos */}
      <div data-ficha-pdf-pagina="2" className="ficha-pdf__page2">
        <header className="ficha-pdf__header-compact">
          <div>
            <span className="ficha-pdf__brand">Cockpit</span>
            <h2>{fraseCurta(municipio)}</h2>
          </div>
          <div className="meta">Recursos e execução financeira</div>
        </header>

        {dados.totaisEmendasPorExercicio.map((bloco) => (
          <SecaoRecursos key={bloco.exercicio} bloco={bloco} />
        ))}

        {propostas.length > 0 ? (
          <section className="ficha-pdf__section">
            <div className="ficha-pdf__section-head">
              <h3 className="ficha-pdf__section-title">Propostas FNS ({exFns})</h3>
              <span className="ficha-pdf__section-hint">Tipo, recurso, valor e situação</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th className="ficha-pdf__th">Tipo</th>
                  <th className="ficha-pdf__th">Recurso</th>
                  <th className="ficha-pdf__th ficha-pdf__th--right">Valor</th>
                  <th className="ficha-pdf__th">Situação</th>
                </tr>
              </thead>
              <tbody>
                {propostas.map((p, i) => (
                  <tr key={`${p.descricao}-${i}`} className="ficha-pdf__tr-alt">
                    <td className="ficha-pdf__td">{p.descricao}</td>
                    <td className="ficha-pdf__td">{p.tipoRecurso}</td>
                    <td className="ficha-pdf__td ficha-pdf__td--right ficha-pdf__td--moeda tabular">
                      {formatarMoedaFicha(p.valor)}
                    </td>
                    <td className={cn('ficha-pdf__td', tomSituacaoFns(p.situacao))}>
                      {p.situacao}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="ficha-pdf__tfoot">
                <tr>
                  <td colSpan={2}>Total propostas (inclui PROGRAMA)</td>
                  <td className="ficha-pdf__td--right ficha-pdf__td--moeda tabular">
                    {formatarMoedaFicha(totalPropostas)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </section>
        ) : null}
      </div>
    </div>
  )
}
