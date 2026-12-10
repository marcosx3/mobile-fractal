// Cópia de calcularSemestre (Next: hooks/dashboard/useSemesterProgress.ts) — o semestre comercial
// vai de dezembro a maio e de junho a novembro.
const MS_POR_DIA = 1000 * 60 * 60 * 24;

export interface SemesterProgress {
  label: string;
  percent: number;
  diasRestantes: number;
  totalDias: number;
}

function diffDias(de: Date, ate: Date) {
  return Math.round((ate.getTime() - de.getTime()) / MS_POR_DIA);
}

export function calcularSemestre(referencia: Date = new Date()): SemesterProgress {
  const hoje = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());
  const mes = hoje.getMonth();
  const ano = hoje.getFullYear();

  let inicio: Date;
  let fim: Date;
  let label: string;

  if (mes === 11) {
    inicio = new Date(ano, 11, 1);
    fim = new Date(ano + 1, 4, 31);
    label = `1º Semestre ${ano + 1}`;
  } else if (mes <= 4) {
    inicio = new Date(ano - 1, 11, 1);
    fim = new Date(ano, 4, 31);
    label = `1º Semestre ${ano}`;
  } else {
    inicio = new Date(ano, 5, 1);
    fim = new Date(ano, 10, 30);
    label = `2º Semestre ${ano}`;
  }

  const totalDias = diffDias(inicio, fim) + 1;
  const diasRestantes = Math.max(0, diffDias(hoje, fim));
  const percent = Math.min(100, Math.max(0, Math.round(((totalDias - diasRestantes) / totalDias) * 100)));
  return { label, percent, diasRestantes, totalDias };
}
