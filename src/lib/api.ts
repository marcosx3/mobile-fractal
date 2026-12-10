import { getToken } from "./session";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const MS_LOGIN_ENABLED = process.env.EXPO_PUBLIC_MS_LOGIN === "1";

/**
 * Erro de API com o `code` do backend (ex.: "SESSION_EXPIRED") — mesmo contrato do ApiError
 * do Next (src/lib/api.ts).
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// O AuthProvider registra aqui o que fazer quando qualquer chamada voltar 401 (sessão expirada
// ou token inválido): limpar o SecureStore e voltar pro login. Equivale ao
// session-expired-interceptor do web, sem precisar "patchear" o fetch global.
let onUnauthorized: ((code?: string) => void) | null = null;
export function setUnauthorizedHandler(fn: ((code?: string) => void) | null) {
  onUnauthorized = fn;
}

type Options = Omit<RequestInit, "body"> & {
  json?: unknown;
  query?: Record<string, string | number | undefined | null>;
  /** Não anexa o Bearer (rotas públicas como /auth/login). */
  anonymous?: boolean;
  /** Retorna o corpo cru em texto (ex.: NDJSON do /positivadores/stream). */
  raw?: boolean;
};

function buildUrl(path: string, query?: Options["query"]) {
  const qs = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.append(k, String(v));
  });
  const s = qs.toString();
  return `${API_URL}${path}${s ? `?${s}` : ""}`;
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError("EXPO_PUBLIC_API_URL não configurada (veja .env.example).", 0);
  }

  const { json, query, anonymous, raw, headers, ...rest } = opts;
  const token = anonymous ? null : await getToken();

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      ...rest,
      headers: {
        Accept: "application/json",
        ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      body: json !== undefined ? JSON.stringify(json) : undefined,
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua internet.", 0);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let payload: { error?: string; message?: string; code?: string } | null = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    const message = payload?.error || payload?.message || text || `Erro na requisição (${res.status})`;

    if (res.status === 401 && !anonymous) {
      onUnauthorized?.(payload?.code);
    }
    throw new ApiError(message, res.status, payload?.code);
  }

  if (raw) return (await res.text()) as T;
  if (res.status === 204) return undefined as T;

  const ct = res.headers.get("content-type") ?? "";
  return (ct.includes("application/json") ? await res.json() : await res.text()) as T;
}
