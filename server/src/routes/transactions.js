import { Router } from 'express';
import { parseTransaction } from '../validate.js';

const COLS = 'id, type, amount, category, date, note';

export default function transactionRoutes(db) {
  const r = Router();

  // GET /api/transactions?month=2026-11&type=expense
  r.get('/', (req, res) => {
    const { month, type } = req.query;
    let sql = `SELECT ${COLS} FROM transactions WHERE user_id = ?`;
    const params = [req.userId];
    if (month) {
      if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ error: 'month invalide (YYYY-MM)' });
      sql += ' AND substr(date, 1, 7) = ?';
      params.push(month);
    }
    if (type) {
      if (!['income', 'expense'].includes(type)) return res.status(400).json({ error: 'type invalide' });
      sql += ' AND type = ?';
      params.push(type);
    }
    res.json(db.prepare(sql + ' ORDER BY date DESC, id DESC').all(...params));
  });

  r.post('/', (req, res) => {
    const { error, value: v } = parseTransaction(req.body);
    if (error) return res.status(400).json({ error });
    const info = db
      .prepare('INSERT INTO transactions (user_id, type, amount, category, date, note) VALUES (?, ?, ?, ?, ?, ?)')
      .run(req.userId, v.type, v.amount, v.category, v.date, v.note);
    res.status(201).json({ id: Number(info.lastInsertRowid), ...v });
  });

  r.put('/:id', (req, res) => {
    const { error, value: v } = parseTransaction(req.body);
    if (error) return res.status(400).json({ error });
    const info = db
      .prepare('UPDATE transactions SET type=?, amount=?, category=?, date=?, note=? WHERE id=? AND user_id=?')
      .run(v.type, v.amount, v.category, v.date, v.note, req.params.id, req.userId);
    if (info.changes === 0) return res.status(404).json({ error: 'Opération introuvable' });
    res.json({ id: Number(req.params.id), ...v });
  });

  r.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM transactions WHERE id=? AND user_id=?').run(req.params.id, req.userId);
    if (info.changes === 0) return res.status(404).json({ error: 'Opération introuvable' });
    res.status(204).end();
  });

  return r;
}
