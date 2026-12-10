# Homologação operacional — Acompanhamento de Emendas (Cockpit)

- **Baseline:** commit `18fa337` (main). Nenhum código, permissão, configuração de produção ou estrutura de banco foi alterado nesta fase.
- **Data das medições:** 06/12/2026, cerca de 22h (horário de Fortaleza), com dados de produção lidos em modo somente leitura.
- **Artefatos:** este relatório e `revisao-lote-destinacoes.csv` (planilha de revisão humana em lote, sem decisões preenchidas).

---

## 1. Estado atual

| Item | Valor real |
|---|---|
| Emendas cadastradas (`emendas`) | 248 |
| Emendas de Transferência Especial (RP6 TE) | 42 |
| Emendas avaliadas pela ligação (valor pago > 0, todos os tipos) | 177 (32 TE + 145 de outros tipos) |
| Destinações gravadas | 29 linhas, vindas de 27 emendas |
| — prováveis | 25 (25 emendas, 25 planos distintos) |
| — ambíguas | 4 linhas (2 emendas × 2 planos), **fora dos 25** |
| — confirmadas por pessoa | 0 |
| Planos sincronizados (ficha Transferegov completa) | 25 de 25 prováveis |
| Planos do autor no Transferegov | 40 (35 CIENTE, 5 impedidos) + 1 só na CGU (99250) |
| Candidatos ativos | 174 (PNCP 132: 1 forte, 90 médios, 41 fracos; Obrasgov 42: 28 médios, 14 fracos) |
| Candidatos rejeitados | 0 em vigor (a rejeição de teste foi desfeita) |
| Vínculos (obra confirmada) | 0 ativos, 1 revogado (teste) |
| Comprovados documentalmente | 0 |
| Revisões no histórico | 4 (testes de validação de 07/12 00:58–01:00 UTC, preservadas) |
| Testes automatizados / typecheck | 34/34 passando · `tsc --noEmit` sem erros |

**Leitura correta:** 174 candidatos **não** são 174 obras. Hoje há **zero obras identificadas**; existem 25 ligações emenda → plano que dependem de revisão humana, e apenas 1 plano (Sussuapara 74752) tem candidato classificado como forte.

---

## 2. Auditoria dos 25 planos

**Os 4 ambíguos não estão incluídos nos 25.** São linhas adicionais de 2 emendas (Corrente 2025 e Bela Vista do Piauí 2025). O sincronizador processa somente as prováveis, por isso as fichas das ambíguas não foram geradas.

Legenda dos candidatos: F/M/f = forte/médio/fraco; "—" = nenhum candidato. TG = Transferegov.

### Prováveis (25)

