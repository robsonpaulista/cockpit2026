-- Sessão ativa do fluxo de atendimento (compartilhada entre usuários).
-- Quando alguém inicia pela Agenda, todos na tela de Atendimento sincronizam.
-- Rodar no SQL Editor do Supabase.

CREATE TABLE IF NOT EXISTS public.atendimento_fluxo_sessao (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  municipio TEXT NOT NULL,
  liderancas JSONB NOT NULL DEFAULT '[]'::jsonb,
  etapa INTEGER NOT NULL DEFAULT 2,
  iniciado_por UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  iniciado_por_nome TEXT,
  origem TEXT NOT NULL DEFAULT 'agenda',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.atendimento_fluxo_sessao IS
  'Única sessão ativa do fluxo guiado de atendimento (singleton id=1).';

ALTER TABLE public.atendimento_fluxo_sessao ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read atendimento_fluxo_sessao"
  ON public.atendimento_fluxo_sessao;
CREATE POLICY "Authenticated read atendimento_fluxo_sessao"
  ON public.atendimento_fluxo_sessao
  FOR SELECT
  TO authenticated
  USING (true);

-- Escrita via service role (API admin); authenticated não grava direto.
DROP POLICY IF EXISTS "Authenticated write atendimento_fluxo_sessao"
  ON public.atendimento_fluxo_sessao;

NOTIFY pgrst, 'reload schema';
