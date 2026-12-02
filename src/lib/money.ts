const fmt = new Intl.NumberFormat("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** smartive-Format: CHF 18.90 · CHF 300.– · CHF 1'250.– */
export const chf = (rappen: number) => {
  const s = fmt.format(rappen / 100).replace(/’/g, "'");
  return `CHF ${s.endsWith(".00") ? `${s.slice(0, -3)}.–` : s}`;
};
