const fmt = new Intl.NumberFormat("de-CH", {
  style: "currency",
  currency: "CHF",
  minimumFractionDigits: 2,
});

export const chf = (rappen: number) => fmt.format(rappen / 100);
