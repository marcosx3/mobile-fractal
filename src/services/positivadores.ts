import { api } from "@/lib/api";
import type { CaptacaoOculta, Positivador } from "@/types";

export type CarteiraResultado = {
  clientes: Positivador[];
  oculto: CaptacaoOculta;
};

const OCULTO_VAZIO: CaptacaoOculta = { captacao_total: 0, captacao_tombamento: 0, linhas: 0 };

function normalizar(item: Record<string, unknown>): Positivador {
  const raw =
    item.cod_grupo ?? item.cod_grupo_familiar ?? item.cod_grupo_economico ?? item.cod_grupo_multiplas_contas;
  const n = raw === null || raw === undefined || raw === "" ? null : Number(raw);
  return { ...(item as unknown as Positivador), cod_grupo: Number.isFinite(n) ? (n as number) : null };
}

/**
 * GET /api/v1/positivadores/stream — o mesmo endpoint NDJSON que o web usa. No app lemos o corpo
 * inteiro e processamos linha a linha (o fetch do RN não expõe streaming de forma confiável, e o
 * volume de uma carteira cabe tranquilamente em memória). Sem data_inicio/data_fim o backend usa a
 * última DATA_RAW disponível.
 */
export async function buscarCarteira(
  filtros: Record<string, string | undefined>
): Promise<CarteiraResultado> {
  const texto = await api<string>("/api/v1/positivadores/stream", { query: filtros, raw: true });

  const porCliente = new Map<number, Positivador>();
  let oculto = OCULTO_VAZIO;

  for (const linhaCrua of texto.split("\n")) {
    const linha = linhaCrua.trim();
    if (!linha) continue;
    const obj = JSON.parse(linha) as Record<string, unknown>;
    if ("_error" in obj) throw new Error(String(obj._error) || "Erro ao carregar a carteira");
    if ("_meta" in obj) continue;
    if ("_oculto" in obj) {
      const o = obj._oculto as Partial<CaptacaoOculta> | undefined;
      oculto = {
        captacao_total: Number(o?.captacao_total ?? 0),
        captacao_tombamento: Number(o?.captacao_tombamento ?? 0),
        linhas: Number(o?.linhas ?? 0),
      };
      continue;
    }
    const p = normalizar(obj);
    // Um mês por vez: mantém a primeira linha de cada cliente (mesma regra de
    // buildConsolidatedData(..., multiMonth=false) no web).
    if (!porCliente.has(p.cod_cliente)) porCliente.set(p.cod_cliente, p);
  }

  return { clientes: Array.from(porCliente.values()), oculto };
}

export type AtualizarClientePayload = Partial<{
  nom_cliente: string;
  eml_cliente: string;
  tel_cliente: string;
  cpf_cliente: string;
  contexto: "pendente" | "apresentado" | "indefinido";
  dat_ctx_cliente: string;
  end_cliente: string;
  dat_nsc_cliente: string;
  fam_cliente: string;
  obs_cliente: string;
}>;

// PUT /api/v1/clientes/{codCliente} — aceita atualização parcial (só os campos enviados).
// O backend só deixa editar cliente da carteira visível ao usuário.
export function atualizarCliente(codCliente: number, payload: AtualizarClientePayload) {
  return api<{ message: string }>(`/api/v1/clientes/${codCliente}`, { method: "PUT", json: payload });
}

// Cache em memória para a tela de detalhe abrir instantaneamente a partir da lista.
const cacheClientes = new Map<number, Positivador>();
export function lembrarClientes(lista: Positivador[]) {
  for (const c of lista) cacheClientes.set(c.cod_cliente, c);
}
export function clienteEmCache(cod: number) {
  return cacheClientes.get(cod);
}
export function atualizarCache(cod: number, parcial: Partial<Positivador>) {
  const atual = cacheClientes.get(cod);
  if (atual) cacheClientes.set(cod, { ...atual, ...parcial });
}
