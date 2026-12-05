const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isValidDate = (s) => typeof s === 'string' && DATE_RE.test(s) && !Number.isNaN(Date.parse(s));

export function parseTransaction(body = {}) {
  const { type, amount, category, date, note = '' } = body;
  if (!['income', 'expense'].includes(type)) return { error: "type doit être 'income' ou 'expense'" };
  if (!Number.isInteger(amount) || amount <= 0 || amount > 1e12)
    return { error: 'amount doit être un entier positif en millimes' };
  if (typeof category !== 'string' || !category.trim() || category.length > 40)
    return { error: 'category invalide' };
  if (typeof date !== 'string' || !DATE_RE.test(date) || Number.isNaN(Date.parse(date)))
    return { error: 'date invalide (format YYYY-MM-DD)' };
  if (typeof note !== 'string' || note.length > 200) return { error: 'note invalide (200 caractères max)' };
  return { value: { type, amount, category: category.trim(), date, note: note.trim() } };
}

// Objectif d'épargne : {name, target, saved?} (montants en millimes)
export function parseGoal(body = {}) {
  const { name, target, saved } = body;
  if (typeof name !== 'string' || !name.trim() || name.length > 60) return { error: 'name invalide (60 caractères max)' };
  if (!Number.isInteger(target) || target <= 0 || target > 1e12) return { error: 'target doit être un entier positif en millimes' };
  if (saved !== undefined && (!Number.isInteger(saved) || saved < 0 || saved > 1e12))
    return { error: 'saved doit être un entier >= 0 en millimes' };
  return { value: { name: name.trim(), target, saved } };
}
