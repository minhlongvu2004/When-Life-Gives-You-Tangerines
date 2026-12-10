/** How rotten the tangerine looks (0 = fresh, 1 = fully rotten) for a debt, relative to the savings they started with. */
export function debtLevel(debt: number, savings: number): number {
  if (!(debt > 0)) return 0;
  if (!(savings > 0)) return 1;
  return Math.min(1, Math.max(0.06, Math.sqrt(debt / (2 * savings))));
}
