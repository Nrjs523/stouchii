import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { seedDemo } from './demo.js';
import { JWT_SECRET, PORT, DB_URL } from './config.js';

if (JWT_SECRET === 'dev-secret-change-me') console.warn('⚠ JWT_SECRET par défaut : à changer en production.');
console.log(`Base : ${DB_URL.startsWith('libsql:') ? 'Turso' : 'fichier local'}`);

const db = await openDb();
// Crée le compte démo s'il n'existe pas (inoffensif si la base est déjà remplie).
if (process.env.SEED_DEMO === 'true') {
  const done = await seedDemo(db);
  console.log(done.length ? `Démo : ${done.join(', ')}` : 'Démo : compte déjà prêt');
}

const staticDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
createApp(db, { staticDir }).listen(PORT, () => console.log(`Stouchi : http://localhost:${PORT}`));
