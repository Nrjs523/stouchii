import { Router } from 'express';
import { computeBalances, simplifyDebts, splitEqual } from '../debts.js';
import { isValidDate } from '../validate.js';
import { a } from '../middleware/asyncHandler.js';

const isAmount = (n) => Number.isInteger(n) && n > 0 && n <= 1e12;
const cleanName = (s) => (typeof s === 'string' && s.trim() && s.trim().length <= 30 ? s.trim() : null);

// Construit tout ce que le front doit afficher pour un groupe (ou null s'il n'appartient pas à l'utilisateur).
export async function loadGroup(db, groupId, userId) {
  const group = await db.get('SELECT id, name FROM groups WHERE id = ? AND owner_id = ?', [groupId, userId]);
  if (!group) return null;

  const [memberRows, shareRaw, expenseRows, settlementRows] = await Promise.all([
    db.all('SELECT id, name, is_me FROM group_members WHERE group_id = ? ORDER BY id', [group.id]),
    db.all(
      `SELECT s.expense_id, s.member_id, s.share FROM expense_shares s
       JOIN shared_expenses e ON e.id = s.expense_id WHERE e.group_id = ?`,
      [group.id]
    ),
    db.all('SELECT id, description, amount, paid_by, date FROM shared_expenses WHERE group_id = ? ORDER BY date DESC, id DESC', [group.id]),
    db.all('SELECT id, from_member, to_member, amount, date FROM settlements WHERE group_id = ? ORDER BY date DESC, id DESC', [group.id]),
  ]);

  const members = memberRows.map((m) => ({ id: m.id, name: m.name, isMe: m.is_me === 1 }));
  const shareRows = shareRaw.map((s) => ({ expenseId: s.expense_id, memberId: s.member_id, share: s.share }));
  const expenses = expenseRows.map((e) => ({
    id: e.id, description: e.description, amount: e.amount, paidBy: e.paid_by, date: e.date,
    shares: shareRows.filter((s) => s.expenseId === e.id).map((s) => ({ memberId: s.memberId, share: s.share })),
  }));
  const settlements = settlementRows.map((s) => ({ id: s.id, fromId: s.from_member, toId: s.to_member, amount: s.amount, date: s.date }));

  const balances = computeBalances(members.map((m) => m.id), expenses, shareRows, settlements);
  return { ...group, members, expenses, settlements, balances, transfers: simplifyDebts(balances) };
}

