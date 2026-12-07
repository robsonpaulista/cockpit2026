import type {
  Alerta,
  FichaBruta,
  FichaEmenda,
  Fonte,
  RelatorioGestaoEspecial,
  Sinal,
} from '@/lib/transferegov-especiais/types'

const MS_DIA = 86_400_000
/** Referência do briefing: teto de 36 meses para execução. Confirmar na norma aplicável a cada caso. */
const TETO_MESES_REFERENCIA = 36
const DIAS_ALERTA_PRAZO = 90
const DIAS_ALERTA_TETO = 180
const DIAS_RELATORIO_DEFASADO = 90
const DIAS_SEM_RELATORIO = 180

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

function somarMeses(data: Date, meses: number): Date {
  const d = new Date(data.getTime())
  d.setUTCMonth(d.getUTCMonth() + meses)
  return d
}

function diasEntre(de: Date, ate: Date): number {
  return Math.floor((ate.getTime() - de.getTime()) / MS_DIA)
}

function textoSituacao(s: string | null | undefined): string {
  if (!s) return '—'
  if (s.toUpperCase() === 'CONCLUIDO_NT_TCU') return 'Concluído (NT TCU)'
  const t = s.replace(/_/g, ' ').toLowerCase()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function ehConcluido(situacao: string | null | undefined): boolean {
  return (situacao ?? '').toUpperCase().startsWith('CONCLUIDO')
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
  const inicio = paraData(planoTrabalho?.data_inicio_execucao_plano_trabalho)
  const fimDeclarado = paraData(planoTrabalho?.data_fim_execucao_plano_trabalho)
  const mesesDeclarados = planoTrabalho?.prazo_execucao_meses_plano_trabalho ?? null
  const concluido = ehConcluido(planoTrabalho?.situacao_plano_trabalho)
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
  const ultimo = ultimoRelatorio(relatorios)
  const dataUltimo = paraData(ultimo?.data_e_hora_relatorio_gestao_novo)
  if (errRel) {
    sinais.push({
      id: 'relatorio_gestao',
      rotulo: 'Relatório de gestão',
      fonte: 'Transferegov',
      estado: 'sem_dados',
      resumo: 'A fonte falhou; não dá para afirmar nada sobre relatórios.',
      detalhes: [errRel],
    })
  } else if (!ultimo) {
    sinais.push({
      id: 'relatorio_gestao',
      rotulo: 'Relatório de gestão',
      fonte: 'Transferegov',
      estado: 'nao_encontrado',
      resumo: 'Nenhum relatório de gestão localizado.',
      detalhes: [],
    })
  } else {
    sinais.push({
      id: 'relatorio_gestao',
      rotulo: 'Relatório de gestão',
      fonte: 'Transferegov',
      estado: 'confirmado',
      resumo: `Último: ${ultimo.tipo_relatorio_gestao_novo ?? '—'} em ${formatarData(ultimo.data_e_hora_relatorio_gestao_novo)} · executado ${formatarBrl(ultimo.valor_executado_relatorio_gestao_novo)}, pendente ${formatarBrl(ultimo.valor_pendente_relatorio_gestao_novo)}`,
      detalhes: relatorios.map(
        (r) =>
          `${r.tipo_relatorio_gestao_novo ?? '—'} em ${formatarData(r.data_e_hora_relatorio_gestao_novo)} (${textoSituacao(r.situacao_relatorio_gestao_novo)}): executado ${formatarBrl(r.valor_executado_relatorio_gestao_novo)}`,
      ),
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
  const idadeRelatorioDias = dataUltimo ? diasEntre(dataUltimo, hoje) : null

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

  if (inicio && !concluido) {
    const teto = somarMeses(inicio, TETO_MESES_REFERENCIA)
    const diasParaTeto = diasEntre(hoje, teto)
    const igualAoDeclarado = mesesDeclarados === TETO_MESES_REFERENCIA
    if (!igualAoDeclarado && diasParaTeto <= DIAS_ALERTA_TETO) {
      alertas.push({
        id: 'teto-referencia',
        severidade: diasParaTeto < 0 ? 'critico' : 'atencao',
        titulo: `Teto de referência de ${TETO_MESES_REFERENCIA} meses`,
        texto:
          diasParaTeto < 0
            ? `O teto de ${TETO_MESES_REFERENCIA} meses contados do início (${formatarData(inicio.toISOString())}) venceu em ${formatarData(teto.toISOString())}. Confirmar a norma aplicável.`
            : `O teto de ${TETO_MESES_REFERENCIA} meses contados do início vence em ${formatarData(teto.toISOString())}. Confirmar a norma aplicável.`,
      })
    }
    /* Quando o prazo declarado já é o teto, o alerta de prazo declarado cobre o caso. */
  }

  if (ultimo) {
    if (executadoZero) {
      const defasado = idadeRelatorioDias != null && idadeRelatorioDias > DIAS_RELATORIO_DEFASADO
      alertas.push({
        id: 'sem-execucao-informada',
        severidade: 'atencao',
        titulo: 'Sem execução informada no último relatório',
        texto: `O último relatório (${formatarData(ultimo.data_e_hora_relatorio_gestao_novo)}, ${ultimo.tipo_relatorio_gestao_novo ?? 'tipo não informado'}) não informa valor executado${defasado && idadeRelatorioDias != null ? `. Ele tem ${mesesAprox(idadeRelatorioDias)} e pode estar defasado` : ''}. Isso não prova que a obra esteja parada.`,
      })
      if (concluido && (ultimo.tipo_relatorio_gestao_novo ?? '').toLowerCase() === 'final') {
        alertas.push({
          id: 'concluido-sem-execucao',
          severidade: 'atencao',
          titulo: 'Plano concluído com relatório final sem execução',
          texto: 'O plano consta como concluído, mas o relatório final informa valor executado zerado. Vale checar o dado com a prefeitura.',
        })
      }
    }
  } else if (!errRel && planoTrabalho && !concluido && dataPrimeiraOb) {
    if (diasEntre(dataPrimeiraOb, hoje) > DIAS_SEM_RELATORIO) {
      alertas.push({
        id: 'sem-relatorio',
        severidade: 'atencao',
        titulo: 'Nenhum relatório de gestão localizado',
        texto: `Pagamento há ${mesesAprox(diasEntre(dataPrimeiraOb, hoje))} e nenhum relatório de gestão consta na fonte.`,
      })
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

  return {
    idPlanoAcao,
    codigoEmenda: plano?.codigo_emenda_parlamentar_formatado_plano_acao ?? null,
    beneficiario: plano?.nome_beneficiario_plano_acao ?? null,
    objeto: executores[0]?.objeto_executor ?? null,
    valorPlano,
    valorPago: obs.length > 0 ? valorPago : null,
    sinais,
    alertas,
    geradoEm: hoje.toISOString(),
  }
}
