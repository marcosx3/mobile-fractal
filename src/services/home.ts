import { api } from "@/lib/api";
import type { Aniversariante, Evento } from "@/types";

export async function buscarAniversariantes() {
  const data = await api<Aniversariante[] | null>("/api/v1/aniversariantes");
  return (data ?? []).slice().sort(
    (a, b) => new Date(a.data_nascimento).getUTCDate() - new Date(b.data_nascimento).getUTCDate()
  );
}

// O backend devolve { success, data }.
export async function buscarEventos() {
  const { data } = await api<{ data: Evento[] }>("/api/v1/eventos");
  return Array.isArray(data) ? data : [];
}
