// Logique "Split" : fonctions PURES (aucune dépendance), faciles à tester.
// Tous les montants sont des millimes (entiers) : jamais de virgule flottante.

// Répartit `amount` à parts égales entre `ids`. Le reste (en millimes) est donné
// 1 par 1 aux premiers : la somme des parts est TOUJOURS égale à `amount`.
export function splitEqual(amount, ids) {
  const base = Math.floor(amount / ids.length);
  let rest = amount - base * ids.length;
  const shares = {};
  ids.forEach((id) => {
    shares[id] = base + (rest > 0 ? 1 : 0);
    if (rest > 0) rest -= 1;
  });
  return shares;
}

// Solde net de chaque membre. Positif = on lui doit de l'argent, négatif = il doit.
//   solde = ce qu'il a payé - sa part des dépenses + remboursements faits - remboursements reçus
export function computeBalances(memberIds, expenses, shares, settlements) {
  const balances = Object.fromEntries(memberIds.map((id) => [id, 0]));
  expenses.forEach((e) => { balances[e.paidBy] += e.amount; });
  shares.forEach((s) => { balances[s.memberId] -= s.share; });
  settlements.forEach((s) => {
    balances[s.fromId] += s.amount;
    balances[s.toId] -= s.amount;
  });
  return balances;
}

// Simplification des dettes : on fait payer le plus gros débiteur au plus gros créancier,
// et on recommence. Ça évite les chaînes A->B, B->C (A paie directement C).
export function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];
  Object.entries(balances).forEach(([id, v]) => {
    if (v > 0) creditors.push({ id: Number(id), v });
    else if (v < 0) debtors.push({ id: Number(id), v: -v });
  });

  const transfers = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.v - a.v);
    debtors.sort((a, b) => b.v - a.v);
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.v, d.v);
    transfers.push({ from: d.id, to: c.id, amount });
    c.v -= amount;
    d.v -= amount;
    if (c.v === 0) creditors.shift();
    if (d.v === 0) debtors.shift();
  }
  return transfers;
}
