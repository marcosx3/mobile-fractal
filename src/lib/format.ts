const nf2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

export const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
export const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function brl(v: number | null | undefined) {
  return `R$ ${nf2.format(v ?? 0)}`;
}

/** R$ 1,2 mi / R$ 350 mil — para cards e listas onde o espaço é curto. */
export function brlCompacto(v: number | null | undefined) {
  const n = v ?? 0;
  const abs = Math.abs(n);
  const sinal = n < 0 ? "-" : "";
  if (abs >= 1e9) return `${sinal}R$ ${nf2.format(abs / 1e9).replace(/,00$/, "")} bi`;
  if (abs >= 1e6) return `${sinal}R$ ${nf2.format(abs / 1e6).replace(/,00$/, "")} mi`;
  if (abs >= 1e3) return `${sinal}R$ ${nf0.format(abs / 1e3)} mil`;
  return `${sinal}R$ ${nf0.format(abs)}`;
}

export function inteiro(v: number | null | undefined) {
  return nf0.format(v ?? 0);
}

export function percent(v: number | null | undefined) {
  return `${nf2.format(v ?? 0)}%`;
}

/** "AAAA-MM-DD" (ou ISO) → "DD/MM/AAAA" sem deslocar fuso. */
export function dataBR(v?: string | null) {
  if (!v) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : v;
}

export function diaMes(v: string) {
  const d = new Date(v);
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}

/** "AAAA-MM" → "mmm/AAAA". */
export function mesAno(ym: string) {
  const [y, m] = ym.split("-");
  return `${MESES_CURTOS[Number(m) - 1]}/${y}`;
}

export function iniciais(nome?: string | null) {
  if (!nome) return "?";
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

export function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
