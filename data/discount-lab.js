export const labScenarios = [
  { id: 'same', price: 200000, percent: 50 },
  { id: 'different', price: 100000, percent: 20 },
  { id: 'expensive', price: 300000, percent: 50 },
];

export function discountOutcome({ price, percent }) {
  const saved = price * percent / 100;
  const payment = price - saved;
  return { saved, payment, distinguishes: saved !== payment };
}

export const transferScenario = { price: 160000, percent: 25 };
