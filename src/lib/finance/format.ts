/** Formata centavos inteiros em USD no padrão pt-BR, sem aritmética de ponto flutuante. */
export function formatUsd(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new Error("Valor monetário deve ser um inteiro em centavos.");
  }
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraction = (abs % 100).toString().padStart(2, "0");
  return `${cents < 0 ? "-" : ""}US$ ${whole},${fraction}`;
}

/** AAAA-MM-DD -> DD/MM/AAAA. */
export function formatDate(iso: string): string {
  const [year = "", month = "", day = ""] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** Pontos-base (centésimos de ponto percentual) -> "77,69%". */
export function formatShare(basisPoints: number): string {
  if (!Number.isInteger(basisPoints)) {
    throw new Error("Participação deve ser um inteiro em pontos-base.");
  }
  const abs = Math.abs(basisPoints);
  const sign = basisPoints < 0 ? "-" : "";
  return `${sign}${Math.floor(abs / 100)},${(abs % 100).toString().padStart(2, "0")}%`;
}

export const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2026-11" -> "novembro de 2026". */
export function formatMonth(yearMonth: string): string {
  const [year = "", month = "1"] = yearMonth.split("-");
  const name = MONTH_NAMES[Number(month) - 1] ?? month;
  return `${name} de ${year}`;
}