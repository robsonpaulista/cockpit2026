  -- ============================================
  -- PROPOSTA (não aplicar automaticamente)
  -- Estende o acompanhamento para o coletor Portal da Transparência (CGU).
  --
  -- Fonte operacional: ZIP dados abertos EmendasParlamentares
  --   (scripts/sync-emendas-portal-linhas.mjs → data/emendas-portal-linhas.json).
  -- Sem chave de API.
  --
  -- Regras do projeto:
  -- - Não destrutivo: só amplia CHECKs e documenta o uso de emendas_consultas.
  -- - Não altera public.emendas.
  -- - Vínculo emenda↔linha do ZIP fica em emendas_consultas
  --   (fonte = 'portal_transparencia', chave = emenda_id), como JSON
  --   ResultadoPortalEmenda — sem confirmação silenciosa de cadastro.
  -- ============================================

  -- 1) Liberar a fonte no cache de consultas
  ALTER TABLE public.emendas_consultas
    DROP CONSTRAINT IF EXISTS emendas_consultas_fonte_check;

  ALTER TABLE public.emendas_consultas
    ADD CONSTRAINT emendas_consultas_fonte_check
    CHECK (fonte IN (
      'transferegov_planos',
      'transferegov_plano',
      'ligacao',
      'pncp',
      'obrasgov',
      'tce_pi',
      'portal_transparencia'
    ));

  COMMENT ON TABLE public.emendas_consultas IS
    'Cache de consultas às fontes. portal_transparencia: chave=emenda_id (ResultadoPortalEmenda do ZIP CGU).';

  -- 2) (Opcional, conjunto 3) Identificadores oficiais sugeridos pelo Portal —
  --    manter como tabela à parte, sem editar emendas. NÃO criar aqui sem autorização.
  -- CREATE TABLE public.emendas_identificadores (...);
