-- Lideranças · previsão de votos 2030 (próximas eleições).
-- Rodar no SQL Editor do Supabase.

ALTER TABLE public.territorio_liderancas
  ADD COLUMN IF NOT EXISTS previsao_2030 NUMERIC DEFAULT 0;

COMMENT ON COLUMN public.territorio_liderancas.previsao_2030 IS
  'Previsão de votos 2030 por liderança (editável no CRUD de Lideranças).';

NOTIFY pgrst, 'reload schema';
