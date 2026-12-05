import { Router } from 'express';
import { computeBalances, simplifyDebts, splitEqual } from '../debts.js';
import { isValidDate } from '../validate.js';

const isAmount = (n) => Number.isInteger(n) && n > 0 && n <= 1e12;
const cleanName = (s) => (typeof s === 'string' && s.trim() && s.trim().length <= 30 ? s.trim() : null);

// Construit tout ce que le front doit afficher pour un groupe (ou null s'il n'appartient pas à l'utilisateur).
export function loadGroup(db, groupId, userId) {
  const group = db.prepare('SELECT id, name FROM groups WHERE id = ? AND owner_id = ?').get(groupId, userId);
  if (!group) return null;

  const members = db
    .prepare('SELECT id, name, is_me FROM group_members WHERE group_id = ? ORDER BY id')
    .all(group.id)
    .map((m) => ({ id: m.id, name: m.name, isMe: m.is_me === 1 }));

  const shareRows = db
    .prepare(`SELECT s.expense_id, s.member_id, s.share FROM expense_shares s
              JOIN shared_expenses e ON e.id = s.expense_id WHERE e.group_id = ?`)
    .all(group.id)
    .map((s) => ({ expenseId: s.expense_id, memberId: s.member_id, share: s.share }));

  const expenses = db
    .prepare('SELECT id, description, amount, paid_by, date FROM shared_expenses WHERE group_id = ? ORDER BY date DESC, id DESC')
    .all(group.id)
    .map((e) => ({
      id: e.id, description: e.description, amount: e.amount, paidBy: e.paid_by, date: e.date,
      shares: shareRows.filter((s) => s.expenseId === e.id).map((s) => ({ memberId: s.memberId, share: s.share })),
    }));

  const settlements = db
    .prepare('SELECT id, from_member, to_member, amount, date FROM settlements WHERE group_id = ? ORDER BY date DESC, id DESC')
    .all(group.id)
    .map((s) => ({ id: s.id, fromId: s.from_member, toId: s.to_member, amount: s.amount, date: s.date }));

  const balances = computeBalances(members.map((m) => m.id), expenses, shareRows, settlements);
  return { ...group, members, expenses, settlements, balances, transfers: simplifyDebts(balances) };
}

