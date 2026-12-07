import {
  Building2,
  Calculator,
  CalendarDays,
  ClipboardList,
  Landmark,
  MapPin,
  Radar,
  Users,
  Vote,
  type LucideIcon,
} from 'lucide-react'
import { canAccessPage, canAccessSidebarItem, canAccessTab, type CanAccessFn } from '@/lib/page-access'
import {
  AGENDA_HREF,
  ATENDIMENTO_HREF,
  CHAPA_FEDERAL_HREF,
  RESULTADO_2026_HREF,
} from '@/lib/resumo-eleicoes-hub-route'
import {
  TERRITORIO_CAMPO_TAB_DEMANDAS,
  TERRITORIO_CAMPO_TAB_LIDERANCAS,
  TERRITORIO_CAMPO_TAB_VISITAS,
  territorioCampoHref,
} from '@/lib/territorio-campo-route'

export type FaseDemo = 'relacionamento' | 'campo' | 'recursos' | 'estrategia' | 'resultado'

export const ROTULO_FASE: Record<FaseDemo, string> = {
  relacionamento: 'Relacionamento',
  campo: 'Campo',
  recursos: 'Recursos',
  estrategia: 'Estratégia',
  resultado: 'Eleição',
}

export interface MetricaExemplo {
  rotulo: string
  valor: string
}

/** Mini-tela ilustrativa: sempre com dados fictícios, nunca lê o banco. */
export interface ExemploEtapa {
  titulo: string
  metricas: readonly MetricaExemplo[]
  linhas: readonly string[]
}

export interface EtapaDemo {
  id: string
  fase: FaseDemo
  /** Nome do módulo como aparece no menu lateral. */
  modulo: string
  /** Rótulo curto sob o nó do fluxo. */
  rotuloCurto: string
  titulo: string
  descricao: string
  acoes: readonly string[]
  /** O que esta etapa entrega para a seguinte. */
  entrega: string
  href: string
  icone: LucideIcon
  exemplo: ExemploEtapa
  /** Mesmas regras de permissão da sidebar: o link só aparece se o módulo estiver liberado. */
  permissao: (canAccess: CanAccessFn) => boolean
}

