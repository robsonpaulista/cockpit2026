-- Agenda de Gabinete · nível ajustado manualmente (A / B / C) por liderança.
-- NULL = usa o nível calculado automaticamente.
-- Rodar no SQL Editor do Supabase.

ALTER TABLE public.territorio_liderancas
  ADD COLUMN IF NOT EXISTS nivel_gabinete TEXT;

ALTER TABLE public.territorio_liderancas
  DROP CONSTRAINT IF EXISTS territorio_liderancas_nivel_gabinete_check;

ALTER TABLE public.territorio_liderancas
  ADD CONSTRAINT territorio_liderancas_nivel_gabinete_check
  CHECK (nivel_gabinete IS NULL OR nivel_gabinete IN ('A', 'B', 'C'));

COMMENT ON COLUMN public.territorio_liderancas.nivel_gabinete IS
  'Nível da Agenda de Gabinete ajustado manualmente (A = núcleo, B = atenção, C = base). NULL = automático.';

NOTIFY pgrst, 'reload schema';
