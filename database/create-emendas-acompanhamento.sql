  -- ============================================
  -- ACOMPANHAMENTO DE EMENDAS (Transferegov × PNCP × Obrasgov)
  -- Execute no SQL Editor do Supabase. Idempotente e não destrutivo:
  -- só cria objetos novos (tabelas emendas_*), não altera a tabela public.emendas.
  --
  -- Regras:
  -- - Leitura: admin ou quem tem a página 'emendas' (profile_permissions).
  -- - Escrita direta: ninguém pela Data API. Sincronização usa service role;
  --   revisões humanas passam pelas funções emendas_revisar_* (SECURITY DEFINER),
  --   que registram responsável, data, justificativa e evidência.
  -- - Sincronização nunca altera colunas de decisão (decisao, decidido_*, justificativa, evidencia).
  -- ============================================

  -- 1) Acesso
  CREATE OR REPLACE FUNCTION public.emendas_tem_acesso()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin)
        OR EXISTS (
          SELECT 1 FROM public.profile_permissions pp
          WHERE pp.profile_id = auth.uid() AND pp.page_key = 'emendas'
        );
  $$;

  REVOKE ALL ON FUNCTION public.emendas_tem_acesso() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.emendas_tem_acesso() TO authenticated;

  -- 2) Destinações: emenda -> plano de ação do Transferegov (uma emenda pode ter vários planos/beneficiários)
  CREATE TABLE IF NOT EXISTS public.emendas_destinacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    emenda_id UUID NOT NULL REFERENCES public.emendas(id) ON DELETE CASCADE,
    fonte TEXT NOT NULL DEFAULT 'transferegov_especiais',
    id_plano_acao BIGINT NOT NULL,
    codigo_emenda TEXT,
    beneficiario TEXT,
    cnpj_beneficiario TEXT,
    valor_plano NUMERIC(15, 2),
    estado_ligacao TEXT NOT NULL CHECK (estado_ligacao IN ('ligada', 'provavel', 'ambigua', 'manual')),
    criterios JSONB NOT NULL DEFAULT '[]'::jsonb,
    motivo TEXT,
    decisao TEXT NOT NULL DEFAULT 'pendente' CHECK (decisao IN ('pendente', 'confirmada', 'rejeitada')),
    decidido_por UUID REFERENCES auth.users(id),
    decidido_em TIMESTAMPTZ,
    justificativa TEXT,
    evidencia TEXT,
    detectado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (emenda_id, fonte, id_plano_acao)
  );

  CREATE INDEX IF NOT EXISTS idx_emendas_destinacoes_plano ON public.emendas_destinacoes (id_plano_acao);
  CREATE INDEX IF NOT EXISTS idx_emendas_destinacoes_emenda ON public.emendas_destinacoes (emenda_id);

  -- 3) Cache de consultas às fontes (última completa preservada; parcial guardada à parte)
  CREATE TABLE IF NOT EXISTS public.emendas_consultas (
    fonte TEXT NOT NULL CHECK (fonte IN ('transferegov_planos', 'transferegov_plano', 'ligacao', 'pncp', 'obrasgov', 'tce_pi')),
    chave TEXT NOT NULL,
    ultimo_completo JSONB,
    ultimo_completo_em TIMESTAMPTZ,
    ultimo_parcial JSONB,
    ultimo_parcial_em TIMESTAMPTZ,
    ultimo_parcial_falhas JSONB,
    ultima_tentativa_em TIMESTAMPTZ,
    ultima_tentativa_status TEXT CHECK (ultima_tentativa_status IN ('completo', 'parcial', 'falha')),
    ultima_falha TEXT,
    falhas_seguidas INTEGER NOT NULL DEFAULT 0,
    em_execucao_desde TIMESTAMPTZ,
    em_execucao_por UUID,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (fonte, chave)
  );

  CREATE INDEX IF NOT EXISTS idx_emendas_consultas_tentativa ON public.emendas_consultas (fonte, ultima_tentativa_em);

  -- 4) Candidatos (PNCP, Obrasgov e futuras fontes). Candidato nunca é evidência sem revisão humana.
  CREATE TABLE IF NOT EXISTS public.emendas_candidatos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_plano_acao BIGINT NOT NULL,
    fonte TEXT NOT NULL CHECK (fonte IN ('pncp', 'obrasgov', 'tce_pi')),
    id_externo TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('contrato', 'licitacao', 'obra', 'outro')),
    titulo TEXT,
    descricao TEXT,
    valor NUMERIC(15, 2),
    data_referencia DATE,
    situacao TEXT,
    url TEXT,
    nivel TEXT NOT NULL CHECK (nivel IN ('forte', 'media', 'fraca')),
    pontuacao NUMERIC(5, 1) NOT NULL DEFAULT 0,
    criterios JSONB NOT NULL DEFAULT '{}'::jsonb,
    dados JSONB,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    decisao TEXT NOT NULL DEFAULT 'pendente' CHECK (decisao IN ('pendente', 'confirmado', 'rejeitado')),
    decidido_por UUID REFERENCES auth.users(id),
    decidido_em TIMESTAMPTZ,
    justificativa TEXT,
    evidencia TEXT,
    primeira_deteccao_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ultima_deteccao_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sincronizacao_id UUID,
    UNIQUE (id_plano_acao, fonte, id_externo)
  );

  CREATE INDEX IF NOT EXISTS idx_emendas_candidatos_plano ON public.emendas_candidatos (id_plano_acao, fonte);

  -- 5) Vínculos oficiais (criados só por confirmação humana; revogação não apaga, desativa)
  CREATE TABLE IF NOT EXISTS public.emendas_vinculos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_plano_acao BIGINT NOT NULL,
    candidato_id UUID REFERENCES public.emendas_candidatos(id) ON DELETE RESTRICT,
    fonte TEXT NOT NULL,
    id_externo TEXT NOT NULL,
    tipo TEXT NOT NULL,
    descricao TEXT,
    valor NUMERIC(15, 2),
    url TEXT,
    confirmado_por UUID NOT NULL REFERENCES auth.users(id),
    confirmado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    justificativa TEXT NOT NULL,
    evidencia TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    revogado_por UUID REFERENCES auth.users(id),
    revogado_em TIMESTAMPTZ,
    motivo_revogacao TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS uq_emendas_vinculos_ativo
    ON public.emendas_vinculos (id_plano_acao, fonte, id_externo) WHERE ativo;

  -- 6) Histórico de revisões humanas (somente inserção)
  CREATE TABLE IF NOT EXISTS public.emendas_revisoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alvo TEXT NOT NULL CHECK (alvo IN ('candidato', 'destinacao')),
    alvo_id UUID NOT NULL,
    id_plano_acao BIGINT,
    acao TEXT NOT NULL CHECK (acao IN ('confirmar', 'rejeitar', 'desfazer')),
    decisao_anterior TEXT,
    decisao_nova TEXT,
    usuario_id UUID NOT NULL REFERENCES auth.users(id),
    justificativa TEXT NOT NULL,
    evidencia TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_emendas_revisoes_alvo ON public.emendas_revisoes (alvo, alvo_id, criado_em DESC);

  -- 7) Histórico de sincronizações
  CREATE TABLE IF NOT EXISTS public.emendas_sincronizacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    origem TEXT NOT NULL CHECK (origem IN ('cron', 'manual')),
    escopo JSONB NOT NULL DEFAULT '{}'::jsonb,
    usuario_id UUID REFERENCES auth.users(id),
    status TEXT NOT NULL DEFAULT 'executando' CHECK (status IN ('executando', 'completo', 'parcial', 'falha')),
    iniciado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    concluido_em TIMESTAMPTZ,
    totais JSONB NOT NULL DEFAULT '{}'::jsonb,
    erros JSONB NOT NULL DEFAULT '[]'::jsonb,
    log JSONB NOT NULL DEFAULT '[]'::jsonb
  );

  CREATE INDEX IF NOT EXISTS idx_emendas_sincronizacoes_inicio ON public.emendas_sincronizacoes (iniciado_em DESC);

  -- 8) RLS: leitura para quem tem acesso; nenhuma escrita direta pela Data API
  ALTER TABLE public.emendas_destinacoes ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.emendas_consultas ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.emendas_candidatos ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.emendas_vinculos ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.emendas_revisoes ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.emendas_sincronizacoes ENABLE ROW LEVEL SECURITY;

  REVOKE ALL ON TABLE public.emendas_destinacoes FROM anon, authenticated, PUBLIC;
  REVOKE ALL ON TABLE public.emendas_consultas FROM anon, authenticated, PUBLIC;
  REVOKE ALL ON TABLE public.emendas_candidatos FROM anon, authenticated, PUBLIC;
  REVOKE ALL ON TABLE public.emendas_vinculos FROM anon, authenticated, PUBLIC;
  REVOKE ALL ON TABLE public.emendas_revisoes FROM anon, authenticated, PUBLIC;
  REVOKE ALL ON TABLE public.emendas_sincronizacoes FROM anon, authenticated, PUBLIC;

  GRANT SELECT ON TABLE public.emendas_destinacoes TO authenticated;
  GRANT SELECT ON TABLE public.emendas_consultas TO authenticated;
  GRANT SELECT ON TABLE public.emendas_candidatos TO authenticated;
  GRANT SELECT ON TABLE public.emendas_vinculos TO authenticated;
  GRANT SELECT ON TABLE public.emendas_revisoes TO authenticated;
  GRANT SELECT ON TABLE public.emendas_sincronizacoes TO authenticated;

  GRANT ALL ON TABLE
    public.emendas_destinacoes, public.emendas_consultas, public.emendas_candidatos,
    public.emendas_vinculos, public.emendas_revisoes, public.emendas_sincronizacoes
  TO service_role;

  DROP POLICY IF EXISTS "Acesso emendas lê destinações" ON public.emendas_destinacoes;
  CREATE POLICY "Acesso emendas lê destinações" ON public.emendas_destinacoes
    FOR SELECT TO authenticated USING (public.emendas_tem_acesso());

  DROP POLICY IF EXISTS "Acesso emendas lê consultas" ON public.emendas_consultas;
  CREATE POLICY "Acesso emendas lê consultas" ON public.emendas_consultas
    FOR SELECT TO authenticated USING (public.emendas_tem_acesso());

  DROP POLICY IF EXISTS "Acesso emendas lê candidatos" ON public.emendas_candidatos;
  CREATE POLICY "Acesso emendas lê candidatos" ON public.emendas_candidatos
    FOR SELECT TO authenticated USING (public.emendas_tem_acesso());

  DROP POLICY IF EXISTS "Acesso emendas lê vínculos" ON public.emendas_vinculos;
  CREATE POLICY "Acesso emendas lê vínculos" ON public.emendas_vinculos
    FOR SELECT TO authenticated USING (public.emendas_tem_acesso());

  DROP POLICY IF EXISTS "Acesso emendas lê revisões" ON public.emendas_revisoes;
  CREATE POLICY "Acesso emendas lê revisões" ON public.emendas_revisoes
    FOR SELECT TO authenticated USING (public.emendas_tem_acesso());

  DROP POLICY IF EXISTS "Acesso emendas lê sincronizações" ON public.emendas_sincronizacoes;
  CREATE POLICY "Acesso emendas lê sincronizações" ON public.emendas_sincronizacoes
    FOR SELECT TO authenticated USING (public.emendas_tem_acesso());

  -- 9) Revisão humana de candidato (atômica: decisão + histórico + vínculo oficial)
  CREATE OR REPLACE FUNCTION public.emendas_revisar_candidato(
    p_candidato_id UUID,
    p_acao TEXT,
    p_justificativa TEXT,
    p_evidencia TEXT DEFAULT NULL
  )
  RETURNS public.emendas_candidatos
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_usuario UUID := auth.uid();
    v_cand public.emendas_candidatos;
    v_nova TEXT;
  BEGIN
    IF v_usuario IS NULL OR NOT public.emendas_tem_acesso() THEN
      RAISE EXCEPTION 'Sem permissão para revisar emendas' USING ERRCODE = '42501';
    END IF;
    IF p_acao NOT IN ('confirmar', 'rejeitar', 'desfazer') THEN
      RAISE EXCEPTION 'Ação inválida: %', p_acao USING ERRCODE = '22023';
    END IF;
    IF p_justificativa IS NULL OR length(btrim(p_justificativa)) < 5 THEN
      RAISE EXCEPTION 'Justificativa obrigatória (mínimo 5 caracteres)' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_cand FROM public.emendas_candidatos WHERE id = p_candidato_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Candidato não encontrado' USING ERRCODE = 'P0002';
    END IF;

    IF p_acao IN ('confirmar', 'rejeitar') AND v_cand.decisao <> 'pendente' THEN
      RAISE EXCEPTION 'Candidato já revisado (%). Desfaça antes de mudar a decisão.', v_cand.decisao USING ERRCODE = '22023';
    END IF;
    IF p_acao = 'desfazer' AND v_cand.decisao = 'pendente' THEN
      RAISE EXCEPTION 'Não há decisão para desfazer' USING ERRCODE = '22023';
    END IF;

    v_nova := CASE p_acao WHEN 'confirmar' THEN 'confirmado' WHEN 'rejeitar' THEN 'rejeitado' ELSE 'pendente' END;

    INSERT INTO public.emendas_revisoes
      (alvo, alvo_id, id_plano_acao, acao, decisao_anterior, decisao_nova, usuario_id, justificativa, evidencia)
    VALUES
      ('candidato', v_cand.id, v_cand.id_plano_acao, p_acao, v_cand.decisao, v_nova, v_usuario, btrim(p_justificativa), NULLIF(btrim(p_evidencia), ''));

    IF p_acao = 'confirmar' THEN
      INSERT INTO public.emendas_vinculos
        (id_plano_acao, candidato_id, fonte, id_externo, tipo, descricao, valor, url, confirmado_por, justificativa, evidencia)
      VALUES
        (v_cand.id_plano_acao, v_cand.id, v_cand.fonte, v_cand.id_externo, v_cand.tipo, v_cand.descricao, v_cand.valor, v_cand.url,
        v_usuario, btrim(p_justificativa), NULLIF(btrim(p_evidencia), ''));
    ELSIF p_acao = 'desfazer' AND v_cand.decisao = 'confirmado' THEN
      UPDATE public.emendas_vinculos
        SET ativo = FALSE, revogado_por = v_usuario, revogado_em = NOW(), motivo_revogacao = btrim(p_justificativa)
      WHERE candidato_id = v_cand.id AND ativo;
    END IF;

    UPDATE public.emendas_candidatos
      SET decisao = v_nova,
          decidido_por = CASE WHEN v_nova = 'pendente' THEN NULL ELSE v_usuario END,
          decidido_em = CASE WHEN v_nova = 'pendente' THEN NULL ELSE NOW() END,
          justificativa = CASE WHEN v_nova = 'pendente' THEN NULL ELSE btrim(p_justificativa) END,
          evidencia = CASE WHEN v_nova = 'pendente' THEN NULL ELSE NULLIF(btrim(p_evidencia), '') END
    WHERE id = v_cand.id
    RETURNING * INTO v_cand;

    RETURN v_cand;
  END;
  $$;

  REVOKE ALL ON FUNCTION public.emendas_revisar_candidato(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.emendas_revisar_candidato(UUID, TEXT, TEXT, TEXT) TO authenticated;

  -- 10) Revisão humana de destinação (emenda -> plano do Transferegov)
  CREATE OR REPLACE FUNCTION public.emendas_revisar_destinacao(
    p_destinacao_id UUID,
    p_acao TEXT,
    p_justificativa TEXT,
    p_evidencia TEXT DEFAULT NULL
  )
  RETURNS public.emendas_destinacoes
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  DECLARE
    v_usuario UUID := auth.uid();
    v_dest public.emendas_destinacoes;
    v_nova TEXT;
  BEGIN
    IF v_usuario IS NULL OR NOT public.emendas_tem_acesso() THEN
      RAISE EXCEPTION 'Sem permissão para revisar emendas' USING ERRCODE = '42501';
    END IF;
    IF p_acao NOT IN ('confirmar', 'rejeitar', 'desfazer') THEN
      RAISE EXCEPTION 'Ação inválida: %', p_acao USING ERRCODE = '22023';
    END IF;
    IF p_justificativa IS NULL OR length(btrim(p_justificativa)) < 5 THEN
      RAISE EXCEPTION 'Justificativa obrigatória (mínimo 5 caracteres)' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_dest FROM public.emendas_destinacoes WHERE id = p_destinacao_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Destinação não encontrada' USING ERRCODE = 'P0002';
    END IF;

    IF p_acao IN ('confirmar', 'rejeitar') AND v_dest.decisao <> 'pendente' THEN
      RAISE EXCEPTION 'Destinação já revisada (%). Desfaça antes de mudar a decisão.', v_dest.decisao USING ERRCODE = '22023';
    END IF;
    IF p_acao = 'desfazer' AND v_dest.decisao = 'pendente' THEN
      RAISE EXCEPTION 'Não há decisão para desfazer' USING ERRCODE = '22023';
    END IF;

    v_nova := CASE p_acao WHEN 'confirmar' THEN 'confirmada' WHEN 'rejeitar' THEN 'rejeitada' ELSE 'pendente' END;

    INSERT INTO public.emendas_revisoes
      (alvo, alvo_id, id_plano_acao, acao, decisao_anterior, decisao_nova, usuario_id, justificativa, evidencia)
    VALUES
      ('destinacao', v_dest.id, v_dest.id_plano_acao, p_acao, v_dest.decisao, v_nova, v_usuario, btrim(p_justificativa), NULLIF(btrim(p_evidencia), ''));

    UPDATE public.emendas_destinacoes
      SET decisao = v_nova,
          decidido_por = CASE WHEN v_nova = 'pendente' THEN NULL ELSE v_usuario END,
          decidido_em = CASE WHEN v_nova = 'pendente' THEN NULL ELSE NOW() END,
          justificativa = CASE WHEN v_nova = 'pendente' THEN NULL ELSE btrim(p_justificativa) END,
          evidencia = CASE WHEN v_nova = 'pendente' THEN NULL ELSE NULLIF(btrim(p_evidencia), '') END,
          atualizado_em = NOW()
    WHERE id = v_dest.id
    RETURNING * INTO v_dest;

    RETURN v_dest;
  END;
  $$;

  REVOKE ALL ON FUNCTION public.emendas_revisar_destinacao(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.emendas_revisar_destinacao(UUID, TEXT, TEXT, TEXT) TO authenticated;

  COMMENT ON TABLE public.emendas_destinacoes IS 'Emenda -> plano de ação do Transferegov (id_plano_acao); decisão humana preservada pela sincronização';
  COMMENT ON TABLE public.emendas_consultas IS 'Cache por fonte/chave: última consulta completa e última parcial separadas';
  COMMENT ON TABLE public.emendas_candidatos IS 'Candidatos de contrato/licitação/obra; não são evidência sem revisão humana';
  COMMENT ON TABLE public.emendas_vinculos IS 'Vínculos oficiais confirmados por pessoa; revogação desativa, não apaga';
  COMMENT ON TABLE public.emendas_revisoes IS 'Histórico (somente inserção) de confirmações, rejeições e desfazer';
  COMMENT ON TABLE public.emendas_sincronizacoes IS 'Execuções de sincronização (cron/manual) com totais, erros e log';
