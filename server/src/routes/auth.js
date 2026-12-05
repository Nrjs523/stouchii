import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { signToken } from '../middleware/auth.js';
import { a } from '../middleware/asyncHandler.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isUniqueViolation = (e) =>
  String(e?.code).startsWith('SQLITE_CONSTRAINT') || /UNIQUE constraint/i.test(e?.message || '');

export default function authRoutes(db) {
  const r = Router();

  r.post('/register', a(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Nom requis' });
    if (typeof email !== 'string' || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Email invalide' });
    if (typeof password !== 'string' || password.length < 6)
      return res.status(400).json({ error: 'Mot de passe : 6 caractères minimum' });

    try {
      const hash = bcrypt.hashSync(password, 10);
      const info = await db.run(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
        [name.trim(), email.toLowerCase(), hash]
      );
      const user = { id: info.lastInsertRowid, name: name.trim(), email: email.toLowerCase() };
      res.status(201).json({ token: signToken(user.id), user });
    } catch (e) {
      if (isUniqueViolation(e)) return res.status(409).json({ error: 'Email déjà utilisé' });
      throw e;
    }
  }));

  r.post('/login', a(async (req, res) => {
    const { email, password } = req.body || {};
    const row =
      typeof email === 'string' && typeof password === 'string'
        ? await db.get('SELECT * FROM users WHERE email = ?', [email.toLowerCase()])
        : null;
    if (!row || !bcrypt.compareSync(password, row.password_hash))
      return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    res.json({ token: signToken(row.id), user: { id: row.id, name: row.name, email: row.email } });
  }));

  return r;
}
