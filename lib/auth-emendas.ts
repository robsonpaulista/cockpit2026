import { NextResponse } from 'next/server'
import type { SupabaseClient, User } from '@supabase/supabase-js'

const PAGE_KEY = 'emendas'

/** Admin ou usuário com a página `emendas` (mesma regra da função SQL emendas_tem_acesso). */
export async function ensureEmendasAccess(supabase: SupabaseClient): Promise<{ user: User } | NextResponse> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle()
  if ((profile as { is_admin?: boolean } | null)?.is_admin) return { user }

  const { data: perms } = await supabase.from('profile_permissions').select('page_key').eq('profile_id', user.id)
  if ((perms ?? []).some((r: { page_key: string }) => r.page_key === PAGE_KEY)) return { user }

  return NextResponse.json({ error: 'Sem permissão para emendas.' }, { status: 403 })
}
