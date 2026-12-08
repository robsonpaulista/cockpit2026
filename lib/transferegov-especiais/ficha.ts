import {
  calcularPrazos,
  diasAte,
  objetoConcluido,
  SITUACAO_LEGADO_ADPF_854,
  VIGENCIA_PORTARIA_7562,
} from '@/lib/transferegov-especiais/prazos'
import type {
  Alerta,
  DocumentoPagamento,
  FichaBruta,
  FichaEmenda,
  Fonte,
  PrazosAdministrativos,
  RelatorioGestaoEspecial,
  Sinal,
} from '@/lib/transferegov-especiais/types'

const MS_DIA = 86_400_000
/** Antecedências de aviso: configuração interna do Cockpit, não prazo normativo. */
const DIAS_ALERTA_PRAZO = 90
const DIAS_ALERTA_PRAZO_LEGAL = 180
const AUSENCIA_NAO_PROVA = 'Ausência na fonte não comprova descumprimento: confirmar com o ente.'

/** Data (AAAA-MM-DD) a partir de string ISO, sem efeito de fuso. */
function paraData(iso: string | null | undefined): Date | null {
  if (!iso) return null
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}

export function formatarData(iso: string | null | undefined): string {
  const d = paraData(iso)
  if (!d) return '—'
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`
}

export function formatarBrl(valor: number | null | undefined): string {
  if (valor == null) return '—'
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function diasEntre(de: Date, ate: Date): number {
  return Math.floor((ate.getTime() - de.getTime()) / MS_DIA)
}

function textoSituacao(s: string | null | undefined): string {
  if (!s) return '—'
  if (s.toUpperCase() === SITUACAO_LEGADO_ADPF_854) return 'Legado ADPF 854 / NT-TCU (análise prévia dispensada)'
  const t = s.replace(/_/g, ' ').toLowerCase()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function erroDe<T>(f: Fonte<T>): string | null {
  return f.ok ? null : f.erro
}

function ultimoRelatorio(lista: RelatorioGestaoEspecial[]): RelatorioGestaoEspecial | null {
  if (lista.length === 0) return null
  return [...lista].sort((a, b) =>
    (b.data_e_hora_relatorio_gestao_novo ?? '').localeCompare(a.data_e_hora_relatorio_gestao_novo ?? ''),
  )[0]
}

function plural(n: number, singular: string, pluralTxt: string): string {
  return `${n} ${n === 1 ? singular : pluralTxt}`
}

function mesesAprox(dias: number): string {
  const m = Math.round(dias / 30)
  return m >= 2 ? `${m} meses` : plural(dias, 'dia', 'dias')
}

/** Monta a ficha (sinais da escada + alertas) a partir dos dados brutos. `hoje` é injetável para teste. */
export function montarFicha(bruta: FichaBruta, idPlanoAcao: number, hoje: Date = new Date()): FichaEmenda {
  const plano = bruta.plano.ok ? bruta.plano.dados[0] ?? null : null
  const executores = bruta.executores.ok ? bruta.executores.dados : []
  const metas = bruta.metas.ok ? bruta.metas.dados : []
  const planoTrabalho = bruta.planosTrabalho.ok ? bruta.planosTrabalho.dados[0] ?? null : null
  const empenhos = bruta.empenhos.ok ? bruta.empenhos.dados : []
  const dhs = bruta.documentosHabeis.ok ? bruta.documentosHabeis.dados : []
  const obs = bruta.ordensBancarias.ok ? bruta.ordensBancarias.dados : []
  const relatorios = bruta.relatoriosGestao.ok ? bruta.relatoriosGestao.dados : []

  const valorPlano = plano ? (plano.valor_investimento_plano_acao ?? 0) + (plano.valor_custeio_plano_acao ?? 0) : null
  const dhsPagos = dhs.filter((d) => obs.some((o) => o.id_dh === d.id_dh))
  const valorPago = obs.length > 0 ? dhsPagos.reduce((s, d) => s + (d.valor_dh ?? 0), 0) : 0
  const dataPrimeiraOb = obs
    .map((o) => paraData(o.data_emissao_ob))
    .filter((d): d is Date => d != null)
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null

  const alertas: Alerta[] = []
  const sinais: Sinal[] = []

  /* Sinal 1: pagamento */
  const errPag = erroDe(bruta.empenhos) ?? erroDe(bruta.documentosHabeis) ?? erroDe(bruta.ordensBancarias)
  if (errPag) {
    sinais.push({
      id: 'pagamento',
      rotulo: 'Empenho e pagamento',
      fonte: 'Transferegov',
      estado: 'sem_dados',
      resumo: 'A fonte falhou; não dá para afirmar nada sobre o pagamento.',
      detalhes: [errPag],
    })
  } else if (empenhos.length === 0) {
    sinais.push({
      id: 'pagamento',
      rotulo: 'Empenho e pagamento',
      fonte: 'Transferegov',
      estado: 'nao_encontrado',
      resumo: 'Nenhum empenho localizado para este plano.',
      detalhes: [],
    })
  } else if (obs.length === 0) {
    sinais.push({
      id: 'pagamento',
      rotulo: 'Empenho e pagamento',
      fonte: 'Transferegov',
      estado: 'nao_encontrado',
      resumo: `Empenhada (${empenhos.map((e) => e.numero_empenho).join(', ')}), mas sem ordem bancária localizada.`,
      detalhes: empenhos.map((e) => `Empenho ${e.numero_empenho} em ${formatarData(e.data_emissao_empenho)}: ${formatarBrl(e.valor_empenho)}`),
    })
    alertas.push({
      id: 'sem-ob',
      severidade: 'atencao',
      titulo: 'Empenhada sem ordem bancária',
      texto: 'Há empenho no Transferegov, mas nenhuma OB foi localizada até agora.',
    })
  } else {
    const detalhes: string[] = [
      ...empenhos.map((e) => `Empenho ${e.numero_empenho} em ${formatarData(e.data_emissao_empenho)}: ${formatarBrl(e.valor_empenho)}`),
      ...dhs.map((d) => `Documento hábil ${d.numero_documento_habil} em ${formatarData(d.data_emissao_dh)}: ${formatarBrl(d.valor_dh)}`),
      ...obs.map((o) => `OB ${o.numero_ordem_bancaria} em ${formatarData(o.data_emissao_ob)}`),
    ]
    sinais.push({
      id: 'pagamento',
      rotulo: 'Empenho e pagamento',
      fonte: 'Transferegov',
      estado: 'confirmado',
      resumo: `Pago ${formatarBrl(valorPago)} · ${plural(obs.length, 'OB', 'OBs')} (primeira em ${formatarData(dataPrimeiraOb?.toISOString())})`,
      detalhes,
    })
    if (obs.length > 1) {
      alertas.push({
        id: 'pagamento-parcelado',
        severidade: 'info',
        titulo: 'Pagamento em mais de uma parcela',
        texto: `${plural(obs.length, 'ordem bancária', 'ordens bancárias')} para este plano. O total pago considera todos os documentos hábeis com OB.`,
      })
    }
    if (valorPlano != null && valorPago < valorPlano - 1) {
      alertas.push({
        id: 'pago-parcial',
        severidade: 'atencao',
        titulo: 'Valor pago menor que o plano',
        texto: `Pago ${formatarBrl(valorPago)} de ${formatarBrl(valorPlano)} no plano.`,
      })
    }
  }

  /* Sinal 2: plano de trabalho */
  const errPt = erroDe(bruta.planosTrabalho)
  const fimDeclarado = paraData(planoTrabalho?.data_fim_execucao_plano_trabalho)
  const mesesDeclarados = planoTrabalho?.prazo_execucao_meses_plano_trabalho ?? null
  const concluido = objetoConcluido(bruta)
  if (errPt) {
    sinais.push({
      id: 'plano_trabalho',
      rotulo: 'Plano de trabalho',
      fonte: 'Transferegov',
      estado: 'sem_dados',
      resumo: 'A fonte falhou; não dá para afirmar nada sobre o plano de trabalho.',
      detalhes: [errPt],
    })
  } else if (!planoTrabalho) {
    sinais.push({
      id: 'plano_trabalho',
      rotulo: 'Plano de trabalho',
      fonte: 'Transferegov',
      estado: 'nao_encontrado',
      resumo: 'Nenhum plano de trabalho registrado para este plano de ação.',
      detalhes: [],
    })
  } else {
    sinais.push({
      id: 'plano_trabalho',
      rotulo: 'Plano de trabalho',
      fonte: 'Transferegov',
      estado: 'confirmado',
      resumo: `${textoSituacao(planoTrabalho.situacao_plano_trabalho)} · execução de ${formatarData(planoTrabalho.data_inicio_execucao_plano_trabalho)} a ${formatarData(planoTrabalho.data_fim_execucao_plano_trabalho)}${mesesDeclarados ? ` (${mesesDeclarados} meses declarados)` : ''}`,
      detalhes: [
        ...executores.map((e) => `Objeto: ${e.objeto_executor ?? '—'}`),
        ...metas.map(
          (m) =>
            `${m.nome_meta ?? 'Meta'}: ${m.desc_meta ?? '—'} · ${m.qt_uniade_meta ?? '—'} ${m.un_medida_meta ?? ''} · ${formatarBrl((m.vl_investimento_emenda_especial_meta ?? 0) + (m.vl_custeio_emenda_especial_meta ?? 0))}`,
        ),
      ],
    })
  }

  /* Sinal 3: relatório de gestão */
  const errRel = erroDe(bruta.relatoriosGestao)
  const fonteAntigos = bruta.relatoriosGestaoAntigos
  const errAntigos = fonteAntigos ? erroDe(fonteAntigos) : null
  const antigos = fonteAntigos?.ok ? fonteAntigos.dados : []
  const detalhesAntigos = antigos.map(
    (r) => `Modelo antigo nº ${r.id_relatorio_gestao} (${textoSituacao(r.situacao_relatorio_gestao)}), sem data e sem valores na fonte`,
  )
  const ultimo = ultimoRelatorio(relatorios)
  const dataUltimo = paraData(ultimo?.data_e_hora_relatorio_gestao_novo)
  const sinalRelatorio = { id: 'relatorio_gestao', rotulo: 'Relatório de gestão', fonte: 'Transferegov' } as const
  if (errRel) {
    sinais.push({
      ...sinalRelatorio,
      estado: 'sem_dados',
      resumo: 'A fonte falhou; não dá para afirmar nada sobre relatórios.',
      detalhes: [errRel],
    })
  } else if (ultimo) {
    sinais.push({
      ...sinalRelatorio,
      estado: 'confirmado',
      resumo: `Último: ${ultimo.tipo_relatorio_gestao_novo ?? '—'} em ${formatarData(ultimo.data_e_hora_relatorio_gestao_novo)} · executado ${formatarBrl(ultimo.valor_executado_relatorio_gestao_novo)}, pendente ${formatarBrl(ultimo.valor_pendente_relatorio_gestao_novo)}`,
      detalhes: [
        ...relatorios.map(
          (r) =>
            `${r.tipo_relatorio_gestao_novo ?? '—'} em ${formatarData(r.data_e_hora_relatorio_gestao_novo)} (${textoSituacao(r.situacao_relatorio_gestao_novo)}): executado ${formatarBrl(r.valor_executado_relatorio_gestao_novo)}`,
        ),
        ...detalhesAntigos,
      ],
    })
  } else if (antigos.length > 0) {
    sinais.push({
      ...sinalRelatorio,
      estado: 'confirmado',
      resumo: `${plural(antigos.length, 'relatório', 'relatórios')} no modelo antigo (${antigos.map((r) => textoSituacao(r.situacao_relatorio_gestao)).join(', ')}). A fonte não informa data nem valores.`,
      detalhes: detalhesAntigos,
    })
  } else if (errAntigos) {
    sinais.push({
      ...sinalRelatorio,
      estado: 'sem_dados',
      resumo: 'Nenhum relatório no modelo atual, e a consulta ao modelo antigo falhou; não dá para afirmar ausência.',
      detalhes: [errAntigos],
    })
  } else if (!fonteAntigos) {
    sinais.push({
      ...sinalRelatorio,
      estado: 'sem_dados',
      resumo: 'Nenhum relatório no modelo atual; o modelo antigo ainda não foi consultado nesta cópia. Atualize a emenda.',
      detalhes: [],
    })
  } else {
    sinais.push({
      ...sinalRelatorio,
      estado: 'nao_encontrado',
      resumo: 'Nenhum relatório de gestão localizado (modelos atual e antigo).',
      detalhes: [],
    })
  }

  /* Sinais ainda não consultados (nunca confundir com "não encontrado") */
  sinais.push(
    {
      id: 'contrato',
      rotulo: 'Contrato / licitação',
      fonte: 'PNCP',
      estado: 'nao_testado',
      resumo: 'Ainda não consultado nesta versão.',
      detalhes: [],
    },
    {
      id: 'obra_fisica',
      rotulo: 'Obra física',
      fonte: 'Obrasgov',
      estado: 'nao_testado',
      resumo: 'Ainda não consultado. O uso do Obrasgov por municípios é facultativo: ausência não indica obra inexistente.',
      detalhes: [],
    },
    {
      id: 'campo',
      rotulo: 'Confirmação de campo',
      fonte: 'Liderança / prefeitura',
      estado: 'nao_testado',
      resumo: 'Sem registro de confirmação local.',
      detalhes: [],
    },
  )

  /* Alertas de prazo e execução */
  const executadoZero =
    ultimo != null && (ultimo.valor_executado_relatorio_gestao_novo ?? 0) === 0 && (ultimo.valor_pendente_relatorio_gestao_novo ?? 0) > 0
  const prazos = calcularPrazos(bruta, hoje)
  const dia = hoje.toISOString().slice(0, 10)

  if (planoTrabalho && fimDeclarado && !concluido) {
    const diasParaFim = diasEntre(hoje, fimDeclarado)
    if (diasParaFim < 0) {
      alertas.push({
        id: 'prazo-declarado',
        severidade: executadoZero ? 'critico' : 'atencao',
        titulo: 'Prazo declarado no plano de trabalho encerrado',
        texto: `O plano de trabalho declarou ${mesesDeclarados ?? '—'} meses de execução, encerrados em ${formatarData(planoTrabalho.data_fim_execucao_plano_trabalho)} (há ${mesesAprox(-diasParaFim)}) e a situação segue "${textoSituacao(planoTrabalho.situacao_plano_trabalho)}".`,
      })
    } else if (diasParaFim <= DIAS_ALERTA_PRAZO) {
      alertas.push({
        id: 'prazo-declarado',
        severidade: 'atencao',
        titulo: 'Prazo declarado de execução próximo do fim',
        texto: `O prazo declarado no plano de trabalho termina em ${formatarData(planoTrabalho.data_fim_execucao_plano_trabalho)} (${plural(diasParaFim, 'dia', 'dias')}).`,
      })
    }
  }

  alertas.push(...alertasDePrazo(prazos, dia, fonteAntigos != null))

  if (ultimo) {
    if (executadoZero) {
      const marcoRecente = `${hoje.getUTCFullYear() - (dia < `${hoje.getUTCFullYear()}-06-30` ? 1 : 0)}-06-30`
      const defasado = dataUltimo != null && dataUltimo.toISOString().slice(0, 10) < marcoRecente
      alertas.push({
        id: 'sem-execucao-informada',
        severidade: 'atencao',
        titulo: 'Sem execução informada no último relatório',
        texto: `O último relatório (${formatarData(ultimo.data_e_hora_relatorio_gestao_novo)}, ${ultimo.tipo_relatorio_gestao_novo ?? 'tipo não informado'}) não informa valor executado${defasado ? `. Depois dele já passou o marco anual de ${formatarData(marcoRecente)}, então pode estar defasado` : ''}. Isso não prova que a obra esteja parada.`,
      })
      if (concluido && (ultimo.tipo_relatorio_gestao_novo ?? '').toLowerCase() === 'final') {
        alertas.push({
          id: 'concluido-sem-execucao',
          severidade: 'atencao',
          titulo: 'Relatório final sem execução informada',
          texto: 'O ente enviou o relatório de gestão final, mas ele informa valor executado zerado. Vale checar o dado com a prefeitura.',
        })
      }
    }
  }

  /* Consistência dos dados do Transferegov */
  if (valorPlano != null && metas.length > 0) {
    const somaMetas = metas.reduce(
      (s, m) => s + (m.vl_investimento_emenda_especial_meta ?? 0) + (m.vl_custeio_emenda_especial_meta ?? 0),
      0,
    )
    if (somaMetas > valorPlano + 1) {
      alertas.push({
        id: 'metas-excedem-plano',
        severidade: 'info',
        titulo: 'Metas somam mais que o valor do plano',
        texto: `As metas somam ${formatarBrl(somaMetas)} e o plano tem ${formatarBrl(valorPlano)}. Inconsistência no cadastro do Transferegov.`,
      })
    }
  }

  const peso: Record<Alerta['severidade'], number> = { critico: 0, atencao: 1, info: 2 }
  alertas.sort((a, b) => peso[a.severidade] - peso[b.severidade])

  const documentosPagamento: DocumentoPagamento[] = []
  if (!errPag) {
    for (const e of empenhos) {
      documentosPagamento.push({
        tipo: 'empenho',
        identificacao: e.numero_empenho ?? String(e.id_empenho),
        data: e.data_emissao_empenho,
        valor: e.valor_empenho,
      })
    }
    for (const d of dhs) {
      documentosPagamento.push({
        tipo: 'documento_habil',
        identificacao: d.numero_documento_habil ?? String(d.id_dh),
        data: d.data_emissao_dh,
        valor: d.valor_dh,
      })
    }
    for (const o of obs) {
      const dh = dhs.find((d) => d.id_dh === o.id_dh)
      documentosPagamento.push({
        tipo: 'ordem_bancaria',
        identificacao: o.numero_ordem_bancaria ?? String(o.id_op_ob),
        data: o.data_emissao_ob,
        valor: dh?.valor_dh ?? null,
      })
    }
  }

  return {
    idPlanoAcao,
    codigoEmenda: plano?.codigo_emenda_parlamentar_formatado_plano_acao ?? null,
    beneficiario: plano?.nome_beneficiario_plano_acao ?? null,
    objeto: executores[0]?.objeto_executor ?? null,
    valorPlano,
    valorPago: obs.length > 0 ? valorPago : null,
    sinais,
    alertas,
    prazos,
    documentosPagamento,
    geradoEm: hoje.toISOString(),
  }
}

export function textoProrrogacao(p: { atraso: boolean; paralisacao: boolean; justificativa: string | null }): string {
  const motivos = [p.atraso ? 'atraso na liberação' : '', p.paralisacao ? 'paralisação' : ''].filter(Boolean).join(' e ')
  return [motivos, p.justificativa ? `“${p.justificativa}”` : ''].filter(Boolean).join(': ') || 'sem motivo informado'
}

/** Alertas do prazo legal (IN TCU 93/2024), da programação e dos relatórios de gestão. */
function alertasDePrazo(p: PrazosAdministrativos, hoje: string, antigosConsultados: boolean): Alerta[] {
  const alertas: Alerta[] = []
  const notaAntigos = antigosConsultados ? '' : ' O modelo antigo de relatório não foi consultado nesta cópia; atualize a emenda.'

  if (p.legal.estado === 'calculado' && !p.concluido) {
    const l = p.legal
    const dias = diasAte(hoje, l.fim)
    const notas = [
      l.transicao
        ? `Recebimento anterior à IN TCU 93/2024: contagem a partir de ${formatarData(l.inicioContagem)} (art. 8º, parágrafo único).`
        : '',
      l.recebimentoEmAnosDiferentes ? 'Há pagamentos em anos diferentes: a contagem usa a primeira OB e precisa de confirmação.' : '',
      l.baseValor === 'plano' ? 'Faixa calculada pelo valor do plano (valor recebido não informado).' : '',
      l.prorrogacao ? `O plano de trabalho registra justificativa de prorrogação (${textoProrrogacao(l.prorrogacao)}).` : '',
    ]
      .filter(Boolean)
      .join(' ')
    const base = `Recebimento em ${formatarData(l.recebimentoEm)}, ${formatarBrl(l.valorBase)} (${l.faixa}): ${l.meses} meses a partir de ${formatarData(l.inicioContagem)} (IN TCU 93/2024, art. 4º).`
    if (dias < 0) {
      alertas.push({
        id: 'prazo-legal',
        severidade: l.prorrogacao ? 'atencao' : 'critico',
        titulo: 'Prazo legal de execução encerrado',
        texto: `${base} O prazo terminou em ${formatarData(l.fim)} e o plano não consta como concluído. Pode haver prorrogação (art. 5º: atraso na liberação ou paralisação por ordem judicial, órgão de controle ou caso fortuito) não registrada na fonte. ${notas}`.trim(),
      })
    } else if (dias <= DIAS_ALERTA_PRAZO_LEGAL) {
      alertas.push({
        id: 'prazo-legal',
        severidade: 'atencao',
        titulo: 'Prazo legal de execução próximo do fim',
        texto: `${base} O prazo termina em ${formatarData(l.fim)} (${plural(dias, 'dia', 'dias')}; aviso interno com ${DIAS_ALERTA_PRAZO_LEGAL} dias de antecedência). ${notas}`.trim(),
      })
    } else if (notas) {
      alertas.push({ id: 'prazo-legal-nota', severidade: 'info', titulo: 'Contagem do prazo legal', texto: `${base} Fim em ${formatarData(l.fim)}. ${notas}` })
    }
    if (p.declarado.estado === 'informado' && p.declarado.fim && p.declarado.fim > l.fim) {
      alertas.push({
        id: 'prazo-declarado-excede-legal',
        severidade: 'atencao',
        titulo: 'Prazo declarado ultrapassa o prazo legal',
        texto: `O plano de trabalho declara fim em ${formatarData(p.declarado.fim)}, depois do prazo legal de ${formatarData(l.fim)}. Só se justifica com prorrogação (art. 5º).`,
      })
    }
  }

  if (p.programacao.estado === 'nao_localizada' && p.programacao.vencida) {
    alertas.push({
      id: 'programacao-ausente',
      severidade: 'atencao',
      titulo: 'Plano de trabalho não localizado',
      texto: `A programação finalística deveria ser inserida em até 60 dias do recebimento, até ${formatarData(p.programacao.devidaAte)} (IN TCU 93/2024, art. 2º, §6º). Nenhum plano de trabalho consta no Transferegov. ${AUSENCIA_NAO_PROVA}`,
    })
  }

  if (p.relatorios.estado !== 'avaliado') return alertas
  const { ciclos, final } = p.relatorios

  const ciclo = ciclos[ciclos.length - 1]
  if (ciclo && !p.concluido) {
    const marco = formatarData(ciclo.marco)
    if (ciclo.situacao === 'nao_localizado') {
      alertas.push({
        id: 'relatorio-anual',
        severidade: antigosConsultados ? 'atencao' : 'info',
        titulo: `Relatório de gestão de ${marco} não localizado na fonte`,
        texto: `O relatório anual deve ser inserido até ${marco} (IN TCU 93/2024, art. 3º, §1º). Nenhum relatório desse ciclo consta no Transferegov. ${AUSENCIA_NAO_PROVA}${notaAntigos}`,
      })
    } else if (ciclo.situacao === 'em_elaboracao') {
      alertas.push({
        id: 'relatorio-anual',
        severidade: 'atencao',
        titulo: `Relatório de gestão de ${marco} em elaboração`,
        texto: `Há relatório iniciado em ${formatarData(ciclo.relatorioEm)}, ainda não disponibilizado no Transferegov (prazo: ${marco}).`,
      })
    } else if (ciclo.situacao === 'localizado_apos_marco') {
      alertas.push({
        id: 'relatorio-anual',
        severidade: 'info',
        titulo: `Relatório de gestão inserido após ${marco}`,
        texto: `O relatório consta com data de ${formatarData(ciclo.relatorioEm)}, depois do marco de ${marco} (IN TCU 93/2024, art. 3º, §1º).`,
      })
    } else if (ciclo.situacao === 'modelo_antigo_sem_data') {
      alertas.push({
        id: 'relatorio-anual',
        severidade: 'info',
        titulo: 'Relatório só no modelo antigo',
        texto: `Há relatório no modelo antigo, mas a fonte não informa a data: não dá para verificar o ciclo de ${marco}.`,
      })
    }
  }

  if (final && final.situacao !== 'localizado' && final.situacao !== 'ainda_nao_devido') {
    const quando = final.devidoAte
      ? `O relatório final seria devido até ${formatarData(final.devidoAte)}: 60 dias do fim do prazo declarado ou da conclusão, o que ocorrer primeiro (Portaria MGI 7.562/2026, art. 3º, §1º).`
      : 'O plano não informa o fim do prazo declarado: a data-limite do relatório final não é calculável (Portaria MGI 7.562/2026, art. 3º, §1º).'
    const aplicabilidade = final.aplicabilidadeAConfirmar
      ? ` Esse prazo de 60 dias passou a valer com a publicação da Portaria em ${formatarData(VIGENCIA_PORTARIA_7562)}; para datas anteriores, aplicabilidade a confirmar.`
      : ''
    const situacao = {
      nao_localizado: { titulo: 'Relatório de gestão final não localizado', texto: `Nenhum relatório final consta no Transferegov. ${AUSENCIA_NAO_PROVA}${notaAntigos}` },
      em_elaboracao: { titulo: 'Relatório de gestão final em elaboração', texto: `Há relatório final iniciado em ${formatarData(final.relatorioEm)}, ainda não disponibilizado.` },
      modelo_antigo_sem_data: { titulo: 'Relatório final: só há relatório no modelo antigo', texto: 'Há relatório no modelo antigo (sem data e sem tipo na fonte); não dá para saber se é o final.' },
    }[final.situacao]
    const severidade =
      final.situacao === 'modelo_antigo_sem_data' || final.aplicabilidadeAConfirmar || (final.situacao === 'nao_localizado' && !antigosConsultados)
        ? 'info'
        : 'atencao'
    alertas.push({ id: 'relatorio-final', severidade, titulo: situacao.titulo, texto: `${quando} ${situacao.texto}${aplicabilidade}` })
  }

  return alertas
}
