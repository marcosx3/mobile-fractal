import { Platform } from "react-native";
import * as SecureStoreNative from "expo-secure-store";
import type { LoginResponse, Permission, User } from "@/types";

// No web o token fica no localStorage ("prospen_token"); no app fica no Keychain/Keystore.
// No iOS/Android usa o Keychain/Keystore. No web (só para pré-visualização em navegador) cai no
// localStorage, já que o SecureStore não existe lá.
const SecureStore =
  Platform.OS === "web"
    ? {
        getItemAsync: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        setItemAsync: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        deleteItemAsync: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : SecureStoreNative;

const KEY_TOKEN = "prospen_token";
const KEY_USER = "user_data";
const KEY_PERMS = "permissions";

let memToken: string | null | undefined;

type JwtPayload = { exp?: number; email?: string };

function base64UrlDecode(input: string): string {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  // atob existe no Hermes (RN ≥ 0.74).
  const bin = atob(padded);
  try {
    return decodeURIComponent(
      bin
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
  } catch {
    return bin;
  }
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    const [, payload] = token.split(".");
    return payload ? (JSON.parse(base64UrlDecode(payload)) as JwtPayload) : null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string) {
  const exp = decodeJwt(token)?.exp;
  return !!exp && Date.now() > exp * 1000;
}

export async function getToken(): Promise<string | null> {
  if (memToken === undefined) {
    memToken = await SecureStore.getItemAsync(KEY_TOKEN);
  }
  if (memToken && isJwtExpired(memToken)) return null;
  return memToken ?? null;
}

export type StoredSession = { token: string; user: User | null; permissions: Permission[] };

export async function loadSession(): Promise<StoredSession | null> {
  const token = await getToken();
  if (!token) return null;
  const [u, p] = await Promise.all([
    SecureStore.getItemAsync(KEY_USER),
    SecureStore.getItemAsync(KEY_PERMS),
  ]);
  const parse = <T,>(v: string | null, fb: T): T => {
    try {
      return v ? (JSON.parse(v) as T) : fb;
    } catch {
      return fb;
    }
  };
  return { token, user: parse<User | null>(u, null), permissions: parse<Permission[]>(p, []) };
}

export async function saveSession(data: LoginResponse) {
  memToken = data.token;
  await Promise.all([
    SecureStore.setItemAsync(KEY_TOKEN, data.token),
    SecureStore.setItemAsync(KEY_USER, JSON.stringify(data.user ?? null)),
    SecureStore.setItemAsync(KEY_PERMS, JSON.stringify(data.permissions ?? [])),
  ]);
}

export async function clearSession() {
  memToken = null;
  await Promise.all([
    SecureStore.deleteItemAsync(KEY_TOKEN),
    SecureStore.deleteItemAsync(KEY_USER),
    SecureStore.deleteItemAsync(KEY_PERMS),
  ]);
}
