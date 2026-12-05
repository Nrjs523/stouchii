import { Router } from 'express';
import { a } from '../middleware/asyncHandler.js';

export async function readBudgets(db, userId) {
  const rows = await db.all('SELECT category, limit_amount FROM budgets WHERE user_id = ?', [userId]);
  return Object.fromEntries(rows.map((r) => [r.category, r.limit_amount]));
}

export default function budgetRoutes(db) {
  const r = Router();

  // -> { "Alimentation": 250000, "Café": 60000 }  (même forme que le state du front)
  r.get('/', a(async (req, res) => res.json(await readBudgets(db, req.userId))));

  r.put('/:category', a(async (req, res) => {
    const { limit } = req.body || {};
    if (!Number.isInteger(limit) || limit < 0 || limit > 1e12)
      return res.status(400).json({ error: 'limit doit être un entier >= 0 (millimes)' });
    if (req.params.category.length > 40) return res.status(400).json({ error: 'category invalide' });
    await db.run(
      `INSERT INTO budgets (user_id, category, limit_amount) VALUES (?, ?, ?)
       ON CONFLICT (user_id, category) DO UPDATE SET limit_amount = excluded.limit_amount`,
      [req.userId, req.params.category, limit]
    );
    res.json({ category: req.params.category, limit });
  }));

  return r;
}