export default function groupRoutes(db) {
  const r = Router();
  const today = () => new Date().toISOString().slice(0, 10);
  const owned = (req) => db.prepare('SELECT id FROM groups WHERE id = ? AND owner_id = ?').get(req.params.id, req.userId);
  const sendGroup = (req, res, status = 200) => res.status(status).json(loadGroup(db, req.params.id, req.userId));

  // Liste des groupes avec MON solde dans chacun
  r.get('/', (req, res) => {
    const rows = db.prepare('SELECT id FROM groups WHERE owner_id = ? ORDER BY id DESC').all(req.userId);
    res.json(rows.map(({ id }) => {
      const g = loadGroup(db, id, req.userId);
      const me = g.members.find((m) => m.isMe);
      return { id: g.id, name: g.name, memberCount: g.members.length, myBalance: g.balances[me.id] };
    }));
  });

  r.post('/', (req, res) => {
    const name = cleanName(req.body?.name);
    const others = Array.isArray(req.body?.members) ? req.body.members : [];
    if (!name) return res.status(400).json({ error: 'Nom du groupe invalide (30 caractères max)' });
    if (others.length > 15 || !others.every((n) => cleanName(n))) return res.status(400).json({ error: 'Noms des membres invalides' });

    const me = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId);
    const id = db.transaction(() => {
      const gid = Number(db.prepare('INSERT INTO groups (owner_id, name) VALUES (?, ?)').run(req.userId, name).lastInsertRowid);
      const ins = db.prepare('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, ?)');
      ins.run(gid, me.name, 1);
      others.forEach((n) => ins.run(gid, cleanName(n), 0));
      return gid;
    })();
    res.status(201).json(loadGroup(db, id, req.userId));
  });

  r.get('/:id', (req, res) => {
    const g = loadGroup(db, req.params.id, req.userId);
    return g ? res.json(g) : res.status(404).json({ error: 'Groupe introuvable' });
  });

  r.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM groups WHERE id = ? AND owner_id = ?').run(req.params.id, req.userId);
    if (info.changes === 0) return res.status(404).json({ error: 'Groupe introuvable' });
    res.status(204).end();
  });

  r.post('/:id/members', (req, res) => {
    if (!owned(req)) return res.status(404).json({ error: 'Groupe introuvable' });
    const name = cleanName(req.body?.name);
    if (!name) return res.status(400).json({ error: 'Nom invalide (30 caractères max)' });
    db.prepare('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, 0)').run(req.params.id, name);
    sendGroup(req, res, 201);
  });

  // Dépense partagée : { description, amount, paidBy, participants: [memberId...], date? }
  r.post('/:id/expenses', (req, res) => {
    if (!owned(req)) return res.status(404).json({ error: 'Groupe introuvable' });
    const { amount, paidBy, participants, date = today() } = req.body || {};
    const description = cleanName(req.body?.description);
    if (!description) return res.status(400).json({ error: 'Description invalide (30 caractères max)' });
    if (!isAmount(amount)) return res.status(400).json({ error: 'amount doit être un entier positif en millimes' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'date invalide (YYYY-MM-DD)' });

    const ids = new Set(db.prepare('SELECT id FROM group_members WHERE group_id = ?').all(req.params.id).map((m) => m.id));
    if (!ids.has(paidBy)) return res.status(400).json({ error: "paidBy n'est pas un membre du groupe" });
    if (!Array.isArray(participants) || participants.length === 0 || new Set(participants).size !== participants.length || !participants.every((p) => ids.has(p)))
      return res.status(400).json({ error: 'participants invalides' });

    const shares = splitEqual(amount, participants);
    db.transaction(() => {
      const eid = Number(
        db.prepare('INSERT INTO shared_expenses (group_id, description, amount, paid_by, date) VALUES (?, ?, ?, ?, ?)')
          .run(req.params.id, description, amount, paidBy, date).lastInsertRowid
      );
      const ins = db.prepare('INSERT INTO expense_shares (expense_id, member_id, share) VALUES (?, ?, ?)');
      participants.forEach((p) => ins.run(eid, p, shares[p]));
    })();
    sendGroup(req, res, 201);
  });

  r.delete('/:id/expenses/:eid', (req, res) => {
    if (!owned(req)) return res.status(404).json({ error: 'Groupe introuvable' });
    const info = db.prepare('DELETE FROM shared_expenses WHERE id = ? AND group_id = ?').run(req.params.eid, req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Dépense introuvable' });
    sendGroup(req, res);
  });

  // Remboursement : { from, to, amount, date? }
  r.post('/:id/settlements', (req, res) => {
    if (!owned(req)) return res.status(404).json({ error: 'Groupe introuvable' });
    const { from, to, amount, date = today() } = req.body || {};
    if (!isAmount(amount)) return res.status(400).json({ error: 'amount doit être un entier positif en millimes' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'date invalide (YYYY-MM-DD)' });
    const ids = new Set(db.prepare('SELECT id FROM group_members WHERE group_id = ?').all(req.params.id).map((m) => m.id));
    if (!ids.has(from) || !ids.has(to) || from === to) return res.status(400).json({ error: 'from / to invalides' });
    db.prepare('INSERT INTO settlements (group_id, from_member, to_member, amount, date) VALUES (?, ?, ?, ?, ?)')
      .run(req.params.id, from, to, amount, date);
    sendGroup(req, res, 201);
  });

  r.delete('/:id/settlements/:sid', (req, res) => {
    if (!owned(req)) return res.status(404).json({ error: 'Groupe introuvable' });
    const info = db.prepare('DELETE FROM settlements WHERE id = ? AND group_id = ?').run(req.params.sid, req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Remboursement introuvable' });
    sendGroup(req, res);
  });

  return r;
}