| # | Plano (situação) | Município · exercício | Valor pago interno | Valor do plano (TG = CGU) | Código oficial | Empenho interno × Transferegov | Critérios | Estado | Motivo da classificação | PNCP/Obrasgov · cand. PNCP · cand. Obrasgov (F/M/f) | Alertas atuais | Documentação para confirmar |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 68385 (CIENTE) | Estado do Piauí · 2024 | 2.100.000,00 | 2.100.000,00 | 202443980003 | **NE6332 ≠ 2024NE008862** | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/0M/8f · 0F/0M/0f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 2 | 74744 (CIENTE) | Várzea Grande · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | "1000000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | falha/completo · — · — | info:pagamento-parcelado | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 3 | 74745 (CIENTE) | Passagem Franca do Piauí · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | "1000000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · — · — | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 4 | 74746 (CIENTE) | Cabeceiras do Piauí · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | NE6332 = TG ✔ | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/4M/6f · 0F/4M/0f | — | Nenhum documento adicional para a ligação (empenho idêntico); anexar print da nota de empenho como evidência. |
| 5 | 74747 (CIENTE) | Cajazeiras do Piauí · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | NE4791 = TG ✔ | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | falha/completo · 0F/0M/0f · 0F/1M/0f | info:metas-excedem-plano | Nenhum documento adicional para a ligação (empenho idêntico); anexar print da nota de empenho como evidência. |
| 6 | 74748 (CIENTE) | Itaueira · 2024 | 300.000,00 | 300.000,00 | 202443980001 | "300000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/2M/0f · 0F/0M/0f | info:metas-excedem-plano | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 7 | 74749 (CIENTE) | Francisco Ayres · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | "1000000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/0M/0f · 0F/1M/0f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 8 | 74750 (CIENTE) | Luís Correia · 2024 | 1.500.000,00 | 1.500.000,00 | 202443980001 | "1500000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/15M/0f · 0F/5M/4f | info:metas-excedem-plano | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 9 | 74751 (CIENTE) | Wall Ferraz · 2024 | 2.285.792,00 | 2.285.792,00 | 202443980001 | vazio (TG: 2024NE007350) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/6M/1f · 0F/1M/0f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 10 | 74752 (CIENTE) | Sussuapara · 2024 | 500.000,00 | 500.000,00 | 202443980001 | vazio (TG: 2024NE003742) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 1F/3M/1f · 0F/0M/0f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 11 | 74753 (CIENTE) | Pedro II · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | "1000000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/0M/1f · 0F/0M/0f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 12 | 74754 (CIENTE) | Piracuruca · 2024 | 1.000.000,00 | 1.000.000,00 | 202443980001 | "1000000" (valor, não empenho) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/6M/2f · 0F/0M/1f | atencao:sem-execucao-informada atencao:concluido-sem-execucao | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 13 | 79619 (CIENTE) | Oeiras · 2025 | 198.000,00 | 198.000,00 | 202543980005 | vazio (TG: 2025NE006845) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/6M/0f · 0F/1M/0f | atencao:prazo-declarado atencao:sem-relatorio | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 14 | 79622 (CIENTE) | São Julião · 2025 | 198.000,00 | 198.000,00 | 202543980005 | vazio (TG: 2025NE006258) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · — · — | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 15 | 85039 (CIENTE) | Agricolândia · 2025 | 792.000,00 | 792.000,00 | 202543980007 | vazio (TG: 2025NE006507) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/3M/1f · 0F/1M/0f | atencao:sem-execucao-informada | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 16 | 85041 (CIENTE) | Itaueira · 2025 | 396.000,00 | 396.000,00 | 202543980007 | vazio (TG: 2025NE006506) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/3M/1f · 0F/1M/2f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 17 | 85042 (CIENTE) | Miguel Alves · 2025 | 1.188.000,00 | 1.188.000,00 | 202543980007 | vazio (TG: 2025NE007053) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/1M/1f · 0F/1M/0f | atencao:sem-execucao-informada info:metas-excedem-plano | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 18 | 85043 (CIENTE) | Tamboril do Piauí · 2025 | 396.000,00 | 396.000,00 | 202543980007 | vazio (TG: 2025NE006505) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/3M/0f · 0F/1M/0f | atencao:sem-relatorio | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 19 | 85044 (CIENTE) | Paes Landim · 2025 | 990.000,00 | 990.000,00 | 202543980007 | vazio (TG: 2025NE006504) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/2M/5f · 0F/3M/1f | critico:prazo-declarado atencao:sem-execucao-informada | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 20 | 85045 (CIENTE) | Picos · 2025 | 990.000,00 | 990.000,00 | 202543980007 | vazio (TG: 2025NE006508) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/13M/1f · 0F/3M/2f | atencao:prazo-declarado atencao:sem-relatorio | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 21 | 85046 (CIENTE) | Sussuapara · 2025 | 891.000,00 | 891.000,00 | 202543980007 | vazio (TG: 2025NE005966) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/3M/1f · 0F/0M/0f | atencao:sem-execucao-informada | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 22 | 97622 (CIENTE) | Miguel Alves · 2026 | 225.031,39 | 995.000,00 | 202643980005 | vazio (TG: 2026NE007109) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno; valor pago interno 225.031,39 ≠ valor do plano 995.000,00 | completo/completo · 0F/4M/3f · 0F/1M/1f | atencao:pago-parcial | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 23 | 97624 (CIENTE) | Paes Landim · 2026 | 995.000,00 | 995.000,00 | 202643980005 | 2026NE001695 = TG ✔ | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | completo/completo · 0F/3M/7f · 0F/0M/0f | atencao:sem-relatorio | Nenhum documento adicional para a ligação (empenho idêntico); anexar print da nota de empenho como evidência. |
| 24 | 97625 (CIENTE) | Picos · 2026 | 3.329.272,99 | 3.329.272,99 | 202643980005 | vazio (TG: 2026NE006570) | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/11M/1f · 0F/3M/2f | — | Nota de empenho (número AAAANE######) ou ofício de indicação com o código da emenda; conferir com o plano no Transferegov. |
| 25 | 97629 (CIENTE) | Luís Correia · 2026 | 1.791.000,00 | 1.791.000,00 | 202643980005 | 2026NE002674 = TG ✔ | municipio+valor+ano | provavel | município + ano + valor conferem; código oficial ausente no nome interno | parcial/completo · 0F/2M/1f · 0F/1M/1f | atencao:sem-relatorio | Nenhum documento adicional para a ligação (empenho idêntico); anexar print da nota de empenho como evidência. |

### Ambíguos (4 linhas, 2 emendas, fora dos 25)

| # | Plano (situação) | Município · exercício | Valor pago interno | Valor do plano (TG = CGU) | Código oficial | Empenho interno × Transferegov | Critérios | Estado | Motivo da classificação | PNCP/Obrasgov · cand. PNCP · cand. Obrasgov (F/M/f) | Alertas atuais | Documentação para confirmar |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 79618 (IMPEDIDO) | Corrente · 2025 | 198.000,00 | 198.000,00 | 202543980005 | vazio (TG: —) | municipio+valor | ambigua | 2 planos com mesmo município, valor e ano; este está IMPEDIDO; plano em situação IMPEDIDO | —/— · — · — | (não processado: ambíguo) | Ofício/indicação do gabinete ou tela do Transferegov mostrando qual plano substituiu o IMPEDIDO; confirmar o plano CIENTE e rejeitar o IMPEDIDO com justificativa. |
| 2 | 85047 (IMPEDIDO) | Bela Vista do Piauí · 2025 | 396.000,00 | 396.000,00 | 202543980007 | vazio (TG: —) | municipio+valor | ambigua | 2 planos com mesmo município, valor e ano; este está IMPEDIDO; plano em situação IMPEDIDO | —/— · — · — | (não processado: ambíguo) | Ofício/indicação do gabinete ou tela do Transferegov mostrando qual plano substituiu o IMPEDIDO; confirmar o plano CIENTE e rejeitar o IMPEDIDO com justificativa. |
| 3 | 86639 (CIENTE) | Corrente · 2025 | 198.000,00 | 198.000,00 | 202543980005 | vazio (TG: —) | municipio+valor | ambigua | 2 planos com mesmo município, valor e ano; este está CIENTE | —/— · — · — | (não processado: ambíguo) | Ofício/indicação do gabinete ou tela do Transferegov mostrando qual plano substituiu o IMPEDIDO; confirmar o plano CIENTE e rejeitar o IMPEDIDO com justificativa. |
| 4 | 88454 (CIENTE) | Bela Vista do Piauí · 2025 | 396.000,00 | 396.000,00 | 202543980007 | vazio (TG: —) | municipio+valor | ambigua | 2 planos com mesmo município, valor e ano; este está CIENTE | —/— · — · — | (não processado: ambíguo) | Ofício/indicação do gabinete ou tela do Transferegov mostrando qual plano substituiu o IMPEDIDO; confirmar o plano CIENTE e rejeitar o IMPEDIDO com justificativa. |

### Separação recomendada para a revisão humana (nenhuma decisão aplicada)

| Grupo | Planos | Evidência automática disponível | Sugestão ao revisor |
|---|---|---|---|
| A. Empenho idêntico | 74746 Cabeceiras, 74747 Cajazeiras, 97624 Paes Landim 2026, 97629 Luís Correia 2026 | número do empenho interno = empenho do plano no TG; código + CNPJ + valor iguais na CGU | Revisão rápida; anexar a nota de empenho como evidência |
| B. Consistentes sem empenho | 19 planos (todos os demais prováveis, exceto 68385 e 97622) | município + ano + valor; código + CNPJ + valor iguais na CGU | Conferir a nota de empenho ou o ofício de indicação |
| C. Com inconsistência | 68385 Estado do Piauí (empenho interno NE6332 pertence a Cabeceiras: 2024NE006332); 97622 Miguel Alves 2026 (pago interno 225.031,39; plano 995.000; CGU registra 995.000 recebidos) | parcial | Corrigir o cadastro interno ou justificar antes de confirmar |
| D. Ambíguos | Corrente (79618 IMPEDIDO × 86639 CIENTE); Bela Vista (85047 IMPEDIDO × 88454 CIENTE) | em ambos, um plano está IMPEDIDO e o outro CIENTE | Confirmar o CIENTE e rejeitar o IMPEDIDO, com justificativa |

**Revisão em lote:** a estrutura atual permite revisão item a item (RPC `emendas_revisar_destinacao` com justificativa obrigatória e autor da sessão). Não há tela de lote. A planilha `revisao-lote-destinacoes.csv` traz as 29 linhas com evidências e colunas vazias `decisao_revisor`, `justificativa_revisor` e `evidencia_revisor`, para o gabinete preencher. Aplicar a planilha exigiria uma tela de lote que chame a mesma RPC com a sessão do revisor, uma nova funcionalidade que depende de autorização.

---

## 3. Problemas de identificação

1. **O nome interno não carrega o código oficial.** Os nomes são do tipo "Individual RP6 - TE", e `numero_proposta` e `portaria_convenio` estão vazios nas 27 emendas ligadas. Por isso nenhuma ligação chega a "ligada".
2. **O campo `empenho` é inconsistente** nas 27 emendas ligadas: guarda 4 números corretos, 7 valores em reais ("1000000", "300000"…), 1 empenho de outra emenda (NE6332 no Estado do Piauí) e 15 vazios.
3. **A ligação por valor é frágil:**
   - Cocal 2025 tem valor bruto interno (537.992) e líquido no plano (532.612,08 = 99%);
   - Oeiras 2026 difere R$ 150 (328.500 × 328.350).
   - As duas ficam "não encontradas" embora o plano exista.
4. **Secretarias estaduais** (SEAGRO, SEC. da Mulher, SECULT) não são reconhecidas como "Estado do Piauí", e os planos do Estado de 2025 (86640, 86641) ficam sem emenda interna.
5. **TE sem valor pago interno:**
   - São Julião, Cocal, Parnaíba, Ribeiro Gonçalves e Castelo do Piauí 2026 têm plano CIENTE no Transferegov, mas `valor_pago` vazio no cadastro e ficam fora da sincronização;
   - os de 2027 também ficam fora.
6. **Emendas de outros tipos aparecem como "Não encontrada no Transferegov".** São 145 emendas de Saúde, RP2, RP7, RP8 etc., que nunca terão plano de Transferência Especial. O rótulo sugere um problema que não existe.
7. **Plano 99250** (Parnaíba 2026, 995.000, CIENTE) aparece nos dados abertos da CGU, mas não na lista obtida do Transferegov. Parece substituir o 97628 (IMPEDIDO). Fica pendente verificar o filtro da lista.

### Estrutura atual × identificação oficial

| Dado oficial | Onde está hoje | Situação |
|---|---|---|
| Código oficial da emenda (AAAA + autor + seq.) | `emendas_destinacoes.codigo_emenda` (vem do plano) | por destinação, não pela emenda interna |
| Exercício | `emendas.exercicio` | ok |
| Código do autor | não existe (é o meio do código, 4398) | ausente |
| CNPJ beneficiário | `emendas_destinacoes.cnpj_beneficiario` | ok por destinação |
| Código IBGE | não existe (a CGU publica `Código Município IBGE`) | ausente |
| ID plano de ação | `emendas_destinacoes.id_plano_acao` | ok |
| ID instrumento (convênio etc.) | não existe | ausente |
| Estado da ligação | `estado_ligacao` + `decisao` | ok |
| Evidência da confirmação | `evidencia` (texto livre) | ok, mas não estruturada |

**Cardinalidade observada:**
- um código oficial cobre vários planos (202443980001 tem 11 planos/municípios; 202543980007 tem 10);
- uma emenda interna pode ter mais de um plano (ambíguos, reemissão após impedimento);
- um plano pode ter vários empenhos e OBs.

Logo, o código oficial **não identifica a emenda interna sozinho**: a chave real é código + CNPJ do beneficiário + plano. A tabela `emendas_destinacoes`, com unicidade (emenda, fonte, plano), já preserva essa multiplicidade.

### Proposta de migração (não aplicada — requer aprovação)

Opção recomendada: uma **tabela de identificadores oficiais**, sem alterar `emendas` nem renomear nada.

```sql
-- PROPOSTA — não executar sem aprovação
CREATE TABLE public.emendas_identificadores (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emenda_id     UUID NOT NULL REFERENCES public.emendas(id),
  tipo          TEXT NOT NULL CHECK (tipo IN ('codigo_emenda','codigo_autor','cnpj_beneficiario',
                  'codigo_ibge','id_plano_acao','id_instrumento','numero_empenho')),
  valor         TEXT NOT NULL,
  fonte         TEXT NOT NULL,          -- 'transferegov' | 'cgu_dados_abertos' | 'manual' ...
  estado        TEXT NOT NULL DEFAULT 'sugerido' CHECK (estado IN ('sugerido','confirmado','rejeitado')),
  evidencia     TEXT,
  confirmado_por UUID REFERENCES auth.users(id),
  confirmado_em TIMESTAMPTZ,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (emenda_id, tipo, valor)
);
-- RLS igual às demais: SELECT com emendas_tem_acesso(); escrita só por RPC SECURITY DEFINER com autor = auth.uid().

-- Endurecimentos sugeridos (independentes):
CREATE OR REPLACE FUNCTION public.emendas_revisoes_imutavel() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN RAISE EXCEPTION 'Histórico de revisões é imutável'; END $$;
CREATE TRIGGER emendas_revisoes_sem_alteracao BEFORE UPDATE OR DELETE ON public.emendas_revisoes
  FOR EACH ROW EXECUTE FUNCTION public.emendas_revisoes_imutavel();

CREATE UNIQUE INDEX emendas_sincronizacoes_um_lote_executando
  ON public.emendas_sincronizacoes ((true)) WHERE status = 'executando' AND escopo->>'idPlano' IS NULL;
```

- **Por que uma tabela à parte:** permite N identificadores por emenda (vários planos, empenhos e instrumentos), registra a fonte e quem confirmou, e não toca a tabela legada `emendas`, usada por outras telas.
- **Como alimentar:**
  - os 40 pares código + CNPJ + plano podem ser **sugeridos** a partir do arquivo oficial da CGU `EmendasParlamentares_PlanodeTrabalhoTransferenciasEspeciais.csv` (40/40 conferem com o Transferegov);
  - os empenhos vêm do Transferegov;
  - **tudo entra como "sugerido"** e só passa a "confirmado" por revisão humana.
- **Alternativa B:** colunas novas em `emendas_destinacoes` (`exercicio`, `codigo_autor`, `codigo_ibge`, `numero_empenho`, `id_instrumento`). É mais simples, mas fica restrita a uma destinação por plano.
- Para o índice único parcial do lote: antes de criar, marcar como abandonadas as execuções antigas presas em "executando", se houver (hoje não há nenhuma).

---

## 4. Segurança

| Teste | Papel | Resultado |
|---|---|---|
| SELECT nas 6 tabelas do módulo via PostgREST | anônimo | **401 / 42501** em todas ✔ |
| INSERT em revisões, PATCH em destinações, DELETE em revisões | anônimo | **401 / 42501** ✔ |
| RPCs `emendas_revisar_candidato`, `emendas_revisar_destinacao`, `emendas_tem_acesso` | anônimo | **401 permission denied** ✔ |
| `GET /api/emendas/acompanhamento`, `POST …/sincronizar`, `POST …/revisoes` | sem sessão | **401 "Não autenticado"** ✔ |
| Página `/dashboard/emendas/acompanhamento` | sem sessão | **307 → /** (login) ✔ |
| Cron GET/POST sem header, com Bearer errado e com a service key como Bearer | — | **401** nos 5 casos ✔ |
| Service key no bundle do cliente (`.next/static`, `public`) ou em `NEXT_PUBLIC_*` | — | não encontrada ✔ |
| Autor da revisão | admin (fase anterior) | gravado por `auth.uid()` na RPC; a rota não aceita autor no corpo ✔ |
| Imutabilidade do histórico | anônimo/usuário | sem GRANT de UPDATE/DELETE ✔ · **service_role ainda pode alterar** (sem gatilho) ⚠ |
| Usuário não admin **com** acesso a Emendas | — | **não testado:** existe 1 perfil assim, mas não há credencial |
| Usuário autenticado **sem** acesso | — | **não testado:** existem 2 perfis assim, mas não há credencial |
| Cron em produção | — | **não testado:** a URL de produção não está no ambiente local (`NEXT_PUBLIC_APP_URL` = localhost) |

Pela revisão de código, um usuário sem acesso receberia lista vazia nas tabelas (RLS `emendas_tem_acesso()`), 403 nas RPCs (`42501`) e 403 nas rotas (`ensureEmendasAccess`). Isso precisa ser confirmado com sessões reais.

**Observações menores:**
- a comparação do segredo do cron não é de tempo constante (P3);
- qualquer usuário com acesso a Emendas, não só o admin, pode disparar a sincronização manual. Isso é intencional, mas precisa ser validado pelo gabinete.

---

## 5. Cron

- **Configuração:**
  - não há `vercel.json` nem workflows, então **nenhum cron do projeto está agendado pelo repositório**;
  - a rota existe, aceita GET e POST, exige `CRON_SECRET` (503 se ausente, 401 se errado) e tem `maxDuration = 120`, com orçamento interno de 105 s.
- **Plano Vercel:** pela documentação atual,
  - no Hobby, o cron roda **no máximo 1×/dia** (expressão horária falha no deploy);
  - no Pro, até 1×/minuto;
  - o projeto declara `maxDuration = 900` em duas rotas, aceito apenas no Pro (beta estendido), o que é **indício** de plano Pro. Sem acesso ao painel, não foi confirmado.
- **Para agendar de hora em hora**, após autorização:
  - adicionar `vercel.json` com `{"crons":[{"path":"/api/cron/sync-emendas-acompanhamento","schedule":"0 * * * *"}]}`;
  - garantir `CRON_SECRET` nas variáveis de produção;
  - fazer o deploy.

### Validações (código + evidência no banco)

| Requisito | Situação |
|---|---|
| Autenticação do cron | ✔ testado localmente (401/401/401) |
| Concorrência | ✔ lote simultâneo devolve 409 (verificado na fase anterior); ⚠ a checagem e a inserção não são atômicas (janela de milissegundos) e a trava por fonte/chave (`em_execucao_desde`) evita consulta duplicada |
| Liberação da trava após timeout/falha | ✔ trava por chave expira em 3 min; lote "executando" é ignorado após 10 min; ⚠ o registro morto continua com status "executando" no histórico |
| Prioridade aos nunca sincronizados | ✔ ordenação pela última tentativa do PNCP, com vazio primeiro |
| Prioridade aos desatualizados | ✔ `filtrarPendentes` só mantém planos vencidos; ordem crescente de tentativa |
| Ausência de esquecimento | ✔ plano adiado por tempo não registra tentativa e volta na frente; plano com falha anda para o fim |
| Backoff | ✔ 30 min × 2^(falhas−1), limitado ao TTL |
| Resultados completos preservados | ✔ falha nunca sobrescreve `ultimo_completo` (coberto por teste) |
| Parcial armazenado | ✔ `ultimo_parcial` + falhas |
| Última sincronização bem-sucedida | ✔ `ultimo_completo_em` por fonte/chave; status por execução em `emendas_sincronizacoes` |

### Medição real (25 planos)

| Execução (UTC) | Planos | Duração |
|---|---|---|
| 00:55 | 5 | 45,4 s |
| 01:02 | 6 | 47,8 s |
| 01:03 | 7 | 46,6 s |
| 01:04 | 5 | 43,8 s |
| 01:05 | 2 (23 já em dia) | 25,2 s |

- **Ciclo completo: 25 planos em 5 execuções manuais, cerca de 209 s de execução** (≈ 8,4 s por plano com concorrência 2).
- Atualização forçada de um plano: 12,7–16,2 s.

---

## 6. Capacidade (projeção, não medição)

- **Premissas:**
  - cron horário com orçamento de 105 s, o que dá cerca de 11–12 planos por execução e cerca de 270 por dia;
  - cada plano é reprocessado cerca de 2× ao dia (TTL de 12 h no Transferegov; PNCP e Obrasgov 1× ao dia);
  - cerca de 8 requisições ao Transferegov, 1–3 ao Obrasgov e 4–6 ao PNCP por plano, mais cerca de 6 retentativas do PNCP em média (153 retentativas em 27 consultas).

| Planos | 1º ciclo completo | Demanda diária | Uso da capacidade | Requisições/dia (aprox.) |
|---|---|---|---|---|
| 25 | 3 execuções (≈ 3 h) | ≈ 50 processamentos | ≈ 19% | ≈ 800 |
| 50 | 5 execuções | ≈ 100 | ≈ 37% | ≈ 1.600 |
| 100 | 9 execuções | ≈ 200 | ≈ 74% | ≈ 3.200 |
| 300 | 26 execuções (> 1 dia) | ≈ 600 | **≈ 220%: fila cresce** | ≈ 9.500 (≈ 7/min) |

- Até 100 planos, o desenho atual cabe sem mudanças.
- Para 300 planos, sem aumentar a carga sobre as APIs, as opções são:
  - TTL maior para planos concluídos ou "Legado ADPF 854" (por exemplo, 7 dias);
  - cron separado para o PNCP;
  - aumentar o orçamento até o limite da função (300 s no Pro).
- Manter a concorrência em 2.

---

## 7. Disponibilidade das fontes

| Fonte | Resultado na última consulta dos 25 planos | Observação |
|---|---|---|
| Transferegov (ficha) | 25/25 completas | estável; **não consulta `/relatorio_gestao_especial` (modelo antigo)**: Wall Ferraz 74751 tem relatório "DISPONIBILIZADO" lá e o módulo o trata como ausente |
| Obrasgov | 25/25 completas | estável |
| PNCP (busca por CNPJ) | 11 completas (44%) · 12 parciais (48%) · 2 falhas sem dado (8%) | 14 de 27 consultas com página falha; 153 retentativas; 17 páginas abandonadas; ≈ 118 documentos examinados por consulta; último completo com menos de 1 h de idade no momento da medição |
| CGU dados abertos (arquivo, sem chave) | arquivo de 02/12/2026, 47 MB | 40/40 planos com código + CNPJ + valor iguais aos do Transferegov |

**PNCP — alternativas documentadas:**
- a API de consulta oficial (`/api/consulta/v1/contratos`, por janela de datas e CNPJ do órgão) é paginada e documentada, mas exige janelas de datas, o que multiplica as chamadas por plano;
- o PNCP não oferece exportação em lote por CNPJ;
- recomendação: **manter o comportamento atual** (busca + retentativa limitada + armazenamento parcial) e medir por mais 7 dias de cron antes de qualquer troca.

---

## 8. TCE-PI

- **API pública documentada** (`sistemas.tce.pi.gov.br/api/portaldacidadania`):
  - tem 49 rotas (prefeituras, licitações, despesas, credores, receitas, servidores, documentos);
  - as licitações são agregadas por data (data, link, valor previsto), **sem fonte de recurso e sem obras ou contratos**;
  - não serve para provar o vínculo com a emenda.
- **Mural de Obras** (`sistemas.tce.pi.gov.br/obrasweb/mural/index.xhtml`):
  - é público, com 11.294 obras;
  - tem filtros por esfera, município, órgão, exercício, situação, tipo, objeto e executante, e um link de exportação;
  - **não tem filtro de fonte de recurso**;
  - a automação não conseguiu aplicar o filtro de município (componente PrimeFaces) e parei, conforme o combinado;
  - a busca por executante "JK EMPREENDIMENTOS" retornou 0 obras.
- **Murais de Licitações e Contratos** (verificados na fase anterior):
  - mostram "Fonte recurso emenda";
  - em Piracuruca aparecem a Concorrência 001/2025 com fonte "emenda parlamentar" e o Contrato 051/2025 com a JK Empreendimentos.
- **Sistemas restritos** (Obras Web, Contratos Web, Licitações Web, Sagres) exigem login de jurisdicionado. O caminho formal é o **Portal do Conveniado** (convênio de acesso a relatórios internos, contato `conveniados@tcepi.tc.br`) ou um pedido via ouvidoria/LAI.
- **Comunicação obrigatória:** a LC 210/2024, art. 8º, parágrafo único, obriga o ente a comunicar ao TCE, em 30 dias, o valor recebido, o plano de trabalho e o cronograma. Vale pedir ao TCE-PI essa comunicação por emenda.

### Caso de validação — Piracuruca (plano 74754, emenda 202443980001, R$ 1.000.000)

| Fonte | O que mostra |
|---|---|
| Transferegov | pago integralmente (OB de 13/12/2024); plano "Concluído (Legado ADPF 854/NT-TCU)"; **relatório final de 30/06/2026 com execução zero e R$ 1.000.000 pendentes** |
| CGU | R$ 1.000.000 recebidos pelo CNPJ 06553887000121 em 12/2024, com o código 202443980001 |
| TCE-PI (murais) | Concorrência 001/2025 com fonte "emenda parlamentar"; Contrato 051/2025 (JK Empreendimentos) |
| PNCP | 6 candidatos médios e 2 fracos; nenhum forte |

**Fonte genérica × prova específica:** "fonte = emenda parlamentar" no TCE indica apenas que alguma emenda financia a licitação. O município pode ter várias, federais ou estaduais. Para provar que o contrato usa **esta** emenda é preciso:
1. objeto compatível com a meta do plano de trabalho (2ª etapa de quadra poliesportiva);
2. pagamentos feitos a partir da conta específica da transferência especial (LC 210/2024, art. 8º);
3. relatório de gestão ou documento do município que cite o contrato;
4. valor do contrato compatível com o saldo.

Hoje os dados se contradizem: o relatório final diz execução zero e o TCE mostra licitação e contrato. **É caso para checagem documental com a prefeitura, não para confirmação automática.**

**Registro manual de referências do TCE:**
- os campos atuais permitem anotar referências do TCE como texto (`evidencia` nas revisões e destinações);
- não há, porém, como criar um vínculo de obra sem candidato, porque a RPC só confirma candidatos;
- proposta, a autorizar: RPC "vínculo manual" com fonte `tce_pi`, número do contrato/licitação, URL e evidência obrigatória.

---

## 9. Portal da Transparência (CGU)

- **API REST** (`api.portaldatransparencia.gov.br`, OpenAPI 3 em `/v3/api-docs`):
  - autenticação por header `chave-api-dados`, com cadastro de e-mail via gov.br;
  - **não há chave no ambiente**, por isso nenhuma chamada foi feita.
  - Os limites de requisição não constam na especificação; estão nos termos de uso do portal e precisam ser confirmados ao obter a chave.

| Endpoint | Uso para o módulo |
|---|---|
| `/api-de-dados/emendas?codigoEmenda=&ano=&nomeAutor=` | código oficial, autor, localidade e valores empenhado/liquidado/pago |
| `/api-de-dados/emendas/documentos/{codigo}` | documentos (empenho, liquidação, pagamento) da emenda |
| `/api-de-dados/despesas/documentos-relacionados` | ligação empenho → liquidação → pagamento |
| `/api-de-dados/despesas/documentos-por-favorecido?codigoPessoa=&fase=&ano=` | pagamentos ao CNPJ do município |
| `/api-de-dados/despesas/favorecidos-finais-por-documento` | favorecido final de um documento |
| `/api-de-dados/convenios…` | instrumentos (para emendas que não são TE) |

- **Alternativa sem chave (recomendada para começar):** arquivo oficial `EmendasParlamentares.zip`, atualizado diariamente e já usado pelo script `scripts/sync-emendas-comparativo-pi.mjs`. Ele traz:
  - `EmendasParlamentares.csv`: código, autor, IBGE, função, valores;
  - `…_PlanodeTrabalhoTransferenciasEspeciais.csv`: código + CNPJ + **plano de ação** + situação + objeto + valor;
  - `…_PorFavorecido.csv`: valor recebido por CNPJ e mês.
- **Identificadores em comum com o Transferegov** (verificados):
  - código da emenda (12 dígitos);
  - CNPJ do beneficiário;
  - id do plano de ação, embutido em `09032024-074744/2024`;
  - número do empenho, no formato AAAANE######.
- **Divergência encontrada:** em Miguel Alves 2026, a CGU registra R$ 995.000 recebidos, enquanto o Transferegov soma R$ 225.031,39 em documentos hábeis com OB. Precisa ser verificada antes de qualquer integração.

---

## 10. Pendências jurídicas (regras de prazo e alerta)

| Regra no código | Tipo de prazo | Fonte oficial | Avaliação |
|---|---|---|---|
| `prazo-declarado`: fim do plano de trabalho | **prazo declarado** pelo ente | dado do plano de trabalho | ✔ correto como "declarado"; a severidade "crítico" com execução zero é heurística interna |
| `teto-referencia`: 36 meses a partir do início do plano de trabalho | **prazo legal de execução** | IN TCU 93/2024, art. 4º: **36/48/60 meses conforme o valor (até 2,5 mi / até 5 mi / acima), contados de 1º de janeiro do ano seguinte ao recebimento**; prorrogável (art. 5º) | ❌ **diverge**: base e faixas erradas. Picos 97625 (R$ 3,33 mi): legal 31/12/2030 × código 22/06/2029. Recebimentos de 2024: legal 31/12/2027 × código 03/07 ou 13/12/2027 |
| `sem-relatorio`: 180 dias após a 1ª OB | **relatório de gestão** | IN TCU 93/2024, art. 3º §1º; Portaria Conjunta MF/MGI 15/2025, art. 23; Portaria MGI 7.562/2026, art. 3º: **até 30/06 do ano seguinte ao recebimento, atualizado a cada 30/06** | ⚠ heurística sem base normativa; não consulta o endpoint antigo de relatórios |
| `DIAS_RELATORIO_DEFASADO` = 90 | atualização do relatório | a norma exige atualização anual | ⚠ heurística |
| (não implementado) | **relatório final / prestação de contas** | Portaria MGI 7.562/2026, art. 3º §1º: **60 dias após a conclusão ou o fim do prazo do plano de trabalho**, o que vier primeiro; análise em 180 dias (art. 6º) | pendente; aplicação a prazos vencidos antes de 14/09/2026 (vigência) exige parecer |
| (não implementado) | **regularização** | Portaria MGI 7.562/2026: 30 dias para sanear (art. 7º §2º) e 30 dias para devolver após rejeição (art. 8º §3º) | depende de notificação do órgão setorial, que não está na API; **não calcular** |
| situação `CONCLUIDO_NT_TCU` | regime | programa "Legado ADPF 854 STF / NT-TCU" (dados CGU) | precisa de parecer sobre quais prazos se aplicam aos planos legados |
| `sem-execucao-informada`, `concluido-sem-execucao`, `pago-parcial`, `sem-ob`, `metas-excedem-plano` | consistência de dados | não dependem de norma | ✔ redação já diz que ausência de informação não prova descumprimento |

Nenhuma regra foi alterada. As correções do teto e do relatório anual estão em P1, aguardando autorização e validação jurídica.

---

## 11. Riscos

1. **Confirmação errada por valor coincidente:** casos de mesmo município, valor e ano já ocorreram (ambíguos). Mitigado pela revisão humana obrigatória.
2. **Alerta jurídico incorreto:** o teto de 36 meses contado do início pode antecipar alertas de "prazo vencido" em até 6 meses (ou 18 meses no caso de Picos).
3. **Ausência falsa de relatório:** o endpoint antigo não é consultado.
4. **Cadastro interno inconsistente:** campo `empenho`, valor bruto × líquido, secretarias estaduais e valor pago vazio em TE de 2026.
5. **Cron não agendado:** os dados envelhecem até que alguém clique em "Atualizar".
6. **PNCP instável:** mais da metade das consultas é parcial.
7. **Permissões de não admin não exercitadas** com sessões reais.

---

## 12. Recomendações priorizadas

| Prioridade | Item | Depende de |
|---|---|---|
| **P0** | Agendar o cron horário (vercel.json + `CRON_SECRET` em produção), depois de confirmar o plano Pro | autorização de produção |
| **P0** | Testar com sessões reais: não admin com Emendas e autenticado sem acesso (UI, tabelas, RPC, rotas) | autorização (credenciais ou link de acesso) |
| **P1** | Corrigir o teto legal para a IN TCU 93/2024 (faixas por valor, base em 1º/01 do ano seguinte ao recebimento, menção à prorrogação) | validação jurídica |
| **P1** | Alerta de relatório anual por 30/06 e consulta também a `/relatorio_gestao_especial` | autorização (mesma API já usada) |
| **P1** | Revisão humana das 29 destinações usando a planilha (grupos A → B → C → D) | gabinete |
| **P1** | Tabela de identificadores oficiais (proposta da seção 3), alimentada como "sugerido" pela CGU e pelo Transferegov | aprovação da migração |
| **P2** | Rótulo "Fora do escopo (não é Transferência Especial)" para as 145 emendas de outros tipos | — |
| **P2** | Gatilho de imutabilidade em `emendas_revisoes` e índice único do lote executando | aprovação da migração |
| **P2** | Vínculo manual com fonte TCE-PI (número, URL, evidência obrigatória) | autorização |
| **P2** | Investigar a divergência CGU × Transferegov em Miguel Alves 2026 e o plano 99250 fora da lista | — |
| **P2** | Pedido formal ao TCE-PI: Portal do Conveniado ou exportação dos murais com fonte de recurso | gabinete |
| **P3** | Comparação de tempo constante no segredo do cron; marcar execuções abandonadas; reconhecer secretarias estaduais como "Estado do Piauí"; tolerância a valor bruto/líquido (99%) apenas como "provável" | — |

---

## 13. Arquivos

| Arquivo | Situação |
|---|---|
| `docs/homologacao-emendas/relatorio-homologacao-2026-12-06.md` | novo (este relatório) |
| `docs/homologacao-emendas/revisao-lote-destinacoes.csv` | novo (29 linhas, separador `;`, UTF-8 com BOM) |
| Código, SQL, permissões, configuração Vercel | **sem alteração** (HEAD `18fa337`) |
| `cockpit-x-background.svg` | continua não rastreado, fora de qualquer commit |

Os scripts de medição foram executados fora do repositório (`/tmp`) e só leram dados.

---

## 14. Testes executados

- `npm test`: 34/34 ✔ · `npm run typecheck`: sem erros ✔.
- Segurança: 21 requisições negativas (anônimo e sem sessão), todas negadas como esperado. Também consultei, como anônimo, as tabelas legadas `emendas`, `profiles` e `profile_permissions`: devolveram lista vazia, sem vazamento.
- Auditoria de dados:
  - 29 destinações × 27 emendas × 40 planos × 25 fichas × 174 candidatos × 9 execuções de sincronização;
  - cruzamento com o arquivo oficial da CGU (40/40);
  - cruzamento dos prazos com a IN TCU 93/2024 usando `montarFicha` sobre dados reais.
- Fontes externas consultadas com poucas chamadas:
  - OpenAPI do Transferegov e da CGU;
  - API documentada do TCE-PI;
  - endpoint antigo de relatórios (5 planos);
  - Mural de Obras (navegação manual limitada).

---

## 15. Parecer de homologação

**Homologado com ressalvas, para uso assistido. Não está apto a uso regular autônomo.**

- **Pode ser usado já:**
  - consulta da situação financeira e do plano de trabalho no Transferegov (fonte estável e completa);
  - lista de candidatos como **pistas**;
  - revisão humana com histórico auditável.
  - A segurança contra acesso anônimo e sem sessão está comprovada.
- **Antes do uso regular pelo gabinete:**
  - P0 — agendar o cron e testar os papéis não admin com sessões reais;
  - P1 — corrigir o teto legal e o alerta de relatório anual;
  - P1 — concluir a revisão humana das 29 destinações.
- **Até lá:**
  - os alertas de prazo devem ser lidos como "prazo declarado" e "referência a conferir", nunca como descumprimento;
  - nenhuma obra deve ser comunicada como identificada (hoje há zero vínculos confirmados).
