import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { seedDemo } from './demo.js';
import { JWT_SECRET, PORT } from './config.js';

if (JWT_SECRET === 'dev-secret-change-me') console.warn('⚠ JWT_SECRET par défaut : à changer en production.');

const db = openDb();
// Hébergement gratuit : le disque est effacé à chaque redémarrage, donc on recrée le compte démo.
if (process.env.SEED_DEMO === 'true') {
  const done = seedDemo(db);
  console.log(done.length ? `Démo : ${done.join(', ')}` : 'Démo : compte déjà prêt');
}

const staticDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
createApp(db, { staticDir }).listen(PORT, () => console.log(`Stouchi : http://localhost:${PORT}`));
