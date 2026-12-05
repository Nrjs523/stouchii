import { Router } from 'express';
import { parseGoal } from '../validate.js';
import { a } from '../middleware/asyncHandler.js';

const COLS = 'id, name, target_amount AS target, saved_amount AS saved';

export function readGoals(db, userId) {
  return db.all(`SELECT ${COLS} FROM goals WHERE user_id = ? ORDER BY id DESC`, [userId]);
}

export default function goalRoutes(db) {
  const r = Router();
  const one = (id, userId) => db.get(`SELECT ${COLS} FROM goals WHERE id = ? AND user_id = ?`, [id, userId]);

  r.get('/', a(async (req, res) => res.json(await readGoals(db, req.userId))));

  r.post('/', a(async (req, res) => {
    const { error, value: v } = parseGoal(req.body);
    if (error) return res.status(400).json({ error });
    const info = await db.run(
      'INSERT INTO goals (user_id, name, target_amount, saved_amount) VALUES (?, ?, ?, ?)',
      [req.userId, v.name, v.target, v.saved ?? 0]
    );
    res.status(201).json(await one(info.lastInsertRowid, req.userId));
  }));

  r.put('/:id', a(async (req, res) => {
    const { error, value: v } = parseGoal(req.body);
    if (error) return res.status(400).json({ error });
    const info = await db.run(
      'UPDATE goals SET name = ?, target_amount = ?, saved_amount = COALESCE(?, saved_amount) WHERE id = ? AND user_id = ?',
      [v.name, v.target, v.saved ?? null, req.params.id, req.userId]
    );
    if (info.changes === 0) return res.status(404).json({ error: 'Objectif introuvable' });
    res.json(await one(req.params.id, req.userId));
  }));

  // Ajoute de l'argent mis de côté : { amount } en millimes
  r.post('/:id/deposit', a(async (req, res) => {
    const { amount } = req.body || {};
    if (!Number.isInteger(amount) || amount <= 0 || amount > 1e12)
      return res.status(400).json({ error: 'amount doit être un entier positif en millimes' });
    const info = await db.run(
      'UPDATE goals SET saved_amount = saved_amount + ? WHERE id = ? AND user_id = ?',
      [amount, req.params.id, req.userId]
    );
    if (info.changes === 0) return res.status(404).json({ error: 'Objectif introuvable' });
    res.json(await one(req.params.id, req.userId));
  }));

  r.delete('/:id', a(async (req, res) => {
    const info = await db.run('DELETE FROM goals WHERE id = ? AND user_id = ?', [req.params.id, req.userId]);
    if (info.changes === 0) return res.status(404).json({ error: 'Objectif introuvable' });
    res.status(204).end();
  }));

  return r;
}
