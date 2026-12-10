// Display helpers shared by the Shock and Plan screens (formatting only, no money maths).

/** $37.3K style; whole dollars under $1,000; "−" for negatives. */
export const k = (x: number): string => {
  const a = Math.abs(x);
  const s = a >= 1000 ? `$${(a / 1000).toFixed(a >= 100000 ? 0 : 1)}K` : `$${Math.round(a)}`;
  return x < 0 && Math.round(a) !== 0 ? `−${s}` : s;
};

/** Runway in months as shown on screen: "120+" for no shortfall, "0" when wiped out. */
export const monthsText = (r: number | null): string => (r === null ? "120+" : r === 0 ? "0" : r.toFixed(1));
