// Données de démo : compte demo@stouchi.tn / demo1234 (créé ou complété sans doublons).
import bcrypt from 'bcryptjs';
import { splitEqual } from './debts.js';

export async function seedDemo(db) {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const d = (day) => `${ym}-${String(Math.min(day, now.getDate())).padStart(2, '0')}`;
  const done = [];

  let user = await db.get('SELECT id FROM users WHERE email = ?', ['demo@stouchi.tn']);
  let created = false;
  if (!user) {
    const budgets = { Alimentation: 250000, Transport: 60000, Café: 60000, Abonnement: 40000, Sortie: 120000 };
    const id = await db.transaction(async (tx) => {
      const { lastInsertRowid: uid } = await tx.run(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
        ['Yassine', 'demo@stouchi.tn', bcrypt.hashSync('demo1234', 10)]
      );
      for (const [c, l] of Object.entries(budgets))
        await tx.run('INSERT INTO budgets (user_id, category, limit_amount) VALUES (?, ?, ?)', [uid, c, l]);
      return uid;
    });
    user = { id };
    created = true;
    done.push('compte démo créé');
  }

  // Répare les opérations démo mal enregistrées (montant et catégorie inversés dans l'ancienne version).
  const bad = await db.run("DELETE FROM transactions WHERE user_id = ? AND typeof(amount) <> 'integer'", [user.id]);
  if (bad.changes > 0) done.push('opérations démo réparées');

  if (created || bad.changes > 0) {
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
    await db.transaction(async (tx) => {
      for (const [type, cat, amount, day, note] of txs)
        await tx.run(
          'INSERT INTO transactions (user_id, type, amount, category, date, note) VALUES (?, ?, ?, ?, ?, ?)',
          [user.id, type, amount, cat, d(day), note]
        );
    });
  }

  if (!(await db.get('SELECT 1 AS x FROM goals WHERE user_id = ?', [user.id]))) {
    await db.transaction(async (tx) => {
      for (const [n, t, s] of [['Laptop neuf', 2000000, 650000], ['Voyage été', 600000, 240000]])
        await tx.run('INSERT INTO goals (user_id, name, target_amount, saved_amount) VALUES (?, ?, ?, ?)', [user.id, n, t, s]);
    });
    done.push('objectifs ajoutés');
  }

  if (!(await db.get('SELECT 1 AS x FROM groups WHERE owner_id = ?', [user.id]))) {
    await db.transaction(async (tx) => {
      const { lastInsertRowid: gid } = await tx.run('INSERT INTO groups (owner_id, name) VALUES (?, ?)', [user.id, 'Colocation Bardo']);
      const ids = [];
      for (const [n, isMe] of [['Yassine', 1], ['Amine', 0], ['Sarra', 0]])
        ids.push((await tx.run('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, ?)', [gid, n, isMe])).lastInsertRowid);
      const [me, amine, sarra] = ids;
      for (const [desc, amount, paidBy, day] of [['Loyer', 900000, amine, 1], ['Courses Carrefour', 86400, me, 6], ['Internet', 35000, sarra, 9]]) {
        const { lastInsertRowid: eid } = await tx.run(
          'INSERT INTO shared_expenses (group_id, description, amount, paid_by, date) VALUES (?, ?, ?, ?, ?)',
          [gid, desc, amount, paidBy, d(day)]
        );
        for (const [m, s] of Object.entries(splitEqual(amount, [me, amine, sarra])))
          await tx.run('INSERT INTO expense_shares (expense_id, member_id, share) VALUES (?, ?, ?)', [eid, Number(m), s]);
      }
    });
    done.push('groupe de colocation ajouté');
  }
  return done;
}