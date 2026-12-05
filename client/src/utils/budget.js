// Fonctions pures (faciles à tester) : aucune dépendance à React.
export const monthOf = (date) => date.slice(0, 7); // "2026-11"

export const currentMonth = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const filterMonth = (txs, ym) => txs.filter((t) => monthOf(t.date) === ym);

export const total = (txs, type) =>
  txs.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);

export const balance = (txs) => total(txs, 'income') - total(txs, 'expense');

export const spentByCategory = (txs) =>
  txs
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => ({ ...acc, [t.category]: (acc[t.category] || 0) + t.amount }), {});

export const monthlyExpenses = (txs) => {
  const byMonth = {};
  txs.filter((t) => t.type === 'expense').forEach((t) => {
    byMonth[monthOf(t.date)] = (byMonth[monthOf(t.date)] || 0) + t.amount;
  });
  return Object.entries(byMonth).sort(([a], [b]) => a.localeCompare(b));
};

// Prédiction V1 : solde actuel / dépense moyenne par jour du mois en cours.
export function predictZeroDay(allTxs, today = new Date()) {
  const monthTxs = filterMonth(allTxs, currentMonth(today));
  const spent = total(monthTxs, 'expense');
  const avgPerDay = spent / today.getDate();
  if (avgPerDay === 0) return null;
  const daysLeft = Math.floor(balance(allTxs) / avgPerDay);
  const zeroDate = new Date(today);
  zeroDate.setDate(today.getDate() + Math.max(daysLeft, 0));
  return { avgPerDay: Math.round(avgPerDay), daysLeft, zeroDate };
}

// Solde net moyen par mois (revenus - dépenses), sur les mois qui ont des opérations.
export function monthlyNet(txs) {
  const byMonth = {};
  txs.forEach((t) => {
    byMonth[monthOf(t.date)] = (byMonth[monthOf(t.date)] || 0) + (t.type === 'income' ? t.amount : -t.amount);
  });
  const values = Object.values(byMonth);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

// Estimation : quand l'objectif sera atteint si l'étudiant épargne autant que sa moyenne mensuelle.
export function goalEta(goal, txs, today = new Date()) {
  const remaining = goal.target - goal.saved;
  if (remaining <= 0) return { done: true };
  const net = monthlyNet(txs);
  if (net <= 0) return null;
  const months = Math.ceil(remaining / net);
  return { done: false, months, date: new Date(today.getFullYear(), today.getMonth() + months, 1) };
}
