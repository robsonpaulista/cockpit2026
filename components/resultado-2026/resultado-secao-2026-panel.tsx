"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  ChevronRight,
  Download,
  FileText,
  MapPin,
  Plus,
  User,
  Vote,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { FotoCandidato } from "@/components/candidatos/foto-candidato";
import {
  fetchJadyelFederal2022VotosPorMunicipioPI,
  obterVotos2022JadyelMunicipio,
} from "@/lib/jadyel-federal-2022-pi-votos";
import {
  TseBarraRotulo,
  TseBarraValor,
  TseBusca,
  TseCarregando,
  TseCarregarMais,
  TseDado,
  TseDados,
  TseErro,
  TseFilterBar,
  TseMenu,
  TseMenuItem,
  TsePage,
  TsePill,
  TsePillSelect,
  TsePillValor,
  TseRank,
  TseSegmentado,
  TseSelectGrande,
  TseTabs,
  TseVazio,
  tseBotaoCinzaClass,
  tseBotaoIconeClass,
  tseCardClass,
  tseControleClass,
  tseLinkAcaoClass,
  tseTabela,
} from "@/components/tse/tse-ui";
import {
  detalharSecoes2026,
  filtrarSecoes2026,
  formatarPct2026,
  formatarSecao2026,
  formatarVotos2026,
  formatarZona2026,
  rankingCandidatos2026,
  resumirLocais2026,
  resumirMunicipios2026,
  resumoGeral2026,
  secoesDoCandidato2026,
  secoesParaCsv2026,
  vencedoresPorMunicipio2026,
  type LocalResumo2026,
  type MunicipioResumo2026,
  type ResultadoSecao2026Payload,
  type SecaoDetalhe2026,
} from "@/lib/resultado-secao-2026";
import { fetchResultadoSecao2026 } from "@/lib/services/resultado-secao-2026";
import { ComparativoBase2026 } from "./comparativo-base-2026";
import { ComparativoLocais2026 } from "./comparativo-locais-2026";
import { ComparativoSecoes2026 } from "./comparativo-secoes-2026";
import {
  MapaVotosMunicipios2026,
  type MapaVotosMunicipios2026Handle,
} from "./mapa-votos-municipios-2026";
import "@/app/resultado-resumo-exec.css";
import { ResumoEstadual2026 } from "./resumo-estadual-2026";
import { Territorio2026 } from "./territorio-2026";
import {
  CandidatosTodosTabela,
  MunicipiosTodosTabela,
  type LinhaCandidatoTodos2026,
  type LinhaMunicipioTodos2026,
} from "./todos-candidatos-2026";
import type { ModoPdfResultado } from "./resultado-pdf-2026";
import {
  CANDIDATO_CORES,
  abreviarCargo,
  baixarCsv,
  corCandidato,
  nomeProprio,
  normalizarTexto as normalizar,
} from "./tse-ui";

type Visao =
  | "resumo"
  | "municipios"
  | "locais"
  | "secoes"
  | "comparativo"
  | "comparativo-secao"
  | "territorio"
  | "comparativo-base";
type Ordem = "votos" | "alfabetica" | "variacao";
type ModoMunicipios = "tabela" | "mapa" | "ambos";

type VariacaoMunicipio2026 = {
  votos2022: number;
  delta: number;
  pct: number | null;
  rotulo: "crescimento" | "queda" | "estavel" | "sem-base";
};

function variacaoMunicipio2026(votos2026: number, votos2022: number): VariacaoMunicipio2026 {
  const delta = votos2026 - votos2022;
  if (votos2022 <= 0) {
    return {
      votos2022,
      delta,
      pct: null,
      rotulo: votos2026 > 0 ? "crescimento" : "sem-base",
    };
  }
  const pct = (delta / votos2022) * 100;
  return {
    votos2022,
    delta,
    pct,
    rotulo: delta > 0 ? "crescimento" : delta < 0 ? "queda" : "estavel",
  };
}

function ehCandidatoJadyelFederal(
  c: Pick<ResultadoSecao2026Payload["candidatos"][number], "nome" | "cargo"> | null | undefined,
): boolean {
  if (!c) return false;
  return /federal/i.test(c.cargo) && /jadyel/i.test(c.nome);
}

const PAGE_SIZE = 30;

const MODOS_MUNICIPIOS: { id: ModoMunicipios; label: string }[] = [
  { id: "tabela", label: "Tabela" },
  { id: "mapa", label: "Mapa" },
  { id: "ambos", label: "Mapa + tabela" },
];

/** Valor da opção "Todos os candidatos" no seletor (só na aba Municípios). */
const TODOS = "todos";

/** Referência padrão dos comparativos (Deputado Federal); os demais marcados são parceiros de dobradinha. */
function indiceGeral(candidatos: ResultadoSecao2026Payload["candidatos"]): number {
  const i = candidatos.findIndex((c) => c.comparativo && /federal/i.test(c.cargo));
  return i >= 0 ? i : 0;
}

const ehDobradinha = (candidatos: ResultadoSecao2026Payload["candidatos"], i: number): boolean =>
  i !== indiceGeral(candidatos) && Boolean(candidatos[i]?.comparativo);

/** Os gráficos dos comparativos têm uma cor por candidato. */
const MAX_COMPARADOS = CANDIDATO_CORES.length;

const VISOES: { id: Visao; label: string }[] = [
  { id: "resumo", label: "Resumo estadual" },
  { id: "municipios", label: "Municípios" },
  { id: "locais", label: "Locais de votação" },
  { id: "secoes", label: "Seções" },
  { id: "comparativo", label: "Comparativo por local" },
  { id: "comparativo-secao", label: "Comparativo por seção" },
  { id: "territorio", label: "Território" },
  { id: "comparativo-base", label: "Comparativo de base" },
];

const BANNER_GUIA: Partial<Record<Visao, { titulo: string; descricao: string }>> = {
  municipios: {
    titulo: "Resultado por municípios",
    descricao:
      "Desempenho do candidato por município, com comparação em relação à eleição anterior.",
  },
  locais: {
    titulo: "Resultado por locais de votação",
    descricao: "Desempenho do candidato por local de votação no território selecionado.",
  },
  secoes: {
    titulo: "Resultado por seções",
    descricao: "Detalhamento dos votos do candidato por seção eleitoral.",
  },
  comparativo: {
    titulo: "Comparativo por local",
    descricao: "Compare candidatos lado a lado nos locais de votação.",
  },
  "comparativo-secao": {
    titulo: "Comparativo por seção",
    descricao: "Compare candidatos seção a seção no território selecionado.",
  },
  territorio: {
    titulo: "Território",
    descricao: "Exploração territorial dos resultados eleitorais no Piauí.",
  },
  "comparativo-base": {
    titulo: "Comparativo de base",
    descricao: "Comparativo de bases eleitorais entre candidatos e cargos.",
  },
};

const chaveSecao = (s: { m: string; z: number; s: number }): string => `${s.m}-${s.z}-${s.s}`;

const ehComparativo = (v: Visao): boolean =>
  v === "comparativo" || v === "comparativo-secao";

