export interface LevelRules {
  bronzeSales: number;
  silverSales: number;
  goldSales: number;
}
export function resellerLevel(sales: number, rules: LevelRules) {
  const steps = [
    { name: "Inicial", at: 0 },
    { name: "Bronce", at: rules.bronzeSales },
    { name: "Plata", at: rules.silverSales },
    { name: "Oro", at: rules.goldSales },
  ];
  const index = steps.reduce(
    (last, step, i) => (sales >= step.at ? i : last),
    0,
  );
  const next = steps[index + 1];
  return {
    level: steps[index].name,
    nextLevel: next?.name ?? null,
    nextAt: next?.at ?? null,
    remaining: next ? Math.max(0, next.at - sales) : 0,
  };
}
