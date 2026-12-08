import type { SupabaseClient } from '@supabase/supabase-js'
import { montarFicha } from '@/lib/transferegov-especiais/ficha'
import type {
  CandidatoRow,
  ConsultaRow,
  DestinacaoRow,
  FichaPersistida,
  PainelAcompanhamento,
  RevisaoRow,
  SincronizacaoRow,
  VinculoRow,
} from '@/lib/transferegov-especiais/persistencia'
import type { ResultadoCandidatos } from '@/lib/transferegov-especiais/candidatos'
import type { ResultadoPortalEmenda } from '@/lib/services/portal-transparencia-emendas'
import type { FichaBruta, Ligacao } from '@/lib/transferegov-especiais/types'

export class TabelasAusentesError extends Error {}

function falhou(error: { message: string; code?: string } | null, tabela: string): void {
  if (!error) return
  if (error.code === '42P01' || error.message.includes('does not exist') || error.code === 'PGRST205') {
    throw new TabelasAusentesError(`Tabela ${tabela} não existe. Aplique database/create-emendas-acompanhamento.sql.`)
  }
  throw new Error(`${tabela}: ${error.message}`)
}

/**
 * Monta o painel só com dados persistidos (nenhuma chamada às APIs externas).
 * `db` é o cliente da sessão do usuário: as políticas RLS valem.
 * `admin` é usado apenas para resolver nomes de quem revisou.
 */
export async function carregarPainel(db: SupabaseClient, admin: SupabaseClient | null, hoje = new Date()): Promise<PainelAcompanhamento> {
  const [dest, cons, cand, vinc, rev, sinc] = await Promise.all([
    db.from('emendas_destinacoes').select('*'),
    db
      .from('emendas_consultas')
      .select('*')
      .in('fonte', ['ligacao', 'transferegov_plano', 'pncp', 'obrasgov', 'portal_transparencia']),
    db.from('emendas_candidatos').select('*').or('ativo.eq.true,decisao.neq.pendente').order('pontuacao', { ascending: false }),
    db.from('emendas_vinculos').select('*').eq('ativo', true),
    db.from('emendas_revisoes').select('*').order('criado_em', { ascending: false }).limit(500),
    db.from('emendas_sincronizacoes').select('id, origem, escopo, usuario_id, status, iniciado_em, concluido_em, totais, erros, log').order('iniciado_em', { ascending: false }).limit(5),
  ])
  falhou(dest.error, 'emendas_destinacoes')
  falhou(cons.error, 'emendas_consultas')
  falhou(cand.error, 'emendas_candidatos')
  falhou(vinc.error, 'emendas_vinculos')
  falhou(rev.error, 'emendas_revisoes')
  falhou(sinc.error, 'emendas_sincronizacoes')

  const ligacoes: Record<string, ConsultaRow<Ligacao>> = {}
  const portal: Record<string, ConsultaRow<ResultadoPortalEmenda>> = {}
  const consultasTransferegov: Record<string, ConsultaRow<FichaBruta>> = {}
  const consultasCandidatos: Record<string, ConsultaRow<ResultadoCandidatos>> = {}
  const fichas: Record<string, FichaPersistida> = {}

  for (const row of (cons.data ?? []) as ConsultaRow[]) {
    if (row.fonte === 'ligacao') ligacoes[row.chave] = row as ConsultaRow<Ligacao>
    else if (row.fonte === 'portal_transparencia') portal[row.chave] = row as ConsultaRow<ResultadoPortalEmenda>
    else if (row.fonte === 'transferegov_plano') {
      const r = row as ConsultaRow<FichaBruta>
      // Os dados brutos ficam no servidor; o cliente recebe a ficha já montada.
      consultasTransferegov[row.chave] = { ...r, ultimo_completo: null, ultimo_parcial: null }
      const bruta = r.ultimo_completo ?? r.ultimo_parcial
      if (bruta && bruta.plano.ok && bruta.plano.dados.length > 0) {
        // Alertas dependem da data de hoje: a ficha é recalculada a partir do dado salvo.
        fichas[row.chave] = {
          ficha: montarFicha(bruta, Number(row.chave), hoje),
          origem: r.ultimo_completo ? 'completo' : 'parcial',
          consultadoEm: r.ultimo_completo ? r.ultimo_completo_em : r.ultimo_parcial_em,
        }
      }
    } else {
      // Não reenvia a lista de candidatos guardada no cache: a tabela de candidatos é a fonte.
      const r = row as ConsultaRow<ResultadoCandidatos>
      const enxugar = (x: ResultadoCandidatos | null): ResultadoCandidatos | null => (x ? { ...x, candidatos: [] } : null)
      consultasCandidatos[row.chave] = { ...r, ultimo_completo: enxugar(r.ultimo_completo), ultimo_parcial: enxugar(r.ultimo_parcial) }
    }
  }

  const candidatos = (cand.data ?? []) as CandidatoRow[]
  const vinculos = (vinc.data ?? []) as VinculoRow[]
  const revisoes = (rev.data ?? []) as RevisaoRow[]
  const destinacoes = (dest.data ?? []) as DestinacaoRow[]
  const sincronizacoes = (sinc.data ?? []) as SincronizacaoRow[]

  const ids = new Set<string>()
  revisoes.forEach((r) => ids.add(r.usuario_id))
  candidatos.forEach((c) => c.decidido_por && ids.add(c.decidido_por))
  destinacoes.forEach((d) => d.decidido_por && ids.add(d.decidido_por))
  sincronizacoes.forEach((s) => s.usuario_id && ids.add(s.usuario_id))
  const nomesUsuarios: Record<string, string> = {}
  if (admin && ids.size > 0) {
    const { data } = await admin.from('profiles').select('id, name, email').in('id', Array.from(ids))
    for (const p of (data ?? []) as Array<{ id: string; name: string | null; email: string | null }>) {
      nomesUsuarios[p.id] = p.name || p.email || p.id
    }
  }

  return {
    destinacoes,
    ligacoes,
    portal,
    fichas,
    consultasTransferegov,
    consultasCandidatos,
    candidatos,
    vinculos,
    revisoes,
    sincronizacoes,
    nomesUsuarios,
  }
}
