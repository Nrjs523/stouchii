import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import transactionRoutes from './routes/transactions.js';
import budgetRoutes, { readBudgets } from './routes/budgets.js';
import goalRoutes, { readGoals } from './routes/goals.js';
import groupRoutes from './routes/groups.js';

export function createApp(db, { staticDir } = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes(db));
  app.use('/api/transactions', requireAuth, transactionRoutes(db));
  app.use('/api/budgets', requireAuth, budgetRoutes(db));
  app.use('/api/goals', requireAuth, goalRoutes(db));
  app.use('/api/groups', requireAuth, groupRoutes(db));

  // Tout l'état d'un coup : même forme que le StoreContext du front.
  app.get('/api/state', requireAuth, (req, res) => {
    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.userId);
    if (!user) return res.status(401).json({ error: 'Utilisateur introuvable' });
    const transactions = db
      .prepare('SELECT id, type, amount, category, date, note FROM transactions WHERE user_id = ? ORDER BY date DESC, id DESC')
      .all(req.userId);
    res.json({ user, transactions, budgets: readBudgets(db, req.userId), goals: readGoals(db, req.userId) });
  });

  // Production : le même serveur envoie aussi le front React compilé (un seul lien, pas de CORS).
  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir));
    // Toute adresse hors /api renvoie index.html (React Router prend le relais)
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
  }

  app.use((_req, res) => res.status(404).json({ error: 'Route introuvable' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide' });
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  });
  return app;
}
