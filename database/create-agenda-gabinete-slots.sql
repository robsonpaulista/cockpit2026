-- Agenda de Gabinete · edições manuais de horários, trocas de posição e encaixes (segunda 16h–18h).
-- Rodar no SQL Editor do Supabase.

CREATE TABLE IF NOT EXISTS public.agenda_gabinete_slots (
  data DATE NOT NULL,
  inicio TEXT NOT NULL,
  lideranca_id INTEGER REFERENCES public.territorio_liderancas(id) ON DELETE SET NULL,
  nota TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (data, inicio)
);

COMMENT ON TABLE public.agenda_gabinete_slots IS
  'Edições manuais de horários da Agenda de Gabinete (troca de liderança, alternância de horário e encaixes/urgências).';

NOTIFY pgrst, 'reload schema';