export function ResultadoSecao2026Panel() {
  const [payload, setPayload] = useState<ResultadoSecao2026Payload | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [municipio, setMunicipio] = useState<string | null>(null);
  const [zona, setZona] = useState<number | null>(null);
  const [visao, setVisao] = useState<Visao>("resumo");
  const [modoMunicipios, setModoMunicipios] = useState<ModoMunicipios>("tabela");
  const [ordem, setOrdem] = useState<Ordem>("votos");
  const [busca, setBusca] = useState<string>("");
  const [limite, setLimite] = useState<number>(PAGE_SIZE);
  const [localSel, setLocalSel] = useState<number | null>(null);
  const [candidatoIdx, setCandidatoIdx] = useState<number>(0);
  const [todos, setTodos] = useState<boolean>(false);
  /** Candidatos dos comparativos; o primeiro é a referência (base das diferenças por seção). */
  const [comparados, setComparados] = useState<number[]>([]);
  const [cargoParceiro, setCargoParceiro] = useState<string>("");
  const [cargoTerritorio, setCargoTerritorio] = useState<string>("");
  const [gerandoPdf, setGerandoPdf] = useState<ModoPdfResultado | null>(null);
  const mapaMunicipiosRef = useRef<MapaVotosMunicipios2026Handle>(null);
  /** Seções marcadas na aba Seções (`chaveSecao`); valem para qualquer candidato. */
  const [marcadas, setMarcadas] = useState<Set<string>>(() => new Set());
  const [somenteMarcadasSel, setSomenteMarcadas] = useState<boolean>(false);
  const [votos2022PorMunicipio, setVotos2022PorMunicipio] = useState<Map<string, number> | null>(
    null,
  );

  useEffect(() => {
    let ativo = true;
    fetchResultadoSecao2026()
      .then((data) => {
        if (!ativo) return;
        setPayload(data);
        const geral = indiceGeral(data.candidatos);
        setCandidatoIdx(geral);
        const primeiroParceiro = data.candidatos.findIndex((_, i) => ehDobradinha(data.candidatos, i));
        setComparados(primeiroParceiro >= 0 ? [geral, primeiroParceiro] : [geral]);
        setCargoParceiro(data.candidatos[primeiroParceiro]?.cargo ?? data.candidatos[geral]?.cargo ?? "");
      })
      .catch((e: unknown) => {
        if (ativo)
          setError(
            e instanceof Error ? e.message : "Erro ao carregar resultado",
          );
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    void fetchJadyelFederal2022VotosPorMunicipioPI().then((res) => {
      if (!ativo || !res) return;
      setVotos2022PorMunicipio(res.mapaNormalizado);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const municipiosOrdenados = useMemo(
    () =>
      [...(payload?.municipios ?? [])].sort((a, b) =>
        a.nome.localeCompare(b.nome, "pt-BR"),
      ),
    [payload],
  );

  const zonasMunicipio = useMemo(() => {
    if (!payload || !municipio) return [];
    return [
      ...new Set(
        payload.secoes.filter((s) => s.m === municipio).map((s) => s.z),
      ),
    ].sort((a, b) => a - b);
  }, [payload, municipio]);

  const secoesEscopoMulti = useMemo(
    () =>
      payload ? filtrarSecoes2026(payload.secoes, { municipio, zona }) : [],
    [payload, municipio, zona],
  );

  const secoesEscopo = useMemo(
    () => secoesDoCandidato2026(secoesEscopoMulti, candidatoIdx),
    [secoesEscopoMulti, candidatoIdx],
  );

  const geral = useMemo(
    () => (payload ? resumoGeral2026(payload, secoesEscopo) : null),
    [payload, secoesEscopo],
  );

  const municipiosResumo = useMemo(
    () => (payload ? resumirMunicipios2026(payload, secoesEscopo) : []),
    [payload, secoesEscopo],
  );

  const rankMunicipio = useMemo(() => {
    const ordenados = [...municipiosResumo].sort((a, b) => b.votos - a.votos);
    return new Map(ordenados.map((m, i) => [m.codigo, i + 1]));
  }, [municipiosResumo]);

  const maxVotosMunicipio = useMemo(
    () => municipiosResumo.reduce((m, x) => Math.max(m, x.votos), 0),
    [municipiosResumo],
  );

  const locaisResumo = useMemo(
    () => (payload ? resumirLocais2026(payload, secoesEscopo) : []),
    [payload, secoesEscopo],
  );

  const somenteMarcadas = somenteMarcadasSel && marcadas.size > 0;

  const secoesMarcadas = useMemo(
    () => secoesEscopo.filter((s) => marcadas.has(chaveSecao(s))),
    [secoesEscopo, marcadas],
  );

  const secoesDetalhe = useMemo(() => {
    if (!payload) return [];
    const base = somenteMarcadas
      ? secoesMarcadas
      : localSel != null
        ? secoesEscopo.filter((s) => s.l === localSel)
        : secoesEscopo;
    return detalharSecoes2026(payload, base);
  }, [payload, secoesEscopo, localSel, somenteMarcadas, secoesMarcadas]);

  const termo = normalizar(busca.trim());

  const comparaCom2022 = ehCandidatoJadyelFederal(payload?.candidatos[candidatoIdx]);

  useEffect(() => {
    if (!comparaCom2022 && ordem === "variacao") setOrdem("votos");
  }, [comparaCom2022, ordem]);

  const variacaoPorMunicipio = useMemo(() => {
    if (!comparaCom2022 || !votos2022PorMunicipio) return null;
    const mapa = new Map<string, VariacaoMunicipio2026>();
    for (const m of municipiosResumo) {
      const v2022 = obterVotos2022JadyelMunicipio(votos2022PorMunicipio, m.nome);
      mapa.set(m.codigo, variacaoMunicipio2026(m.votos, v2022));
    }
    return mapa;
  }, [comparaCom2022, votos2022PorMunicipio, municipiosResumo]);

  const municipiosVisiveis = useMemo(() => {
    const lista = termo
      ? municipiosResumo.filter((m) => normalizar(m.nome).includes(termo))
      : municipiosResumo;
    return [...lista].sort((a, b) => {
      if (ordem === "alfabetica") return a.nome.localeCompare(b.nome, "pt-BR");
      if (ordem === "variacao" && variacaoPorMunicipio) {
        const da = variacaoPorMunicipio.get(a.codigo)?.delta ?? Number.NEGATIVE_INFINITY;
        const db = variacaoPorMunicipio.get(b.codigo)?.delta ?? Number.NEGATIVE_INFINITY;
        return db - da || b.votos - a.votos || a.nome.localeCompare(b.nome, "pt-BR");
      }
      return b.votos - a.votos || a.nome.localeCompare(b.nome, "pt-BR");
    });
  }, [municipiosResumo, termo, ordem, variacaoPorMunicipio]);

  const locaisVisiveis = useMemo(() => {
    const lista = termo
      ? locaisResumo.filter((l) =>
          normalizar(
            `${l.local?.nome ?? ""} ${l.local?.bairro ?? ""} ${l.local?.endereco ?? ""} ${l.municipioNome}`,
          ).includes(termo),
        )
      : locaisResumo;
    const nome = (l: LocalResumo2026) => l.local?.nome ?? "";
    return [...lista].sort((a, b) =>
      ordem === "votos"
        ? b.votos - a.votos || nome(a).localeCompare(nome(b), "pt-BR")
        : nome(a).localeCompare(nome(b), "pt-BR"),
    );
  }, [locaisResumo, termo, ordem]);

  const secoesVisiveis = useMemo(() => {
    const lista = termo
      ? secoesDetalhe.filter((s) =>
          normalizar(
            `${formatarSecao2026(s.s)} ${s.local?.nome ?? ""} ${s.local?.bairro ?? ""} ${s.municipioNome}`,
          ).includes(termo),
        )
      : secoesDetalhe;
    return [...lista].sort((a, b) =>
      ordem === "votos"
        ? b.v - a.v || a.z - b.z || a.s - b.s
        : a.municipioNome.localeCompare(b.municipioNome, "pt-BR") ||
          a.z - b.z ||
          a.s - b.s,
    );
  }, [secoesDetalhe, termo, ordem]);

  const todosAtivo = todos && visao === "municipios";
  const cargoAtual = payload?.candidatos[candidatoIdx]?.cargo ?? "";

  const candidatosTodos = useMemo<LinhaCandidatoTodos2026[]>(() => {
    if (!payload || !todosAtivo || !municipio) return [];
    const lista = rankingCandidatos2026(payload, secoesEscopoMulti, cargoAtual).map((r, i) => ({
      ...r,
      posicao: i + 1,
    }));
    const filtrada = termo
      ? lista.filter((r) => {
          const c = payload.candidatos[r.idx];
          return normalizar(`${c?.nome ?? ""} ${c?.partido ?? ""} ${c?.numero ?? ""}`).includes(termo);
        })
      : lista;
    const nome = (r: LinhaCandidatoTodos2026) => payload.candidatos[r.idx]?.nome ?? "";
    return ordem === "votos"
      ? filtrada
      : [...filtrada].sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR"));
  }, [payload, todosAtivo, municipio, secoesEscopoMulti, cargoAtual, termo, ordem]);

  const municipiosTodos = useMemo<LinhaMunicipioTodos2026[]>(() => {
    if (!payload || !todosAtivo || municipio) return [];
    const lista = vencedoresPorMunicipio2026(payload, cargoAtual, 1)
      .sort((a, b) => b.totalCargo - a.totalCargo || a.nome.localeCompare(b.nome, "pt-BR"))
      .map((v, i) => ({
        codigo: v.codigo,
        nome: v.nome,
        posicao: i + 1,
        totalCargo: v.totalCargo,
        lider: v.ranking[0] ?? null,
      }));
    const filtrada = termo ? lista.filter((m) => normalizar(m.nome).includes(termo)) : lista;
    return ordem === "votos"
      ? filtrada
      : [...filtrada].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [payload, todosAtivo, municipio, cargoAtual, termo, ordem]);

  const maxVotosSecao = useMemo(
    () => secoesVisiveis.reduce((m, s) => Math.max(m, s.v), 0),
    [secoesVisiveis],
  );
  const votosSecoesVisiveis = useMemo(
    () => secoesVisiveis.reduce((soma, s) => soma + s.v, 0),
    [secoesVisiveis],
  );
  const votosMarcadas = secoesMarcadas.reduce((soma, s) => soma + s.v, 0);
  const qtdVisiveisMarcadas = secoesVisiveis.filter((s) => marcadas.has(chaveSecao(s))).length;

  const alternarMarcada = (chave: string) =>
    setMarcadas((prev) => {
      const next = new Set(prev);
      if (next.has(chave)) next.delete(chave);
      else next.add(chave);
      return next;
    });

  const alternarTodasVisiveis = () =>
    setMarcadas((prev) => {
      const next = new Set(prev);
      const todas = secoesVisiveis.every((s) => next.has(chaveSecao(s)));
      for (const s of secoesVisiveis) {
        if (todas) next.delete(chaveSecao(s));
        else next.add(chaveSecao(s));
      }
      return next;
    });

  const limparMarcadas = () => {
    setMarcadas(new Set());
    setSomenteMarcadas(false);
  };

  const totalVisao = todosAtivo
    ? municipio
      ? candidatosTodos.length
      : municipiosTodos.length
    : visao === "municipios"
      ? municipiosVisiveis.length
      : visao === "locais"
        ? locaisVisiveis.length
        : secoesVisiveis.length;

  const nomeMunicipioSel = municipio
    ? (payload?.municipios.find((m) => m.codigo === municipio)?.nome ?? null)
    : null;
  const localSelInfo =
    localSel != null
      ? (payload?.locais.find((l) => l.id === localSel) ?? null)
      : null;

  const trocarMunicipio = (codigo: string | null) => {
    setMunicipio(codigo);
    setZona(null);
    setLocalSel(null);
    setLimite(PAGE_SIZE);
    if (codigo && visao === "municipios" && !todos) setVisao("locais");
  };

  const trocarVisao = (v: Visao) => {
    setVisao(v);
    setLimite(PAGE_SIZE);
    if (v !== "secoes") setLocalSel(null);
  };

  const trocarCandidato = (i: number) => {
    setCandidatoIdx(i);
    setLimite(PAGE_SIZE);
  };

  const escolherCandidato = (valor: string) => {
    setLimite(PAGE_SIZE);
    if (valor === TODOS) {
      setTodos(true);
      return;
    }
    setTodos(false);
    setCandidatoIdx(Number(valor));
  };

  const abrirCandidatoDoMunicipio = (i: number) => {
    setTodos(false);
    setCandidatoIdx(i);
    setLocalSel(null);
    setBusca("");
    setLimite(PAGE_SIZE);
    setVisao("locais");
  };

  const adicionarComparado = (i: number) => {
    setComparados((prev) =>
      prev.includes(i) || prev.length >= MAX_COMPARADOS ? prev : [...prev, i],
    );
  };

  const removerComparado = (i: number) => {
    setComparados((prev) => prev.filter((p) => p !== i));
  };

  const abrirSecoesDoLocal = (l: LocalResumo2026) => {
    setLocalSel(l.localId);
    setVisao("secoes");
    setLimite(PAGE_SIZE);
    setBusca("");
  };

  const exportar = () => {
    if (!payload) return;
    const escopo = nomeMunicipioSel
      ? normalizar(nomeMunicipioSel).replace(/\s+/g, "-")
      : "piaui";
    const id = payload.candidatos[candidatoIdx]?.id ?? "candidato";
    baixarCsv(
      `${id}-2026-secoes-${escopo}.csv`,
      secoesParaCsv2026(secoesVisiveis),
    );
  };

  if (loading) {
    return (
      <TsePage>
        <TseCarregando texto="Carregando resultado por seção…" />
      </TsePage>
    );
  }

  if (error || !payload || !geral || !payload.candidatos[candidatoIdx]) {
    return (
      <TsePage>
        <TseErro>{error ?? "Sem dados de resultado por seção."}</TseErro>
      </TsePage>
    );
  }

  const { meta } = payload;
  const candidato = payload.candidatos[candidatoIdx];
  const emComparativo = ehComparativo(visao);
  const cargos = [...new Set(payload.candidatos.map((c) => c.cargo))];
  const candidatosDe = (cargo: string) =>
    payload.candidatos
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => c.cargo === cargo)
      .sort((a, b) => a.c.nome.localeCompare(b.c.nome, "pt-BR"));
  const primeiroDoCargo = (cargo: string) => payload.candidatos.findIndex((c) => c.cargo === cargo);
  const candidatosDoCargo = candidatosDe(candidato.cargo);
  const trocarCargo = (cargo: string) => {
    if (cargo === candidato.cargo) return;
    const i = primeiroDoCargo(cargo);
    if (i >= 0) trocarCandidato(i);
  };
  const cargoComparado = cargoParceiro || payload.candidatos[comparados[0]]?.cargo || cargos[0] || "";
  const comparadosDisponiveis = candidatosDe(cargoComparado).filter(({ i }) => !comparados.includes(i));
  const sugestoesDobradinha = payload.candidatos
    .map((c, i) => ({ c, i }))
    .filter(({ c, i }) => c.comparativo && !comparados.includes(i));
  const podeAdicionar = comparados.length < MAX_COMPARADOS;
  const emTerritorio = visao === "territorio";
  const emBase = visao === "comparativo-base";
  const emCargoEstadual = emTerritorio || emBase;
  const cargoTerritorioAtivo = cargoTerritorio || cargos[0] || "";
  const abrirMunicipioDoTerritorio = (codigo: string, idx: number) => {
    setMunicipio(codigo);
    setZona(null);
    setLocalSel(null);
    setCandidatoIdx(idx);
    setBusca("");
    setLimite(PAGE_SIZE);
    setVisao("locais");
  };
  const pctSecoesComVoto = geral.secoes
    ? (geral.secoesComVoto / geral.secoes) * 100
    : 0;
  const pctDoCandidato = candidato.totalVotos
    ? (geral.votos / candidato.totalVotos) * 100
    : 0;
  const escopoLabel = nomeMunicipioSel
    ? `${nomeProprio(nomeMunicipioSel)}${zona != null ? ` · Zona ${formatarZona2026(zona)}` : ""}`
    : "Piauí";

  const indicesDoCargo = candidatosDoCargo.map(({ i }) => i);
  const votosDoCargo = todosAtivo
    ? secoesEscopoMulti.reduce(
        (soma, s) => soma + indicesDoCargo.reduce((parcial, i) => parcial + (s.v[i] ?? 0), 0),
        0,
      )
    : 0;

  const linhasPdf = (modoPdf: ModoPdfResultado) => (modoPdf === "completo" ? Infinity : limite);

  const exportarPdf = async (modoPdf: ModoPdfResultado) => {
    setGerandoPdf(modoPdf);
    try {
      const { exportarResultadoPdf2026 } = await import("./resultado-pdf-2026");
      const base = {
        meta,
        candidato,
        geral,
        escopoLabel,
        legendaVotos: nomeMunicipioSel
          ? `· ${formatarPct2026(pctDoCandidato)} do total do candidato`
          : "no estado",
        ordemLabel:
          ordem === "votos"
            ? "mais votados"
            : ordem === "variacao"
              ? "maior variação vs 2022"
              : "ordem alfabética",
        busca: busca.trim(),
        modo: modoPdf,
      };
      const n = linhasPdf(modoPdf);
      if (visao === "municipios") {
        const incluirMapa = modoMunicipios === "ambos";
        const mapaPng = incluirMapa
          ? ((await mapaMunicipiosRef.current?.capturarPng()) ?? null)
          : null;
        exportarResultadoPdf2026({
          ...base,
          visao,
          linhas: municipiosVisiveis.slice(0, n),
          rank: rankMunicipio,
          mapaPng,
        });
      } else if (visao === "locais") {
        exportarResultadoPdf2026({
          ...base,
          visao,
          linhas: locaisVisiveis.slice(0, n),
          mostrarMunicipio: !municipio,
        });
      } else if (visao === "secoes") {
        exportarResultadoPdf2026({
          ...base,
          visao,
          linhas: secoesVisiveis.slice(0, n),
          mostrarMunicipio: !municipio,
          localLabel: localSelInfo?.nome ?? null,
        });
      }
    } finally {
      setGerandoPdf(null);
    }
  };

  const eleicaoLabel = meta.eleicao || "Eleições Gerais 2026";
  const bannerGuia = BANNER_GUIA[visao] ?? null;
  const emLayoutGuia = visao === "municipios" || visao === "locais" || visao === "secoes";
  const sqCandidato = candidato.sequencialCandidato?.trim() ?? "";
  const pctSecoesSemVoto = Math.max(0, 100 - pctSecoesComVoto);

  return (
    <TsePage>
        <div data-tse-escopo="">
          <TseTabs
            className="resumo-exec-tabs"
            abas={VISOES}
            ativa={visao}
            onChange={trocarVisao}
          />
        </div>

        <div data-tse-escopo="" data-resumo-exec="" className="mt-5">
          <section
            className="rx-banner"
            aria-label={bannerGuia?.titulo ?? eleicaoLabel}
          >
            <div className="rx-banner__bg" aria-hidden />
            <div className="rx-banner__geo" aria-hidden>
              <div className="rx-banner__geo-a" />
              <div className="rx-banner__geo-b" />
            </div>
            {bannerGuia ? (
              <div className="rx-banner__inner rx-banner__inner--guia">
                <div className="min-w-0 shrink-0">
                  <p className="rx-banner__context">
                    {eleicaoLabel.toUpperCase()} · PIAUÍ
                  </p>
                  <h2 className="rx-banner__title">{bannerGuia.titulo}</h2>
                </div>
                <span className="rx-banner__rule" aria-hidden />
                <p className="rx-banner__desc hidden sm:block">{bannerGuia.descricao}</p>
              </div>
            ) : (
              <div className="rx-banner__inner">
                <h2 className="rx-banner__title">{eleicaoLabel}</h2>
                <p className="rx-banner__desc">
                  Panorama geral dos resultados eleitorais e da composição das bancadas.
                </p>
              </div>
            )}
          </section>
        </div>

        {visao === "resumo" ? null : (
        <div className="mt-5">
        <TseFilterBar>
          {emCargoEstadual ? (
            <TsePillSelect
              rotulo="Cargo"
              value={cargoTerritorioAtivo}
              onChange={(e) => setCargoTerritorio(e.target.value)}
            >
              {cargos.map((cargo) => (
                <option key={cargo} value={cargo}>
                  {cargo}
                </option>
              ))}
            </TsePillSelect>
          ) : (
            <TseSelectGrande
              icone={MapPin}
              rotulo="Município"
              value={municipio ?? ""}
              onChange={(e) => trocarMunicipio(e.target.value || null)}
            >
              <option value="">Piauí</option>
              {municipiosOrdenados.map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {nomeProprio(m.nome)}
                </option>
              ))}
            </TseSelectGrande>
          )}

          {!emCargoEstadual && zonasMunicipio.length > 1 && (
            <TsePillSelect
              rotulo="Zona"
              value={zona ?? ""}
              onChange={(e) => {
                setZona(e.target.value ? Number(e.target.value) : null);
                setLocalSel(null);
                setLimite(PAGE_SIZE);
              }}
            >
              <option value="">Todas</option>
              {zonasMunicipio.map((z) => (
                <option key={z} value={z}>
                  {formatarZona2026(z)}
                </option>
              ))}
            </TsePillSelect>
          )}

          {emCargoEstadual || emComparativo ? null : (
            <>
              <TsePillSelect
                rotulo="Cargo"
                value={candidato.cargo}
                onChange={(e) => trocarCargo(e.target.value)}
              >
                {cargos.map((cargo) => (
                  <option key={cargo} value={cargo}>
                    {cargo}
                  </option>
                ))}
              </TsePillSelect>

              <TseSelectGrande
                icone={User}
                rotulo="Candidato"
                value={todosAtivo ? TODOS : candidatoIdx}
                onChange={(e) => escolherCandidato(e.target.value)}
              >
                {visao === "municipios" ? (
                  <option value={TODOS}>Todos os candidatos</option>
                ) : null}
                {candidatosDoCargo.map(({ c, i }) => (
                  <option key={c.id} value={i}>
                    {nomeProprio(c.nome)}
                  </option>
                ))}
              </TseSelectGrande>
            </>
          )}

          <TsePillValor rotulo="Turno">{meta.turno}º</TsePillValor>
        </TseFilterBar>
        </div>
        )}

        {emComparativo ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {comparados.map((i, n) => {
              const c = payload.candidatos[i];
              if (!c) return null;
              const cor = corCandidato(n);
              return (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5DF] bg-white py-1.5 pl-3 pr-2 text-[13px] font-bold text-[var(--tse-text)] shadow-xs"
                  title={n === 0 ? "Referência: base das diferenças no comparativo por seção" : undefined}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cor }}
                    aria-hidden
                  />
                  {nomeProprio(c.nome)}
                  <span className="text-[11px] font-semibold text-[var(--tse-muted)]">
                    {abreviarCargo(c.cargo)}
                  </span>
                  {n === 0 && comparados.length > 1 ? (
                    <span className="rounded bg-[#F4F4F0] px-1.5 py-px text-[10px] font-bold text-[var(--tse-muted)]">REF.</span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removerComparado(i)}
                    aria-label={`Remover ${nomeProprio(c.nome)}`}
                    className="rounded p-0.5 text-[var(--tse-muted)] transition-colors hover:bg-[#F4F4F0] hover:text-[var(--tse-text)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              );
            })}

            {podeAdicionar ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={cargoComparado}
                  onChange={(e) => setCargoParceiro(e.target.value)}
                  className={tseControleClass}
                  aria-label="Cargo do candidato"
                >
                  {cargos.map((cargo) => (
                    <option key={cargo} value={cargo}>
                      {cargo}
                    </option>
                  ))}
                </select>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) adicionarComparado(Number(e.target.value));
                  }}
                  className={tseControleClass}
                  aria-label="Adicionar candidato"
                >
                  <option value="">Adicionar candidato…</option>
                  {comparadosDisponiveis.map(({ c, i }) => (
                    <option key={c.id} value={i}>
                      {nomeProprio(c.nome)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="text-[12px] text-[var(--tse-muted)]">
                Máximo de {MAX_COMPARADOS} candidatos
              </span>
            )}

            {podeAdicionar && sugestoesDobradinha.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="text-[var(--tse-muted)]">Dobradinha:</span>
                {sugestoesDobradinha.map(({ c, i }) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => adicionarComparado(i)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E5E5DF] bg-white px-2.5 py-0.5 font-semibold hover:border-[var(--tse-olive)]"
                  >
                    <Plus className="h-3 w-3" />
                    {nomeProprio(c.nome)}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {visao === "resumo" ? (
          <div className="mt-5">
            <ResumoEstadual2026
              payload={payload}
              onAbrirCandidato={(idx) => {
                setTodos(false);
                setCandidatoIdx(idx);
                setMunicipio(null);
                setZona(null);
                setLocalSel(null);
                setBusca("");
                setLimite(PAGE_SIZE);
                setVisao("municipios");
              }}
              onAbrirMunicipio={(codigo) => {
                setMunicipio(codigo);
                setZona(null);
                setLocalSel(null);
                setBusca("");
                setLimite(PAGE_SIZE);
                setVisao("locais");
              }}
              onAbrirTodosMunicipios={() => {
                setTodos(true);
                setMunicipio(null);
                setZona(null);
                setLocalSel(null);
                setBusca("");
                setLimite(PAGE_SIZE);
                setVisao("municipios");
              }}
              onAbrirTerritorio={() => trocarVisao("territorio")}
            />
          </div>
        ) : emTerritorio ? (
          <div className="mt-5">
            <Territorio2026
              payload={payload}
              cargo={cargoTerritorioAtivo}
              onAbrirMunicipio={abrirMunicipioDoTerritorio}
            />
          </div>
        ) : emBase ? (
          <div className="mt-5">
            <ComparativoBase2026 payload={payload} cargo={cargoTerritorioAtivo} />
          </div>
        ) : emComparativo ? (
          <div className="mt-5">
            {comparados.length >= 2 && visao === "comparativo-secao" ? (
              <ComparativoSecoes2026
                key={comparados.join("-")}
                payload={payload}
                secoes={secoesEscopoMulti}
                indices={comparados}
                escopoLabel={escopoLabel}
              />
            ) : comparados.length >= 2 ? (
              <ComparativoLocais2026
                key={comparados.join("-")}
                payload={payload}
                secoes={secoesEscopoMulti}
                indices={comparados}
                escopoLabel={escopoLabel}
                onSelecionarMunicipio={(codigo) => {
                  setMunicipio(codigo);
                  setZona(null);
                  setLocalSel(null);
                }}
              />
            ) : (
              <TseVazio>
                Escolha ao menos dois candidatos para comparar.
              </TseVazio>
            )}
          </div>
        ) : (
          <div
            className={
              todosAtivo || emLayoutGuia
                ? "mt-5"
                : "mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[270px_1fr]"
            }
            data-tse-escopo={emLayoutGuia ? "" : undefined}
            data-resumo-exec={emLayoutGuia ? "" : undefined}
          >
            {todosAtivo || emLayoutGuia ? null : (
              <aside className="space-y-4">
                <section className={tseCardClass}>
                  <h2 className="text-xl font-bold">Dados Gerais</h2>
                  <p className="mt-2 text-[10px] font-semibold text-[var(--tse-muted)]">
                    Última atualização {candidato.fonte.split("·").pop()?.trim()}{" "}
                    (Horário local)
                  </p>
                  <TseDados>
                    <TseDado
                      rotulo="Municípios com voto"
                      valor={formatarVotos2026(geral.municipiosComVoto)}
                      sufixo={`/ ${formatarVotos2026(geral.municipios)}`}
                    />
                    <TseDado rotulo="Locais de votação" valor={formatarVotos2026(geral.locais)} />
                    <TseDado rotulo="Total de seções" valor={formatarVotos2026(geral.secoes)} />
                    <TseDado rotulo="Seções com voto" valor={formatarVotos2026(geral.secoesComVoto)} />
                  </TseDados>
                  <TseBarraRotulo pct={pctSecoesComVoto} rotulo={formatarPct2026(pctSecoesComVoto)} />
                </section>

                <section className={tseCardClass}>
                  <h2 className="text-[15px] font-bold">Votação</h2>
                  <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-[var(--tse-zero)]">
                    <div
                      className="bg-[var(--tse-green)]"
                      style={{ width: `${pctSecoesComVoto}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[12px] font-bold">
                    {formatarVotos2026(geral.votos)} votos
                  </p>
                  <ul className="mt-3 space-y-2 text-[13px]">
                    <li className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-3 w-3 bg-[var(--tse-green)]" /> Seções
                        com voto
                      </span>
                      <strong>{formatarVotos2026(geral.secoesComVoto)}</strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-3 w-3 bg-[var(--tse-zero)]" /> Seções
                        sem voto
                      </span>
                      <strong>{formatarVotos2026(geral.secoesSemVoto)}</strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-3 w-3 bg-[var(--tse-yellow)]" /> Média
                        por seção
                      </span>
                      <strong>
                        {geral.mediaSecao.toLocaleString("pt-BR", {
                          maximumFractionDigits: 1,
                        })}
                      </strong>
                    </li>
                  </ul>
                  {geral.maiorSecao && (
                    <div className="mt-4 rounded-lg bg-[var(--tse-bar)] p-3 text-[12px]">
                      <p className="font-bold">Seção mais votada</p>
                      <p className="mt-1">
                        {nomeProprio(geral.maiorSecao.municipioNome)} · Zona{" "}
                        {formatarZona2026(geral.maiorSecao.z)} · Seção{" "}
                        {formatarSecao2026(geral.maiorSecao.s)}
                      </p>
                      {geral.maiorSecao.local && (
                        <p className="text-[var(--tse-muted)]">
                          {geral.maiorSecao.local.nome}
                        </p>
                      )}
                      <p className="mt-1 text-[14px] font-bold">
                        {formatarVotos2026(geral.maiorSecao.v)} votos
                      </p>
                    </div>
                  )}
                </section>
              </aside>
            )}

            <main className="min-w-0">
              {emLayoutGuia && !todosAtivo ? (
                <section className="rx-panorama mb-4" aria-label="Panorama do candidato">
                  <div className="rx-panorama__top">
                    <div className="rx-panorama__pessoa">
                      {sqCandidato ? (
                        <FotoCandidato
                          ano="2026"
                          sq={sqCandidato}
                          cargo={candidato.cargo}
                          situacao={candidato.situacao}
                          alt={nomeProprio(candidato.nome)}
                          className="rx-panorama__foto"
                        />
                      ) : (
                        <span className="rx-panorama__foto inline-flex items-center justify-center" aria-hidden>
                          <User className="h-5 w-5 text-[var(--rx-muted,#717780)]" />
                        </span>
                      )}
                      <span className="rx-panorama__pessoa-rule" aria-hidden />
                      <div className="min-w-0">
                        <h2 className="rx-panorama__nome">{candidato.nome}</h2>
                        <p className="rx-panorama__sub">
                          {candidato.cargo} · {candidato.numero} · {escopoLabel}
                        </p>
                      </div>
                    </div>
                    <div className="rx-panorama__votos">
                      <p className="rx-panorama__votos-n">{formatarVotos2026(geral.votos)}</p>
                      <p className="rx-panorama__votos-l">
                        {nomeMunicipioSel
                          ? `Votos · ${formatarPct2026(pctDoCandidato)} do total do candidato`
                          : "Votos no estado"}
                      </p>
                    </div>
                  </div>

                  <div className="rx-panorama__kpis">
                    {[
                      {
                        label: "Municípios com voto",
                        valor: `${formatarVotos2026(geral.municipiosComVoto)} / ${formatarVotos2026(geral.municipios)}`,
                        Icone: MapPin,
                      },
                      {
                        label: "Locais de votação",
                        valor: formatarVotos2026(geral.locais),
                        Icone: Building2,
                      },
                      {
                        label: "Seções eleitorais",
                        valor: formatarVotos2026(geral.secoes),
                        Icone: Vote,
                      },
                      {
                        label: "Seções com voto",
                        valor: `${formatarVotos2026(geral.secoesComVoto)} (${formatarPct2026(pctSecoesComVoto)})`,
                        Icone: Vote,
                      },
                      {
                        label: "Seções sem voto",
                        valor: `${formatarVotos2026(geral.secoesSemVoto)} (${formatarPct2026(pctSecoesSemVoto)})`,
                        Icone: Vote,
                      },
                      {
                        label: "Média por seção",
                        valor: `${geral.mediaSecao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} votos`,
                        Icone: User,
                      },
                    ].map(({ label, valor, Icone }) => (
                      <div key={label} className="rx-panorama__kpi">
                        <span className="rx-panorama__kpi-icon" aria-hidden>
                          <Icone />
                        </span>
                        <div className="min-w-0">
                          <p className="rx-panorama__kpi-label">{label}</p>
                          <p className="rx-panorama__kpi-value">{valor}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rx-panorama__foot">
                    <div className="rx-panorama__cobertura">
                      <p className="rx-panorama__cobertura-label">Cobertura das seções eleitorais</p>
                      <div className="rx-panorama__cobertura-row">
                        <div className="rx-panorama__cobertura-track">
                          <div
                            className="rx-panorama__cobertura-fill"
                            style={{ width: `${Math.min(100, Math.max(0, pctSecoesComVoto))}%` }}
                          />
                        </div>
                        <span className="rx-panorama__cobertura-pct">
                          {formatarPct2026(pctSecoesComVoto)}
                        </span>
                      </div>
                    </div>
                    {geral.maiorSecao ? (
                      <div className="rx-panorama__destaque">
                        <span className="rx-panorama__destaque-icon" aria-hidden>
                          <MapPin />
                        </span>
                        <div className="rx-panorama__destaque-body">
                          <p className="rx-panorama__destaque-t">Seção mais votada</p>
                          <p className="rx-panorama__destaque-l">
                            {nomeProprio(geral.maiorSecao.municipioNome)} · Zona{" "}
                            {formatarZona2026(geral.maiorSecao.z)} · Seção{" "}
                            {formatarSecao2026(geral.maiorSecao.s)}
                          </p>
                          {geral.maiorSecao.local ? (
                            <p className="rx-panorama__destaque-local">{geral.maiorSecao.local.nome}</p>
                          ) : null}
                        </div>
                        <div className="rx-panorama__destaque-votos">
                          <p className="rx-panorama__destaque-v">
                            {formatarVotos2026(geral.maiorSecao.v)}
                          </p>
                          <p className="rx-panorama__destaque-vu">votos</p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {visao === "municipios" && !todosAtivo ? (
                    <TseSegmentado
                      opcoes={MODOS_MUNICIPIOS}
                      valor={modoMunicipios}
                      onChange={setModoMunicipios}
                    />
                  ) : null}
                  {visao === "municipios" && !todosAtivo && modoMunicipios === "mapa" ? null : (
                    <select
                      value={ordem}
                      onChange={(e) => setOrdem(e.target.value as Ordem)}
                      className={tseControleClass}
                    >
                      <option value="votos">Ordenar: mais votados</option>
                      <option value="alfabetica">Ordem alfabética</option>
                      {comparaCom2022 && variacaoPorMunicipio ? (
                        <option value="variacao">Ordenar: variação vs 2022</option>
                      ) : null}
                    </select>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <TseBusca
                    value={busca}
                    onChange={(v) => {
                      setBusca(v);
                      setLimite(PAGE_SIZE);
                    }}
                    placeholder={
                      todosAtivo && municipio
                        ? "Buscar candidato, partido ou número"
                        : visao === "municipios"
                        ? "Buscar município"
                        : visao === "locais"
                          ? "Buscar local ou bairro"
                          : "Buscar seção, local ou bairro"
                    }
                  />
                  {todosAtivo ? null : (
                    <>
                    <button type="button" onClick={exportar} className={tseBotaoCinzaClass}>
                      <Download className={tseBotaoIconeClass} />
                      Exportar seções
                    </button>
                    <TseMenu
                      icone={FileText}
                      rotulo="Exportar PDF"
                      ocupado={gerandoPdf != null}
                      rotuloOcupado="Gerando PDF…"
                    >
                      {(fechar) => (
                        <>
                          <TseMenuItem
                            titulo="Como está na tela"
                            descricao={
                              visao === "municipios" && modoMunicipios === "ambos"
                                ? `Mapa + card e as ${formatarVotos2026(Math.min(limite, totalVisao))} linhas da tabela`
                                : `Card do candidato e as ${formatarVotos2026(Math.min(limite, totalVisao))} linhas carregadas`
                            }
                            onClick={() => {
                              fechar();
                              void exportarPdf("tela");
                            }}
                          />
                          <TseMenuItem
                            titulo="Lista completa"
                            descricao={
                              visao === "municipios" && modoMunicipios === "ambos"
                                ? `Mapa + ${formatarVotos2026(totalVisao)} municípios${totalVisao > 4000 ? " (arquivo grande, pode demorar)" : ""}`
                                : `${formatarVotos2026(totalVisao)} linhas${totalVisao > 4000 ? " (arquivo grande, pode demorar)" : ""}`
                            }
                            onClick={() => {
                              fechar();
                              void exportarPdf("completo");
                            }}
                          />
                        </>
                      )}
                    </TseMenu>
                    </>
                  )}
                </div>
              </div>

              {todosAtivo ? (
                <section className="mt-4 flex flex-wrap items-center gap-5 rounded-xl bg-white px-5 py-4 shadow-sm">
                  <div className="min-w-[180px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-xl font-bold uppercase">Todos os candidatos</div>
                      <div className="inline-flex rounded-full bg-[var(--tse-green)] px-3 py-0.5 text-[12px] font-bold text-white">
                        {escopoLabel}
                      </div>
                    </div>
                    <div className="text-[15px] text-[var(--tse-muted)]">
                      {candidato.cargo}
                      {municipio
                        ? " · clique num candidato para ver os locais de votação dele"
                        : " · clique num município para ver todos os votados"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-black">{formatarVotos2026(votosDoCargo)}</div>
                    <div className="text-[13px] text-[var(--tse-muted)]">votos nominais do cargo</div>
                  </div>
                </section>
              ) : emLayoutGuia ? null : (
                <section className="mt-4 flex flex-wrap items-center gap-5 rounded-xl bg-white px-5 py-4 shadow-sm">
                  <div className="min-w-[180px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xl font-bold uppercase">
                        {candidato.nome}
                      </p>
                      <span className="inline-flex rounded-full bg-[var(--tse-green)] px-3 py-0.5 text-[12px] font-bold text-white">
                        {escopoLabel}
                      </span>
                    </div>
                    <p className="text-[15px] text-[var(--tse-muted)]">
                      {candidato.cargo} – {candidato.numero}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-black">
                      {formatarVotos2026(geral.votos)}
                    </p>
                    <p className="text-[13px] text-[var(--tse-muted)]">
                      votos
                      {nomeMunicipioSel
                        ? ` · ${formatarPct2026(pctDoCandidato)} do total do candidato`
                        : " no estado"}
                    </p>
                  </div>
                </section>
              )}

              {visao === "secoes" && localSelInfo && (
                <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="text-[var(--tse-muted)]">Local:</span>
                  <button
                    type="button"
                    onClick={() => setLocalSel(null)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--tse-gold)] bg-white px-3 py-1 font-semibold"
                  >
                    {localSelInfo.nome}
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <p className="mt-4 text-[12px] text-[var(--tse-muted)]">
                {formatarVotos2026(totalVisao)}{" "}
                {todosAtivo && municipio
                  ? totalVisao === 1
                    ? "candidato votado"
                    : "candidatos votados"
                  : visao === "municipios"
                  ? "municípios"
                  : visao === "locais"
                    ? "locais de votação"
                    : "seções"}
                {termo ? " encontrados" : ""}
                {visao === "secoes" && !todosAtivo ? (
                  <>
                    {" · "}
                    <strong className="text-[var(--tse-text)]">
                      {formatarVotos2026(votosSecoesVisiveis)} votos
                    </strong>
                    {geral.votos && (termo || localSel != null)
                      ? ` · ${formatarPct2026((votosSecoesVisiveis / geral.votos) * 100)} dos votos em ${escopoLabel}`
                      : ""}
                  </>
                ) : null}
              </p>

              {todosAtivo && municipio ? (
                <CandidatosTodosTabela
                  linhas={candidatosTodos.slice(0, limite)}
                  candidatos={payload.candidatos}
                  destaqueIdx={candidatoIdx}
                  onSelect={abrirCandidatoDoMunicipio}
                />
              ) : null}

              {todosAtivo && !municipio ? (
                <MunicipiosTodosTabela
                  linhas={municipiosTodos.slice(0, limite)}
                  candidatos={payload.candidatos}
                  onSelect={(codigo) => trocarMunicipio(codigo)}
                />
              ) : null}

              {visao === "municipios" &&
              !todosAtivo &&
              (modoMunicipios === "mapa" || modoMunicipios === "ambos") ? (
                <MapaVotosMunicipios2026
                  ref={mapaMunicipiosRef}
                  linhas={municipiosResumo}
                  candidatoNome={candidato.nome}
                  busca={busca}
                  onAbrirMunicipio={(codigo) => trocarMunicipio(codigo)}
                />
              ) : null}

              {visao === "municipios" &&
              !todosAtivo &&
              (modoMunicipios === "tabela" || modoMunicipios === "ambos") ? (
                <MunicipiosTabela
                  linhas={municipiosVisiveis.slice(0, limite)}
                  rank={rankMunicipio}
                  maxVotos={maxVotosMunicipio}
                  variacaoPorMunicipio={variacaoPorMunicipio}
                  onSelect={(codigo) => trocarMunicipio(codigo)}
                />
              ) : null}

              {visao === "locais" && (
                <LocaisTabela
                  linhas={locaisVisiveis.slice(0, limite)}
                  mostrarMunicipio={!municipio}
                  onVerSecoes={(l) => abrirSecoesDoLocal(l)}
                />
              )}

              {visao === "secoes" && marcadas.size > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] px-4 py-2.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 text-[13px]">
                    <strong className="text-[15px]">
                      {formatarVotos2026(secoesMarcadas.length)}{" "}
                      {secoesMarcadas.length === 1 ? "seção marcada" : "seções marcadas"}
                    </strong>
                    <span>
                      <strong className="text-[15px] font-black">{formatarVotos2026(votosMarcadas)}</strong>{" "}
                      votos de {nomeProprio(candidato.nome)}
                    </span>
                    {secoesMarcadas.length < marcadas.size ? (
                      <span className="text-[12px] text-[var(--tse-muted)]">
                        ({formatarVotos2026(marcadas.size - secoesMarcadas.length)} fora de {escopoLabel})
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={somenteMarcadas}
                      onClick={() => {
                        setSomenteMarcadas((v) => !v);
                        setLimite(PAGE_SIZE);
                      }}
                      className={`h-8 rounded-md px-3 text-[13px] font-semibold ${
                        somenteMarcadas ? "bg-[var(--tse-yellow-strong)]" : "bg-white hover:bg-[var(--tse-bar)]"
                      }`}
                    >
                      {somenteMarcadas ? "Mostrando só as marcadas" : "Ver só as marcadas"}
                    </button>
                    <button
                      type="button"
                      onClick={limparMarcadas}
                      className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-[var(--tse-olive)] hover:underline"
                    >
                      <X className="h-4 w-4" />
                      Limpar seleção
                    </button>
                  </div>
                </div>
              )}

              {visao === "secoes" && (
                <SecoesTabela
                  linhas={secoesVisiveis.slice(0, limite)}
                  maxVotos={maxVotosSecao}
                  mostrarMunicipio={!municipio}
                  totalSecoes={secoesVisiveis.length}
                  totalVotos={votosSecoesVisiveis}
                  marcadas={marcadas}
                  qtdFiltroMarcadas={qtdVisiveisMarcadas}
                  onAlternar={alternarMarcada}
                  onAlternarTodas={alternarTodasVisiveis}
                />
              )}

              {visao === "municipios" && !todosAtivo && modoMunicipios === "mapa" ? null : (
                <TseCarregarMais
                  restantes={totalVisao - limite}
                  onClick={() => setLimite((n) => n + PAGE_SIZE)}
                />
              )}
            </main>
          </div>
        )}
    </TsePage>
  );
}

function SeloVariacaoMunicipio({ v }: { v: VariacaoMunicipio2026 }) {
  if (v.rotulo === "sem-base") {
    return (
      <span
        title="Sem base 2022"
        className="inline-flex rounded px-1 py-px text-[10px] font-bold text-[var(--tse-muted)]"
      >
        —
      </span>
    );
  }
  const Icone = v.rotulo === "crescimento" ? ArrowUp : v.rotulo === "queda" ? ArrowDown : null;
  const texto =
    v.rotulo === "crescimento" ? "Crescimento" : v.rotulo === "queda" ? "Queda" : "Estável";
  const pctFmt =
    v.pct == null
      ? "0%"
      : `${v.pct > 0 ? "+" : v.pct < 0 ? "−" : ""}${formatarPct2026(Math.abs(v.pct), 1)}`;
  return (
    <span
      title={`${texto} vs 2022`}
      className={cn(
        "inline-flex items-center gap-0.5 rounded px-1.5 py-px text-[10px] font-bold tabular-nums",
        v.rotulo === "crescimento" &&
          "bg-[color-mix(in_srgb,var(--tse-olive)_14%,white)] text-[var(--tse-olive)]",
        v.rotulo === "queda" && "bg-red-50 text-red-700",
        v.rotulo === "estavel" && "bg-[var(--tse-bar)] text-[var(--tse-muted)]",
      )}
    >
      {Icone ? <Icone className="h-2.5 w-2.5 shrink-0" aria-hidden /> : null}
      {pctFmt}
    </span>
  );
}

function MunicipiosTabela({
  linhas,
  rank,
  maxVotos,
  variacaoPorMunicipio,
  onSelect,
}: {
  linhas: MunicipioResumo2026[];
  rank: Map<string, number>;
  maxVotos: number;
  variacaoPorMunicipio: Map<string, VariacaoMunicipio2026> | null;
  onSelect: (codigo: string) => void;
}) {
  const comVariacao = Boolean(variacaoPorMunicipio);
  const th = "px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--tse-muted)]";
  const td = "px-2 py-1 text-[12px]";
  return (
    <div className={`mt-2 ${tseTabela.container}`}>
      <table className={cn(tseTabela.table, "text-[12px]")}>
        <thead className={tseTabela.thead}>
          <tr>
            <th className={cn(th, "w-10 text-center")}>Pos.</th>
            <th className={th}>Município</th>
            {!comVariacao ? <th className={th}>Zona</th> : null}
            <th className={cn(th, "text-right")}>Locais</th>
            {comVariacao ? (
              <th className={cn(th, "text-right")} title="Deputado Federal 2022 · Jadyel">
                2022
              </th>
            ) : null}
            <th className={cn(th, "w-[150px] text-right")}>{comVariacao ? "2026" : "Votos"}</th>
            {comVariacao ? (
              <th className={cn(th, "text-right")} title="Votos 2026 − votos 2022">
                Δ
              </th>
            ) : null}
            {comVariacao ? (
              <th className={cn(th, "text-right")} title="Variação percentual vs 2022">
                Var.
              </th>
            ) : null}
            <th className={cn(th, "text-right")}>%</th>
            <th className={cn(th, "w-7")} aria-label="Abrir" />
          </tr>
        </thead>
        <tbody>
          {linhas.map((m) => {
            const pos = rank.get(m.codigo) ?? 0;
            const variacao = variacaoPorMunicipio?.get(m.codigo) ?? null;
            return (
              <tr
                key={m.codigo}
                onClick={() => onSelect(m.codigo)}
                className={tseTabela.trClicavel}
              >
                <td className={cn(td, "text-center")}>
                  <span
                    className={cn(
                      "inline-flex h-[26px] w-[26px] items-center justify-center rounded-[6px] text-[11px] font-bold tabular-nums",
                      pos === 1
                        ? "bg-[#FFF5CF] text-[#5C4A00]"
                        : "bg-[#EEF0F3] text-[#202328]",
                    )}
                    aria-label={`Posição ${pos}`}
                  >
                    {String(pos).padStart(2, "0")}
                  </span>
                </td>
                <td className={td}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(m.codigo);
                    }}
                    className="text-left text-[12px] font-bold uppercase leading-tight hover:underline"
                  >
                    {m.nome}
                  </button>
                </td>
                {!comVariacao ? (
                  <td className={cn(td, "tabular-nums text-[var(--tse-muted)]")}>
                    {m.zonas.map(formatarZona2026).join(", ")}
                  </td>
                ) : null}
                <td className={cn(td, "text-right tabular-nums text-[var(--tse-muted)]")}>
                  {formatarVotos2026(m.locais)}
                </td>
                {comVariacao ? (
                  <td className={cn(td, "text-right tabular-nums text-[var(--tse-muted)]")}>
                    {variacao ? formatarVotos2026(variacao.votos2022) : "—"}
                  </td>
                ) : null}
                <td className={td}>
                  {comVariacao ? (
                    <div className="flex items-center justify-end gap-1.5">
                      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#EEEEEE]">
                        <div
                          className="h-full bg-[var(--tse-green)]"
                          style={{
                            width: `${maxVotos > 0 ? (m.votos / maxVotos) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span
                        className={cn(
                          "w-11 text-right text-[12px] font-bold tabular-nums",
                          m.votos === 0 && "text-[var(--tse-muted)]",
                        )}
                      >
                        {formatarVotos2026(m.votos)}
                      </span>
                    </div>
                  ) : (
                    <TseBarraValor
                      valor={m.votos}
                      max={maxVotos}
                      formatado={formatarVotos2026(m.votos)}
                      larguraNumero="w-12"
                    />
                  )}
                </td>
                {comVariacao ? (
                  <td
                    className={cn(
                      td,
                      "text-right tabular-nums font-bold",
                      variacao && variacao.delta > 0 && "text-[var(--tse-olive)]",
                      variacao && variacao.delta < 0 && "text-red-700",
                      variacao && variacao.delta === 0 && "text-[var(--tse-muted)]",
                    )}
                  >
                    {variacao
                      ? `${variacao.delta > 0 ? "+" : ""}${formatarVotos2026(variacao.delta)}`
                      : "—"}
                  </td>
                ) : null}
                {comVariacao ? (
                  <td className={cn(td, "text-right")}>
                    {variacao ? <SeloVariacaoMunicipio v={variacao} /> : "—"}
                  </td>
                ) : null}
                <td className={cn(td, "text-right tabular-nums font-semibold text-[var(--tse-muted)]")}>
                  {formatarPct2026(m.pctTotal, 1)}
                </td>
                <td className={cn(td, "text-[var(--tse-muted)] group-hover:text-[var(--tse-olive)]")}>
                  <ChevronRight className="h-3.5 w-3.5" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LocaisTabela({
  linhas,
  mostrarMunicipio,
  onVerSecoes,
}: {
  linhas: LocalResumo2026[];
  mostrarMunicipio: boolean;
  onVerSecoes: (local: LocalResumo2026) => void;
}) {
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set<string>());

  const chaveLocal = (l: LocalResumo2026) =>
    `${l.localId ?? "x"}-${l.municipioCodigo}-${l.zona}`;

  const alternar = (chave: string) => {
    setAbertos((prev) => {
      const next = new Set(prev);
      if (next.has(chave)) next.delete(chave);
      else next.add(chave);
      return next;
    });
  };

  const todosAbertos =
    linhas.length > 0 && linhas.every((l) => abertos.has(chaveLocal(l)));

  const alternarTodos = () => {
    if (todosAbertos) {
      setAbertos(new Set<string>());
    } else {
      setAbertos(new Set<string>(linhas.map(chaveLocal)));
    }
  };

  const maxVotos = linhas.reduce((m, l) => Math.max(m, l.votos), 0) || 1;
  const th = tseTabela.th;
  const td = tseTabela.td;

  return (
    <div className={cn("mt-3", tseTabela.container)} data-tse-tabela>
      <table className={tseTabela.table}>
        <thead>
          <tr className={tseTabela.thead}>
            <th className={cn(th, "w-9 text-center")}>
              <button
                type="button"
                onClick={alternarTodos}
                title={todosAbertos ? "Recolher todas as seções" : "Expandir todas as seções"}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#6B7280] transition-colors hover:bg-[#EAEAE5] hover:text-[#111827]"
              >
                <ChevronRight
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    todosAbertos && "rotate-90",
                  )}
                />
              </button>
            </th>
            <th className={th}>Local de votação</th>
            {mostrarMunicipio ? <th className={th}>Município</th> : null}
            <th className={cn(th, "w-20 text-center")}>Zona</th>
            <th className={cn(th, "w-24 text-center")}>Seções</th>
            <th className={cn(th, "w-36 text-right")}>Votos</th>
            <th className={cn(th, "w-24 text-right")}>%</th>
            <th className={cn(th, "w-24 text-right")}>Ação</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const chave = chaveLocal(l);
            const aberto = abertos.has(chave);
            const largura = Math.round((l.votos / maxVotos) * 100);
            const secoesComVoto = l.secoes.filter((s) => s.v > 0).length;
            const secoesOrdenadas = [...l.secoes].sort((a, b) => a.s - b.s);

            return (
              <Fragment key={chave}>
                <tr
                  onClick={() => alternar(chave)}
                  className={cn(
                    "group cursor-pointer border-b border-[#F2F2EE] transition-colors hover:bg-[#FAFAF7]",
                    aberto && "bg-[#FAFAF8]",
                  )}
                >
                  <td className={cn(td, "w-9 text-center text-[#6B7280]")}>
                    <ChevronRight
                      className={cn(
                        "mx-auto h-4 w-4 transition-transform group-hover:text-[#111827]",
                        aberto && "rotate-90 text-[#111827]",
                      )}
                    />
                  </td>
                  <td className={td}>
                    <p className="font-semibold uppercase leading-snug text-[#111827]">
                      {l.local?.nome ?? "Local não identificado"}
                    </p>
                    {l.local ? (
                      <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
                        {l.local.endereco}
                        {l.local.bairro ? ` · ${l.local.bairro}` : ""}
                      </p>
                    ) : null}
                  </td>
                  {mostrarMunicipio ? (
                    <td className={cn(td, "whitespace-nowrap text-[#374151]")}>
                      {nomeProprio(l.municipioNome)}
                    </td>
                  ) : null}
                  <td className={cn(td, "text-center tabular-nums text-[#374151]")}>
                    {formatarZona2026(l.zona)}
                  </td>
                  <td className={cn(td, "text-center tabular-nums")}>
                    <span className="font-medium text-[#111827]">{l.secoes.length}</span>
                    {secoesComVoto < l.secoes.length ? (
                      <span className="ml-1 text-[11px] text-[#6B7280]">
                        ({secoesComVoto} c/ voto)
                      </span>
                    ) : null}
                  </td>
                  <td className={cn(td, "text-right tabular-nums")}>
                    <div className="flex items-center justify-end gap-2.5">
                      <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[#EFEFEA] sm:block">
                        <div
                          className="h-full rounded-full bg-[var(--tse-green)]"
                          style={{ width: `${largura}%` }}
                        />
                      </div>
                      <span className="font-semibold text-[#111827]">
                        {formatarVotos2026(l.votos)}
                      </span>
                    </div>
                  </td>
                  <td className={cn(td, "text-right tabular-nums font-medium text-[#374151]")}>
                    {formatarPct2026(l.pctEscopo)}
                  </td>
                  <td
                    className={cn(td, "text-right")}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onVerSecoes(l)}
                      className={tseLinkAcaoClass}
                    >
                      Ver seções
                    </button>
                  </td>
                </tr>

                {aberto
                  ? secoesOrdenadas.map((s) => {
                      const pctLocal = l.votos > 0 ? (s.v / l.votos) * 100 : 0;
                      return (
                        <tr
                          key={`${chave}-${s.z}-${s.s}`}
                          className="border-b border-[#F2F2EE] bg-[#FAFAF8]/80 text-[12.5px]"
                        >
                          <td className="px-3 py-2" />
                          <td
                            className="px-3 py-2 pl-6 text-[#374151]"
                            colSpan={mostrarMunicipio ? 2 : 1}
                          >
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  s.v > 0 ? "bg-[var(--tse-green)]" : "bg-[#D1D5DB]",
                                )}
                              />
                              <span className="font-medium text-[#111827]">
                                Seção {formatarSecao2026(s.s)}
                              </span>
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center tabular-nums text-[#6B7280]">
                            {formatarZona2026(s.z)}
                          </td>
                          <td className="px-3 py-2 text-center text-[11px] text-[#9CA3AF]">
                            —
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-right tabular-nums",
                              s.v > 0 ? "font-semibold text-[#111827]" : "text-[#9CA3AF]",
                            )}
                          >
                            {formatarVotos2026(s.v)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#6B7280]">
                            {formatarPct2026(pctLocal)}
                          </td>
                          <td className="px-3 py-2" />
                        </tr>
                      );
                    })
                  : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SecoesTabela({
  linhas,
  maxVotos,
  mostrarMunicipio,
  totalSecoes,
  totalVotos,
  marcadas,
  qtdFiltroMarcadas,
  onAlternar,
  onAlternarTodas,
}: {
  linhas: SecaoDetalhe2026[];
  maxVotos: number;
  mostrarMunicipio: boolean;
  /** Todas as seções do filtro, inclusive as ainda não carregadas. */
  totalSecoes: number;
  totalVotos: number;
  marcadas: Set<string>;
  /** Quantas seções do filtro (todas, não só as carregadas) estão marcadas. */
  qtdFiltroMarcadas: number;
  onAlternar: (chave: string) => void;
  onAlternarTodas: () => void;
}) {
  const todasMarcadas = totalSecoes > 0 && qtdFiltroMarcadas === totalSecoes;
  return (
    <div className={`mt-3 ${tseTabela.container}`}>
      <table className={tseTabela.table}>
        <thead className={tseTabela.thead}>
          <tr>
            <th className="w-8 px-3 py-2.5">
              <input
                type="checkbox"
                checked={todasMarcadas}
                ref={(el) => {
                  if (el) el.indeterminate = qtdFiltroMarcadas > 0 && !todasMarcadas;
                }}
                onChange={onAlternarTodas}
                aria-label="Marcar todas as seções do filtro"
                title="Marcar todas as seções do filtro"
                className="h-4 w-4 cursor-pointer accent-[var(--tse-yellow)]"
              />
            </th>
            {mostrarMunicipio && <th className="px-3 py-2.5">Município</th>}
            <th className="px-3 py-2.5">Zona</th>
            <th className="px-3 py-2.5">Seção</th>
            <th className="px-3 py-2.5">Local de votação</th>
            <th className="px-3 py-2.5">Bairro</th>
            <th className="w-[200px] px-3 py-2.5 text-right">Votos</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((s) => {
            const chave = chaveSecao(s);
            const marcada = marcadas.has(chave);
            return (
              <tr
                key={chave}
                className={`border-t border-[#EEEEEE] ${marcada ? "bg-[var(--tse-yellow-soft)]" : ""}`}
              >
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={() => onAlternar(chave)}
                    aria-label={`Marcar seção ${formatarSecao2026(s.s)}`}
                    className="h-4 w-4 cursor-pointer accent-[var(--tse-yellow)]"
                  />
                </td>
                {mostrarMunicipio && (
                  <td className="px-3 py-2 font-semibold">
                    {nomeProprio(s.municipioNome)}
                  </td>
                )}
                <td className="px-3 py-2 tabular-nums">
                  {formatarZona2026(s.z)}
                </td>
                <td className="px-3 py-2 font-semibold tabular-nums">
                  {formatarSecao2026(s.s)}
                </td>
                <td className="px-3 py-2">{s.local?.nome ?? "—"}</td>
                <td className="px-3 py-2 text-[var(--tse-muted)]">
                  {s.local?.bairro ?? "—"}
                </td>
                <td className="px-3 py-2">
                  <TseBarraValor
                    valor={s.v}
                    max={maxVotos}
                    formatado={formatarVotos2026(s.v)}
                    larguraNumero="w-10"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
        {totalSecoes > 0 ? (
          <tfoot>
            <tr className="border-t-2 border-[var(--tse-yellow)] bg-[var(--tse-yellow-soft)] font-bold">
              <td colSpan={mostrarMunicipio ? 6 : 5} className="px-3 py-2.5 uppercase">
                Total do filtro
                <span className="ml-2 text-[12px] font-semibold normal-case text-[var(--tse-muted)]">
                  {formatarVotos2026(totalSecoes)} {totalSecoes === 1 ? "seção" : "seções"}
                </span>
              </td>
              <td className="px-3 py-2.5 text-right text-[15px] font-black tabular-nums">
                {formatarVotos2026(totalVotos)}
              </td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
