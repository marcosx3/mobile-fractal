import { api } from "@/lib/api";
import type { LoginResponse } from "@/types";

// POST /auth/login (rota pública, fora de /api/v1). Retorna { token, user, permissions } e também
// seta o cookie prospen_token — o app ignora o cookie e usa o token como Bearer.
export function loginEmailSenha(email: string, password: string) {
  return api<LoginResponse>("/auth/login", {
    method: "POST",
    json: { email: email.trim(), password },
    anonymous: true,
  });
}

// Troca o código de uso único devolvido pelo fluxo Microsoft mobile pela sessão.
// Requer o patch do backend em docs/backend/LOGIN-MICROSOFT-MOBILE.md.
export function trocarCodigoMicrosoft(code: string) {
  return api<LoginResponse>("/auth/mobile/exchange", {
    method: "POST",
    json: { code },
    anonymous: true,
  });
}

export function logoutRemoto() {
  return api<void>("/auth/logout", { method: "POST" }).catch(() => undefined);
}
