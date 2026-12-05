// npm run seed : crée (ou complète) le compte de démo : demo@stouchi.tn / demo1234
import { openDb } from './db.js';
import { seedDemo } from './demo.js';

const done = seedDemo(openDb());
console.log(done.length ? `Seed : ${done.join(', ')}. (demo@stouchi.tn / demo1234)` : 'Compte démo déjà complet.');
