// Données de démo : compte demo@stouchi.tn / demo1234 (créé ou complété sans doublons).
import bcrypt from 'bcryptjs';
import { splitEqual } from './debts.js';

export function seedDemo(db) {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const d = (day) => `${ym}-${String(Math.min(day, now.getDate())).padStart(2, '0')}`;
  const done = [];

  let user = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@stouchi.tn');
  if (!user) {
    const id = Number(
      db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
        .run('Yassine', 'demo@stouchi.tn', bcrypt.hashSync('demo1234', 10)).lastInsertRowid
    );
    const txs = [
      ['income', 'Bourse', 300000, 1, 'Bourse du mois'],
      ['income', 'Famille', 150000, 2, "Flous men l'dar"],
      ['expense', 'Alimentation', 85000, 3, 'Courses Monoprix'],
      ['expense', 'Transport', 15000, 3, 'Carte bus mensuelle'],
      ['expense', 'Abonnement', 12000, 5, 'Netflix + internet'],
      ['expense', 'Café', 4500, 8, 'Café Le Zéphyr'],
      ['expense', 'Sortie', 35000, 10, 'Cinéma + resto'],
      ['expense', 'Alimentation', 22500, 12, 'Cafétéria'],
      ['expense', 'Café', 6000, 14, 'Café avec les amis'],
    ];
    const budgets = { Alimentation: 250000, Transport: 60000, Café: 60000, Abonnement: 40000, Sortie: 120000 };
    db.transaction(() => {
      const ins = db.prepare('INSERT INTO transactions (user_id, type, amount, category, date, note) VALUES (?, ?, ?, ?, ?, ?)');
      txs.forEach(([type, cat, amount, day, note]) => ins.run(id, type, amount, cat, d(day), note));
      const insB = db.prepare('INSERT INTO budgets (user_id, category, limit_amount) VALUES (?, ?, ?)');
      Object.entries(budgets).forEach(([c, l]) => insB.run(id, c, l));
    })();
    user = { id };
    done.push('compte démo créé');
  }

  if (!db.prepare('SELECT 1 FROM goals WHERE user_id = ?').get(user.id)) {
    const ins = db.prepare('INSERT INTO goals (user_id, name, target_amount, saved_amount) VALUES (?, ?, ?, ?)');
    [['Laptop neuf', 2000000, 650000], ['Voyage été', 600000, 240000]].forEach(([n, t, s]) => ins.run(user.id, n, t, s));
    done.push('objectifs ajoutés');
  }

  if (!db.prepare('SELECT 1 FROM groups WHERE owner_id = ?').get(user.id)) {
    db.transaction(() => {
      const gid = Number(db.prepare('INSERT INTO groups (owner_id, name) VALUES (?, ?)').run(user.id, 'Colocation Bardo').lastInsertRowid);
      const insM = db.prepare('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, ?)');
      const [me, amine, sarra] = [['Yassine', 1], ['Amine', 0], ['Sarra', 0]].map(([n, isMe]) => Number(insM.run(gid, n, isMe).lastInsertRowid));
      const insE = db.prepare('INSERT INTO shared_expenses (group_id, description, amount, paid_by, date) VALUES (?, ?, ?, ?, ?)');
      const insS = db.prepare('INSERT INTO expense_shares (expense_id, member_id, share) VALUES (?, ?, ?)');
      [['Loyer', 900000, amine, 1], ['Courses Carrefour', 86400, me, 6], ['Internet', 35000, sarra, 9]].forEach(([desc, amount, paidBy, day]) => {
        const eid = Number(insE.run(gid, desc, amount, paidBy, d(day)).lastInsertRowid);
        Object.entries(splitEqual(amount, [me, amine, sarra])).forEach(([m, s]) => insS.run(eid, Number(m), s));
      });
    })();
    done.push('groupe de colocation ajouté');
  }
  return done;
}
