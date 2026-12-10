import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import {
  CODIGOS_ACESSO_MESA_DIGITAL,
  EQUIPES_DIRETORIA,
  codEquipe,
  getAssessorCode,
  getPapel,
  temPermissaoTotalGestao,
  type Papel,
} from "@/lib/acesso";
import { buscarAssessores, buscarAssessoresDiretoria } from "@/services/gestao";
import type { Assessor, Escopo } from "@/types";

// Equivalente mobile do useAssessorSelecionavel (web): decide de quem são os dados da Gestão de
// Carteira. Fica num contexto para Início e Gestão compartilharem a mesma seleção.
type EscopoCtx = {
  papel: Papel;
  escopo: Escopo | null;
  setEscopo: (e: Escopo) => void;
  podeEscolher: boolean;
  podeVerVisaoTotal: boolean;
  assessores: Assessor[];
  equipes: { codigo: string; nome: string }[];
  carregandoAssessores: boolean;
  rotulo: string;
};

const Ctx = createContext<EscopoCtx | null>(null);

export function EscopoProvider({ children }: { children: React.ReactNode }) {
  const { user, permissions } = useAuth();
  const papel = getPapel(user);
  const codigoProprio = getAssessorCode(user);
  const podeVerVisaoTotal = temPermissaoTotalGestao(permissions);
  const podeEscolher = papel !== "assessor" || podeVerVisaoTotal;
  const equipeProprio = codEquipe(user);

  const codigoInicial =
    codigoProprio !== null && CODIGOS_ACESSO_MESA_DIGITAL.has(codigoProprio)
      ? "207"
      : codigoProprio !== null
        ? String(codigoProprio)
        : null;

  const [escopo, setEscopo] = useState<Escopo | null>(
    codigoInicial ? { tipo: "assessor", codigo: codigoInicial } : null
  );

  const assessoresQ = useQuery({
    queryKey: ["assessores", papel, codigoProprio],
    enabled: podeEscolher,
    queryFn: async () =>
      (papel === "gerente" && codigoProprio
        ? await buscarAssessores(codigoProprio)
        : await buscarAssessoresDiretoria()
      ).data ?? [],
  });

  const assessores = useMemo(() => assessoresQ.data ?? [], [assessoresQ.data]);

  // Mesma regra do web: mantém a seleção se ainda for válida; senão o próprio código; senão o
  // primeiro assessor da lista.
  useEffect(() => {
    if (!podeEscolher || assessores.length === 0) return;
    setEscopo((atual) => {
      if (atual?.tipo === "equipe" || atual?.tipo === "diretoria") return atual;
      if (atual?.tipo === "assessor" && assessores.some((a) => String(a.cod_assessor) === atual.codigo)) return atual;
      if (codigoProprio && assessores.some((a) => a.cod_assessor === codigoProprio)) {
        return { tipo: "assessor", codigo: String(codigoProprio) };
      }
      return assessores[0] ? { tipo: "assessor", codigo: String(assessores[0].cod_assessor) } : atual;
    });
  }, [assessores, podeEscolher, codigoProprio]);

  const equipes = useMemo(() => {
    if (papel === "diretor") return EQUIPES_DIRETORIA;
    if (papel === "gerente" && equipeProprio) return [{ codigo: equipeProprio, nome: "Minha Equipe (Totalização)" }];
    return [];
  }, [papel, equipeProprio]);

  const rotulo = useMemo(() => {
    if (!escopo) return "—";
    if (escopo.tipo === "diretoria") return "Diretoria (Visão Total)";
    if (escopo.tipo === "equipe") return equipes.find((e) => e.codigo === escopo.codigo)?.nome ?? `Equipe ${escopo.codigo}`;
    const a = assessores.find((x) => String(x.cod_assessor) === escopo.codigo);
    if (a) return a.nom_eml_assessor || `Assessor ${a.cod_assessor}`;
    if (String(codigoProprio) === escopo.codigo) return user?.nom_assessor || user?.name || "Minha carteira";
    return `Assessor ${escopo.codigo}`;
  }, [escopo, equipes, assessores, codigoProprio, user]);

  const value: EscopoCtx = {
    papel,
    escopo,
    setEscopo,
    podeEscolher,
    podeVerVisaoTotal,
    assessores,
    equipes,
    carregandoAssessores: assessoresQ.isLoading,
    rotulo,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useEscopo() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useEscopo deve ser usado dentro de <EscopoProvider />");
  return c;
}
