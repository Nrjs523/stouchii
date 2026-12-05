import { Router } from 'express';

export function readBudgets(db, userId) {
  const rows = db.prepare('SELECT category, limit_amount FROM budgets WHERE user_id = ?').all(userId);
  return Object.fromEntries(rows.map((r) => [r.category, r.limit_amount]));
}

export default function budgetRoutes(db) {
  const r = Router();

  // -> { "Alimentation": 250000, "Café": 60000 }  (même forme que le state du front)
  r.get('/', (req, res) => res.json(readBudgets(db, req.userId)));

  r.put('/:category', (req, res) => {
    const { limit } = req.body || {};
    if (!Number.isInteger(limit) || limit < 0 || limit > 1e12)
      return res.status(400).json({ error: 'limit doit être un entier >= 0 (millimes)' });
    if (req.params.category.length > 40) return res.status(400).json({ error: 'category invalide' });
    db.prepare(
      `INSERT INTO budgets (user_id, category, limit_amount) VALUES (?, ?, ?)
       ON CONFLICT (user_id, category) DO UPDATE SET limit_amount = excluded.limit_amount`
    ).run(req.userId, req.params.category, limit);
    res.json({ category: req.params.category, limit });
  });

  return r;
}
