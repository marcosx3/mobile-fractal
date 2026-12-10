// Regras de papel/escopo portadas do Next para manter o app com o mesmo comportamento do web:
//  - getPapel                  ← hooks/dashboard/useAssessorSelecionavel.ts
//  - resolveAccessException    ← hooks/carteira-clientes/usePositivadores.ts
//  - resolveStreamFilters      ← idem (filtros efetivos do /positivadores/stream)
// O backend continua sendo a barreira real (middleware de escopo); isto aqui só decide o que pedir
// e o que mostrar. Se essas regras mudarem no web, atualize aqui também.
import type { Permission, User } from "@/types";

export type Papel = "diretor" | "gerente" | "assessor";

export function getAssessorCode(user: User | null | undefined): number | null {
  if (!user) return null;
  const raw = user.cod_assessor ?? user.id;
  if (raw === undefined || raw === null) return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

export function getPapel(user: User | null): Papel {
  if (!user) return "assessor";
  const code = getAssessorCode(user);
  switch (user.tip_assessor) {
    case "D":
      return "diretor";
    case "U":
      if (!user.cod_acesso) return "assessor";
      if (Number(user.cod_acesso) === 1 || code === 100 || Number(user.cod_acesso) === 17) return "diretor";
      return "gerente";
    case "G":
      return "gerente";
    default:
      if (code === 2 || code === 11 || code === 111 || code === 100 || code === 244) return "diretor";
      return "assessor";
  }
}

export const EQUIPES_DIRETORIA = [
  { codigo: "2", nome: "Equipe Fabricio" },
  { codigo: "12", nome: "Equipe Guilherme" },
  { codigo: "15", nome: "Equipe Danilo Papa" },
];

// Contas "pessoais" da Mesa Digital: abrem a Gestão de Carteira direto no assessor 207.
export const CODIGOS_ACESSO_MESA_DIGITAL = new Set([140, 259]);
const RESTRICTED_TARGET_NUM_ASSESSOR = "51379"; // num_assessor do COD_ASSESSOR 207
const COD_ACESSO_VISAO_TOTAL_MARKETING = 12;

type AccessException = { kind: "full-access" } | { kind: "restricted-to-assessor"; numAssessor: string };

export function resolveAccessException(u: User | null): AccessException | null {
  if (!u) return null;
  const code = getAssessorCode(u);
  if (u.tip_assessor === "U" && code === 233) return { kind: "full-access" };
  if (u.tip_assessor === "L" && code === 100) return { kind: "full-access" };
  if (Number(u.cod_acesso) === COD_ACESSO_VISAO_TOTAL_MARKETING) return { kind: "full-access" };
  if (u.tip_assessor === "A" && (code === 140 || code === 260)) {
    return { kind: "restricted-to-assessor", numAssessor: RESTRICTED_TARGET_NUM_ASSESSOR };
  }
  if (code !== null && CODIGOS_ACESSO_MESA_DIGITAL.has(code) && u.num_assessor) {
    return { kind: "restricted-to-assessor", numAssessor: u.num_assessor };
  }
  return null;
}

/** Filtros extras que o /positivadores/stream precisa para o usuário logado. */
export function resolveStreamFilters(u: User | null): Record<string, string> {
  const exc = resolveAccessException(u);
  if (exc?.kind === "full-access") return {};
  if (exc?.kind === "restricted-to-assessor") return { num_assessor: exc.numAssessor };
  if (u?.tip_assessor === "A" && u.num_assessor) return { num_assessor: u.num_assessor };
  if (u?.tip_assessor === "G") {
    const cod = u.cod_assessor ?? u.id;
    if (!cod) throw new Error("Código do gerente não encontrado para filtrar os clientes.");
    return { cod_assessor: String(cod) };
  }
  return {};
}

/**
 * Permissão total (C+R+U+D) no módulo "Gestão de Carteira" libera o seletor e a opção
 * "Diretoria (Visão Total)" — mesma regra de temPermissaoTotal no web. O web resolve o módulo pela
 * rota atual; aqui procuramos pela rota ou pelo nome do módulo.
 */
export function temPermissaoTotalGestao(perms: Permission[]): boolean {
  const alvo = perms.find((p) => {
    const rota = typeof p.route === "string" ? p.route : p.route && "String" in p.route ? p.route.String : "";
    return (
      (rota ?? "").includes("gestao-carteira") ||
      /gest[aã]o\s+de\s+carteira/i.test(p.module ?? "")
    );
  });
  return !!alvo && alvo.create && alvo.read && alvo.update && alvo.delete;
}

export function codEquipe(u: User | null): string | null {
  const c = u?.cod_equipe ?? u?.codigo_equipe;
  return c !== undefined && c !== null && String(c) !== "" && String(c) !== "0" ? String(c) : null;
}
