import { Router } from 'express';
import { parseGoal } from '../validate.js';

const COLS = 'id, name, target_amount AS target, saved_amount AS saved';

export function readGoals(db, userId) {
  return db.prepare(`SELECT ${COLS} FROM goals WHERE user_id = ? ORDER BY id DESC`).all(userId);
}

export default function goalRoutes(db) {
  const r = Router();
  const one = (id, userId) => db.prepare(`SELECT ${COLS} FROM goals WHERE id = ? AND user_id = ?`).get(id, userId);

  r.get('/', (req, res) => res.json(readGoals(db, req.userId)));

  r.post('/', (req, res) => {
    const { error, value: v } = parseGoal(req.body);
    if (error) return res.status(400).json({ error });
    const info = db
      .prepare('INSERT INTO goals (user_id, name, target_amount, saved_amount) VALUES (?, ?, ?, ?)')
      .run(req.userId, v.name, v.target, v.saved ?? 0);
    res.status(201).json(one(info.lastInsertRowid, req.userId));
  });

  r.put('/:id', (req, res) => {
    const { error, value: v } = parseGoal(req.body);
    if (error) return res.status(400).json({ error });
    const info = db
      .prepare('UPDATE goals SET name = ?, target_amount = ?, saved_amount = COALESCE(?, saved_amount) WHERE id = ? AND user_id = ?')
      .run(v.name, v.target, v.saved ?? null, req.params.id, req.userId);
    if (info.changes === 0) return res.status(404).json({ error: 'Objectif introuvable' });
    res.json(one(req.params.id, req.userId));
  });

  // Ajoute de l'argent mis de côté : { amount } en millimes
  r.post('/:id/deposit', (req, res) => {
    const { amount } = req.body || {};
    if (!Number.isInteger(amount) || amount <= 0 || amount > 1e12)
      return res.status(400).json({ error: 'amount doit être un entier positif en millimes' });
    const info = db
      .prepare('UPDATE goals SET saved_amount = saved_amount + ? WHERE id = ? AND user_id = ?')
      .run(amount, req.params.id, req.userId);
    if (info.changes === 0) return res.status(404).json({ error: 'Objectif introuvable' });
    res.json(one(req.params.id, req.userId));
  });

  r.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM goals WHERE id = ? AND user_id = ?').run(req.params.id, req.userId);
    if (info.changes === 0) return res.status(404).json({ error: 'Objectif introuvable' });
    res.status(204).end();
  });

  return r;
}
