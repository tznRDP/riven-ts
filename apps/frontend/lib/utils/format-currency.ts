export function formatCurrency(
  amount: number,
  currency: string,
  options?: Pick<
    Intl.NumberFormatOptions,
    "minimumFractionDigits" | "maximumFractionDigits"
  >,
) {
  return Intl.NumberFormat(navigator.language, {
    style: "currency",
    currency,
    ...options,
  }).format(amount);
}
