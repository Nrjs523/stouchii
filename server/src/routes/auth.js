import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { signToken } from '../middleware/auth.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function authRoutes(db) {
  const r = Router();

  r.post('/register', (req, res) => {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Nom requis' });
    if (typeof email !== 'string' || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Email invalide' });
    if (typeof password !== 'string' || password.length < 6)
      return res.status(400).json({ error: 'Mot de passe : 6 caractères minimum' });

    try {
      const hash = bcrypt.hashSync(password, 10);
      const info = db
        .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
        .run(name.trim(), email.toLowerCase(), hash);
      const user = { id: Number(info.lastInsertRowid), name: name.trim(), email: email.toLowerCase() };
      res.status(201).json({ token: signToken(user.id), user });
    } catch (e) {
      if (String(e.code).startsWith('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'Email déjà utilisé' });
      throw e;
    }
  });

  r.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    const row =
      typeof email === 'string' && typeof password === 'string'
        ? db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase())
        : null;
    if (!row || !bcrypt.compareSync(password, row.password_hash))
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    res.json({ token: signToken(row.id), user: { id: row.id, name: row.name, email: row.email } });
  });

  return r;
}