export default function groupRoutes(db) {
  const r = Router();
  const today = () => new Date().toISOString().slice(0, 10);
  const owned = (req) => db.get('SELECT id FROM groups WHERE id = ? AND owner_id = ?', [req.params.id, req.userId]);
  const sendGroup = async (req, res, status = 200) => res.status(status).json(await loadGroup(db, req.params.id, req.userId));
  const memberIds = async (groupId) => new Set((await db.all('SELECT id FROM group_members WHERE group_id = ?', [groupId])).map((m) => m.id));

  // Liste des groupes avec MON solde dans chacun
  r.get('/', a(async (req, res) => {
    const rows = await db.all('SELECT id FROM groups WHERE owner_id = ? ORDER BY id DESC', [req.userId]);
    const groups = await Promise.all(rows.map(({ id }) => loadGroup(db, id, req.userId)));
    res.json(groups.map((g) => {
      const me = g.members.find((m) => m.isMe);
      return { id: g.id, name: g.name, memberCount: g.members.length, myBalance: g.balances[me.id] };
    }));
  }));

  r.post('/', a(async (req, res) => {
    const name = cleanName(req.body?.name);
    const others = Array.isArray(req.body?.members) ? req.body.members : [];
    if (!name) return res.status(400).json({ error: 'Nom du groupe invalide (30 caractères max)' });
    if (others.length > 15 || !others.every((n) => cleanName(n))) return res.status(400).json({ error: 'Noms des membres invalides' });

    const me = await db.get('SELECT name FROM users WHERE id = ?', [req.userId]);
    const id = await db.transaction(async (tx) => {
      const { lastInsertRowid: gid } = await tx.run('INSERT INTO groups (owner_id, name) VALUES (?, ?)', [req.userId, name]);
      await tx.run('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, ?)', [gid, me.name, 1]);
      for (const n of others) await tx.run('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, ?)', [gid, cleanName(n), 0]);
      return gid;
    });
    res.status(201).json(await loadGroup(db, id, req.userId));
  }));

  r.get('/:id', a(async (req, res) => {
    const g = await loadGroup(db, req.params.id, req.userId);
    return g ? res.json(g) : res.status(404).json({ error: 'Groupe introuvable' });
  }));

  r.delete('/:id', a(async (req, res) => {
    const info = await db.run('DELETE FROM groups WHERE id = ? AND owner_id = ?', [req.params.id, req.userId]);
    if (info.changes === 0) return res.status(404).json({ error: 'Groupe introuvable' });
    res.status(204).end();
  }));

  r.post('/:id/members', a(async (req, res) => {
    if (!(await owned(req))) return res.status(404).json({ error: 'Groupe introuvable' });
    const name = cleanName(req.body?.name);
    if (!name) return res.status(400).json({ error: 'Nom invalide (30 caractères max)' });
    await db.run('INSERT INTO group_members (group_id, name, is_me) VALUES (?, ?, 0)', [req.params.id, name]);
    await sendGroup(req, res, 201);
  }));

  // Dépense partagée : { description, amount, paidBy, participants: [memberId...], date? }
  r.post('/:id/expenses', a(async (req, res) => {
    if (!(await owned(req))) return res.status(404).json({ error: 'Groupe introuvable' });
    const { amount, paidBy, participants, date = today() } = req.body || {};
    const description = cleanName(req.body?.description);
    if (!description) return res.status(400).json({ error: 'Description invalide (30 caractères max)' });
    if (!isAmount(amount)) return res.status(400).json({ error: 'amount doit être un entier positif en millimes' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'date invalide (YYYY-MM-DD)' });

    const ids = await memberIds(req.params.id);
    if (!ids.has(paidBy)) return res.status(400).json({ error: "paidBy n'est pas un membre du groupe" });
    if (!Array.isArray(participants) || participants.length === 0 || new Set(participants).size !== participants.length || !participants.every((p) => ids.has(p)))
      return res.status(400).json({ error: 'participants invalides' });

    const shares = splitEqual(amount, participants);
    await db.transaction(async (tx) => {
      const { lastInsertRowid: eid } = await tx.run(
        'INSERT INTO shared_expenses (group_id, description, amount, paid_by, date) VALUES (?, ?, ?, ?, ?)',
        [req.params.id, description, amount, paidBy, date]
      );
      for (const p of participants) await tx.run('INSERT INTO expense_shares (expense_id, member_id, share) VALUES (?, ?, ?)', [eid, p, shares[p]]);
    });
    await sendGroup(req, res, 201);
  }));

  r.delete('/:id/expenses/:eid', a(async (req, res) => {
    if (!(await owned(req))) return res.status(404).json({ error: 'Groupe introuvable' });
    const info = await db.run('DELETE FROM shared_expenses WHERE id = ? AND group_id = ?', [req.params.eid, req.params.id]);
    if (info.changes === 0) return res.status(404).json({ error: 'Dépense introuvable' });
    await sendGroup(req, res);
  }));

  // Remboursement : { from, to, amount, date? }
  r.post('/:id/settlements', a(async (req, res) => {
    if (!(await owned(req))) return res.status(404).json({ error: 'Groupe introuvable' });
    const { from, to, amount, date = today() } = req.body || {};
    if (!isAmount(amount)) return res.status(400).json({ error: 'amount doit être un entier positif en millimes' });
    if (!isValidDate(date)) return res.status(400).json({ error: 'date invalide (YYYY-MM-DD)' });
    const ids = await memberIds(req.params.id);
    if (!ids.has(from) || !ids.has(to) || from === to) return res.status(400).json({ error: 'from / to invalides' });
    await db.run(
      'INSERT INTO settlements (group_id, from_member, to_member, amount, date) VALUES (?, ?, ?, ?, ?)',
      [req.params.id, from, to, amount, date]
    );
    await sendGroup(req, res, 201);
  }));

  r.delete('/:id/settlements/:sid', a(async (req, res) => {
    if (!(await owned(req))) return res.status(404).json({ error: 'Groupe introuvable' });
    const info = await db.run('DELETE FROM settlements WHERE id = ? AND group_id = ?', [req.params.sid, req.params.id]);
    if (info.changes === 0) return res.status(404).json({ error: 'Remboursement introuvable' });
    await sendGroup(req, res);
  }));

  return r;
}