export const ETAPAS_DEMO: readonly EtapaDemo[] = [
  {
    id: 'atendimento',
    fase: 'relacionamento',
    modulo: 'Resumo Eleições · Atendimento',
    rotuloCurto: 'Atendimento',
    titulo: 'Conhecer a cidade antes de receber a liderança',
    descricao:
      'Ao atender uma liderança, o sistema abre o cenário do município: população e eleitorado, perfil socioeconômico do IBGE, votação por candidato, quem sobe, cai ou estreia desde 2022 e a expectativa para 2026.',
    acoes: [
      'Escolher o município e ver o cenário político em uma única tela',
      'Comparar a votação de 2022 com 2026 e com a expectativa',
      'Marcar lideranças e abrir os detalhes de cada uma',
    ],
    entrega: 'Define com quem conversar e o que cobrar em cada cidade.',
    href: ATENDIMENTO_HREF,
    icone: ClipboardList,
    exemplo: {
      titulo: 'Cidade Exemplo · Pequeno Porte II',
      metricas: [
        { rotulo: 'Eleitorado', valor: '30.000' },
        { rotulo: 'Lideranças', valor: '05' },
        { rotulo: 'vs. 2022', valor: '−12%' },
      ],
      linhas: [
        'Perfil IBGE: renda, saneamento e escolaridade',
        'Quem sobe, cai e estreia desde 2022',
        'Expectativa 2026 para a cidade',
      ],
    },
    permissao: (c) => canAccessSidebarItem(c, 'resumo-eleicoes-principal'),
  },
  {
    id: 'liderancas',
    fase: 'relacionamento',
    modulo: 'Base Eleitoral · Lideranças',
    rotuloCurto: 'Lideranças',
    titulo: 'Cadastrar e manter a base de lideranças',
    descricao:
      'Gestão cadastral das lideranças da base: quem são, em que município atuam, qual o cargo e qual o cenário eleitoral, com comparação entre desempenho e expectativa.',
    acoes: [
      'Cadastrar e atualizar lideranças por município e cargo',
      'Acompanhar o cenário eleitoral de cada uma',
      'Comparar desempenho com a expectativa',
    ],
    entrega: 'A base cadastrada é o ponto de partida para agendar, registrar demandas e planejar visitas.',
    href: territorioCampoHref(TERRITORIO_CAMPO_TAB_LIDERANCAS),
    icone: Users,
    exemplo: {
      titulo: 'Cadastro de lideranças',
      metricas: [
        { rotulo: 'Cadastradas', valor: '12' },
        { rotulo: 'Municípios', valor: '4' },
        { rotulo: 'Cargos', valor: '3' },
      ],
      linhas: [
        'Maria Exemplo · Vereadora · Cidade Exemplo',
        'João Modelo · Ex-prefeito · Vila Modelo',
        'Ana Teste · Liderança comunitária · Cidade Exemplo',
      ],
    },
    permissao: (c) => canAccessTab(c, 'territorio', TERRITORIO_CAMPO_TAB_LIDERANCAS),
  },
  {
    id: 'agenda',
    fase: 'relacionamento',
    modulo: 'Agenda · Agenda de Gabinete',
    rotuloCurto: 'Agenda',
    titulo: 'Transformar atendimentos em compromissos',
    descricao:
      'Organização e acompanhamento dos atendimentos às lideranças, com geração automática da agenda e registro de compromissos do candidato.',
    acoes: [
      'Registrar compromissos e atendimentos',
      'Gerar a agenda do gabinete a partir dos atendimentos às lideranças',
      'Filtrar por próximos dias, situação e origem',
    ],
    entrega: 'Cada compromisso marcado vira uma visita, uma demanda ou um retorno a cobrar.',
    href: AGENDA_HREF,
    icone: CalendarDays,
    exemplo: {
      titulo: 'Próximos dias',
      metricas: [
        { rotulo: 'Hoje', valor: '3' },
        { rotulo: 'Na semana', valor: '11' },
        { rotulo: 'Atendimentos', valor: '6' },
      ],
      linhas: [
        '09:00 · Atendimento a liderança · Cidade Exemplo',
        '11:30 · Reunião de gabinete',
        '15:00 · Visita à Vila Modelo',
      ],
    },
    permissao: (c) => canAccessSidebarItem(c, 'agenda'),
  },
  {
    id: 'demandas',
    fase: 'campo',
    modulo: 'Base Eleitoral · Demandas',
    rotuloCurto: 'Demandas',
    titulo: 'Registrar o que cada município pede',
    descricao:
      'Demandas municipais e obras vinculadas à base territorial: o que foi pedido nos atendimentos e o que já está em andamento em cada cidade.',
    acoes: [
      'Registrar demandas trazidas nos atendimentos',
      'Acompanhar as obras vinculadas a cada município',
      'Consultar o que está aberto, em análise ou entregue',
    ],
    entrega: 'Mostra onde há necessidade concreta, e é aí que os recursos devem chegar.',
    href: territorioCampoHref(TERRITORIO_CAMPO_TAB_DEMANDAS),
    icone: Building2,
    exemplo: {
      titulo: 'Demandas e obras',
      metricas: [
        { rotulo: 'Abertas', valor: '8' },
        { rotulo: 'Obras vinculadas', valor: '3' },
        { rotulo: 'Municípios', valor: '2' },
      ],
      linhas: [
        'Pavimentação · rua central · aberta',
        'Unidade de saúde · reforma · obra vinculada',
        'Quadra poliesportiva · em análise',
      ],
    },
    permissao: (c) => canAccessTab(c, 'territorio', TERRITORIO_CAMPO_TAB_DEMANDAS),
  },
  {
    id: 'visitas',
    fase: 'campo',
    modulo: 'Base Eleitoral · Visitas',
    rotuloCurto: 'Visitas',
    titulo: 'Levar o mandato até o território',
    descricao:
      'Cobertura e acompanhamento das visitas territoriais por município, com a agenda de campo e a cobertura de 2026.',
    acoes: [
      'Planejar a agenda de campo',
      'Acompanhar a cobertura de 2026 município a município',
      'Identificar as cidades que ainda não receberam visita',
    ],
    entrega: 'Fecha o contato presencial e gera novas lideranças, demandas e compromissos.',
    href: territorioCampoHref(TERRITORIO_CAMPO_TAB_VISITAS),
    icone: MapPin,
    exemplo: {
      titulo: 'Cobertura 2026',
      metricas: [
        { rotulo: 'Visitados', valor: '42' },
        { rotulo: 'A visitar', valor: '18' },
        { rotulo: 'Cobertura', valor: '70%' },
      ],
      linhas: [
        'Cidade Exemplo · visitada',
        'Vila Modelo · visita agendada',
        'Vale Teste · sem visita',
      ],
    },
    permissao: (c) => canAccessTab(c, 'territorio', TERRITORIO_CAMPO_TAB_VISITAS),
  },
  {
    id: 'emendas',
    fase: 'recursos',
    modulo: 'Emendas',
    rotuloCurto: 'Emendas',
    titulo: 'Acompanhar os recursos que chegam ao município',
    descricao:
      'Acompanhamento de emendas por exercício, município e status de pagamento, com o detalhe de cada plano de trabalho, prazos legais e alertas de relatórios.',
    acoes: [
      'Ver as emendas por exercício, município e situação de pagamento',
      'Acompanhar cada plano de trabalho com prazos e alertas',
      'Revisar manualmente o que o sistema sinaliza',
    ],
    entrega: 'Dá o resultado concreto para levar de volta às lideranças no próximo atendimento.',
    href: '/dashboard/emendas',
    icone: Landmark,
    exemplo: {
      titulo: 'Acompanhamento por exercício',
      metricas: [
        { rotulo: 'Planos', valor: '6' },
        { rotulo: 'Em execução', valor: '4' },
        { rotulo: 'Alertas', valor: '2' },
      ],
      linhas: [
        'Plano 0001 · relatório anual até 30/06',
        'Plano 0002 · pagamento efetuado',
        'Plano 0003 · programação pendente',
      ],
    },
    permissao: (c) => canAccessSidebarItem(c, 'emendas'),
  },
  {
    id: 'chapas',
    fase: 'estrategia',
    modulo: 'Chapas',
    rotuloCurto: 'Chapas',
    titulo: 'Simular a chapa e projetar as cadeiras',
    descricao:
      'Simulador de chapas federal e estadual: projeção interativa de votos, vagas diretas e sobras pelo método D’Hondt.',
    acoes: [
      'Montar cenários de chapa',
      'Projetar os votos de cada candidato',
      'Ver as vagas diretas e a disputa pelas sobras',
    ],
    entrega: 'Transforma a base mapeada em uma projeção de cadeiras.',
    href: CHAPA_FEDERAL_HREF,
    icone: Calculator,
    exemplo: {
      titulo: 'Simulador · Federal',
      metricas: [
        { rotulo: 'Votos projetados', valor: '120.000' },
        { rotulo: 'Vagas diretas', valor: '2' },
        { rotulo: 'Sobras', valor: '1' },
      ],
      linhas: [
        'Candidato A · 38.000 votos',
        'Candidato B · 31.000 votos',
        'Chapa em sobra · disputa a última vaga',
      ],
    },
    permissao: (c) => canAccessSidebarItem(c, 'chapas'),
  },
  {
    id: 'radar',
    fase: 'estrategia',
    modulo: 'Radar Eleitoral',
    rotuloCurto: 'Radar',
    titulo: 'Acompanhar o ambiente político em tempo real',
    descricao:
      'Inteligência consolidada de notícias, Instagram, YouTube, buscas e anúncios dos candidatos monitorados.',
    acoes: [
      'Ver o panorama de notícias e menções',
      'Receber alertas sobre assuntos em alta',
      'Acompanhar Instagram, YouTube, buscas e anúncios',
    ],
    entrega: 'Mostra o clima em torno da campanha para ajustar a estratégia antes da urna.',
    href: '/dashboard/noticias/monitoramento',
    icone: Radar,
    exemplo: {
      titulo: 'Panorama',
      metricas: [
        { rotulo: 'Notícias', valor: '128' },
        { rotulo: 'Alertas', valor: '6' },
        { rotulo: 'YouTube', valor: '34' },
      ],
      linhas: [
        'Notícia regional · tom positivo',
        'Alerta · assunto em alta na cidade',
        'Anúncio · novo criativo no Instagram',
      ],
    },
    permissao: (c) => canAccessPage(c, 'noticias'),
  },
  {
    id: 'resultado',
    fase: 'resultado',
    modulo: 'Resultado 2026',
    rotuloCurto: 'Resultado 2026',
    titulo: 'A eleição propriamente dita',
    descricao:
      'Apuração de 2026: a votação do candidato por município, local de votação e seção, comparada com a base cadastrada e com a expectativa.',
    acoes: [
      'Acompanhar a votação por município e por seção',
      'Comparar o resultado com a base e com a expectativa',
      'Ver o mapa de votos do estado',
    ],
    entrega: 'O resultado de 2026 vira a nova referência no Atendimento de cada cidade, e o ciclo recomeça.',
    href: RESULTADO_2026_HREF,
    icone: Vote,
    exemplo: {
      titulo: 'Apuração 2026 · Cidade Exemplo',
      metricas: [
        { rotulo: 'Votos', valor: '2.600' },
        { rotulo: 'Seções', valor: '120' },
        { rotulo: 'vs. 2022', valor: '+8%' },
      ],
      linhas: [
        'Votação por seção e local de votação',
        'Comparativo com a base cadastrada',
        'Mapa de votos por município',
      ],
    },
    permissao: (c) => canAccessSidebarItem(c, 'resultado-2026'),
  },
]
