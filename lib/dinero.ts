const formato = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

/** 25000 -> "$ 25.000" (COP no usa decimales en la práctica). */
export function formatearCOP(valor: number): string {
  return formato.format(valor);
}
