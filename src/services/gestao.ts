import { api } from "@/lib/api";
import type { Assessor, Escopo, GestaoCarteiraRanking } from "@/types";

function paramsEscopo(escopo: Escopo, mes?: string) {
  const q: Record<string, string> = {};
  if (escopo.tipo === "diretoria") q.todos = "1";
  else q[escopo.tipo === "equipe" ? "equipe" : "id"] = escopo.codigo;
  if (mes) q.mes = mes;
  return q;
}

// GET /api/v1/dashboard/gestao-carteira-ranking?id=|equipe=|todos=1[&mes=AAAA-MM-01]
export function buscarGestaoCarteira(escopo: Escopo, mes?: string) {
  return api<GestaoCarteiraRanking>("/api/v1/dashboard/gestao-carteira-ranking", {
    query: paramsEscopo(escopo, mes),
  });
}

// Gerente: assessores da própria equipe. Diretor/permissão total: escopo fixo da diretoria.
export function buscarAssessores(codGerente?: number) {
  return api<{ data: Assessor[]; total: number }>("/api/v1/assessores", {
    query: { cod_assessor: codGerente },
  });
}

export function buscarAssessoresDiretoria() {
  return api<{ data: Assessor[]; total: number }>("/api/v1/assessores/diretoria");
}
