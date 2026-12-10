import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Alert } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useQueryClient } from "@tanstack/react-query";

import { API_URL, setUnauthorizedHandler } from "@/lib/api";
import { clearSession, loadSession, saveSession } from "@/lib/session";
import { loginEmailSenha, logoutRemoto, trocarCodigoMicrosoft } from "@/services/auth";
import type { LoginResponse, Permission, User } from "@/types";

WebBrowser.maybeCompleteAuthSession();

type AuthState = {
  ready: boolean;
  token: string | null;
  user: User | null;
  permissions: Permission[];
};

type AuthContextValue = AuthState & {
  signInWithPassword: (email: string, senha: string) => Promise<void>;
  signInWithMicrosoft: () => Promise<boolean>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ ready: false, token: null, user: null, permissions: [] });

  const apply = useCallback(async (data: LoginResponse) => {
    await saveSession(data);
    setState({ ready: true, token: data.token, user: data.user ?? null, permissions: data.permissions ?? [] });
  }, []);

  const signOut = useCallback(async () => {
    logoutRemoto();
    await clearSession();
    queryClient.clear();
    setState({ ready: true, token: null, user: null, permissions: [] });
  }, [queryClient]);

  useEffect(() => {
    loadSession().then((s) => {
      setState({
        ready: true,
        token: s?.token ?? null,
        user: s?.user ?? null,
        permissions: s?.permissions ?? [],
      });
    });
  }, []);

  // 401 em qualquer chamada → encerra a sessão (só avisa uma vez por expiração).
  useEffect(() => {
    let avisado = false;
    setUnauthorizedHandler((code) => {
      if (avisado) return;
      avisado = true;
      if (code === "SESSION_EXPIRED") {
        Alert.alert("Sessão expirada", "Por favor, entre no Hub novamente.");
      }
      signOut().finally(() => {
        avisado = false;
      });
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const signInWithPassword = useCallback(
    async (email: string, senha: string) => {
      const data = await loginEmailSenha(email, senha);
      if (!data?.token) throw new Error("Resposta inválida do servidor (token ausente).");
      await apply(data);
    },
    [apply]
  );

  // Fluxo Microsoft: abre o login da Microsoft num navegador seguro do sistema
  // (ASWebAuthenticationSession / Custom Tabs). O backend conclui o OIDC e redireciona para
  // hubfractal://auth?code=<uso único>, que trocamos pela sessão.
  const signInWithMicrosoft = useCallback(async () => {
    const redirect = Linking.createURL("auth");
    const url = `${API_URL}/auth/microsoft/mobile/start?redirect_uri=${encodeURIComponent(redirect)}`;
    const result = await WebBrowser.openAuthSessionAsync(url, redirect);
    if (result.type !== "success") return false;

    const { queryParams } = Linking.parse(result.url);
    const erro = queryParams?.error;
    if (erro) throw new Error(String(erro));
    const code = queryParams?.code;
    if (!code || typeof code !== "string") throw new Error("Login Microsoft não retornou código.");

    const data = await trocarCodigoMicrosoft(code);
    await apply(data);
    return true;
  }, [apply]);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, signInWithPassword, signInWithMicrosoft, signOut }),
    [state, signInWithPassword, signInWithMicrosoft, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de <AuthProvider />");
  return ctx;
}
