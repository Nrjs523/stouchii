import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

let server, base, db, dbFile;
before(async () => {
  // Fichier temporaire : on ne touche JAMAIS à la vraie base (Turso), même si un .env existe.
  dbFile = path.join(os.tmpdir(), `stouchi-test-${process.pid}-${Date.now()}.db`);
  db = await openDb(`file:${dbFile}`, null);
  await new Promise((ok) => {
    server = createApp(db).listen(0, () => { base = `http://localhost:${server.address().port}/api`; ok(); });
  });
});
after(() => {
  server.closeAllConnections?.();
  server.close();
  db.close();
   // Nettoyage « au mieux » : sous Windows le fichier peut rester verrouillé un instant (EPERM), ce n'est pas grave.
  for (const s of ['', '-wal', '-shm', '-journal']) {
    try { fs.rmSync(dbFile + s, { force: true }); } catch { /* fichier temporaire, effacé plus tard par l'OS */ }
  }
});

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
};
const register = (email) => call('POST', '/auth/register', { name: 'Test', email, password: 'secret1' });
const tx = { type: 'expense', amount: 12500, category: 'Café', date: '2026-11-10', note: 'test' };

test('inscription, doublon, connexion', async () => {
  const a = await register('a@test.tn');
  assert.equal(a.status, 201);
  assert.ok(a.data.token);
  assert.equal((await register('a@test.tn')).status, 409);
  assert.equal((await call('POST', '/auth/login', { email: 'a@test.tn', password: 'faux' })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'a@test.tn', password: 'secret1' })).status, 200);
  assert.equal((await call('POST', '/auth/register', { name: 'x', email: 'bad', password: 'secret1' })).status, 400);
});

test('routes protégées sans token', async () => {
  assert.equal((await call('GET', '/transactions')).status, 401);
  assert.equal((await call('GET', '/transactions', null, 'faux')).status, 401);
});

test('CRUD transactions + validation', async () => {
  const { token } = (await register('b@test.tn')).data;
  const created = await call('POST', '/transactions', tx, token);
  assert.equal(created.status, 201);
  assert.equal((await call('POST', '/transactions', { ...tx, amount: 12.5 }, token)).status, 400); // float refusé
  assert.equal((await call('POST', '/transactions', { ...tx, type: 'autre' }, token)).status, 400);
  assert.equal((await call('POST', '/transactions', { ...tx, date: '10/11/2026' }, token)).status, 400);

  const id = created.data.id;
  assert.equal((await call('PUT', `/transactions/${id}`, { ...tx, amount: 9000 }, token)).data.amount, 9000);
  const list = await call('GET', '/transactions?month=2026-11&type=expense', null, token);
  assert.equal(list.data.length, 1);
  assert.equal((await call('DELETE', `/transactions/${id}`, null, token)).status, 204);
  assert.equal((await call('DELETE', `/transactions/${id}`, null, token)).status, 404);
});

test("un utilisateur ne voit pas les données d'un autre", async () => {
  const a = (await register('c@test.tn')).data.token;
  const b = (await register('d@test.tn')).data.token;
  const id = (await call('POST', '/transactions', tx, a)).data.id;
  assert.equal((await call('GET', '/transactions', null, b)).data.length, 0);
  assert.equal((await call('PUT', `/transactions/${id}`, tx, b)).status, 404);
  assert.equal((await call('DELETE', `/transactions/${id}`, null, b)).status, 404);
});

test('budgets et /state', async () => {
  const { token } = (await register('e@test.tn')).data;
  assert.equal((await call('PUT', '/budgets/Café', { limit: 60000 }, token)).status, 200);
  await call('PUT', '/budgets/Café', { limit: 70000 }, token); // mise à jour
  assert.equal((await call('PUT', '/budgets/Café', { limit: -5 }, token)).status, 400);
  await call('POST', '/transactions', tx, token);
  const state = (await call('GET', '/state', null, token)).data;
  assert.deepEqual(state.budgets, { Café: 70000 });
  assert.equal(state.transactions.length, 1);
  assert.equal(state.user.email, 'e@test.tn');
});

test("objectifs d'épargne : CRUD, dépôt, isolation", async () => {
  const a = (await register('f@test.tn')).data.token;
  const b = (await register('g@test.tn')).data.token;
  const created = await call('POST', '/goals', { name: 'Laptop', target: 2000000 }, a);
  assert.equal(created.status, 201);
  assert.equal(created.data.saved, 0);
  assert.equal((await call('POST', '/goals', { name: '', target: 100 }, a)).status, 400);
  assert.equal((await call('POST', '/goals', { name: 'X', target: 10.5 }, a)).status, 400);

  const id = created.data.id;
  await call('POST', `/goals/${id}/deposit`, { amount: 50000 }, a);
  const dep = await call('POST', `/goals/${id}/deposit`, { amount: 25000 }, a);
  assert.equal(dep.data.saved, 75000);
  assert.equal((await call('POST', `/goals/${id}/deposit`, { amount: -5 }, a)).status, 400);

  assert.equal((await call('POST', `/goals/${id}/deposit`, { amount: 1000 }, b)).status, 404);
  assert.equal((await call('DELETE', `/goals/${id}`, null, b)).status, 404);

  assert.equal((await call('GET', '/state', null, a)).data.goals.length, 1);
  assert.equal((await call('DELETE', `/goals/${id}`, null, a)).status, 204);
  assert.equal((await call('GET', '/goals', null, a)).data.length, 0);
});

test('Split : groupe, dépense, balances, remboursement, validation, isolation', async () => {
  const a = (await register('h@test.tn')).data.token;
  const b = (await register('i@test.tn')).data.token;

  const g = await call('POST', '/groups', { name: 'Coloc', members: ['Amine', 'Sarra'] }, a);
  assert.equal(g.status, 201);
  assert.equal(g.data.members.length, 3);
  assert.equal(g.data.members[0].isMe, true);
  const gid = g.data.id;
  const [me, amine, sarra] = g.data.members.map((m) => m.id);

  const exp = { description: 'Loyer', amount: 900000, paidBy: amine, participants: [me, amine, sarra], date: '2026-11-01' };
  const e = await call('POST', `/groups/${gid}/expenses`, exp, a);
  assert.equal(e.status, 201);
  assert.deepEqual(e.data.balances, { [me]: -300000, [amine]: 600000, [sarra]: -300000 });
  assert.equal(e.data.transfers.length, 2);

  // validation
  assert.equal((await call('POST', `/groups/${gid}/expenses`, { ...exp, amount: 12.5 }, a)).status, 400);
  assert.equal((await call('POST', `/groups/${gid}/expenses`, { ...exp, participants: [] }, a)).status, 400);
  assert.equal((await call('POST', `/groups/${gid}/expenses`, { ...exp, paidBy: 99999 }, a)).status, 400);
  assert.equal((await call('POST', `/groups/${gid}/settlements`, { from: me, to: me, amount: 1000 }, a)).status, 400);

  // remboursement : je paie Amine
  const s = await call('POST', `/groups/${gid}/settlements`, { from: me, to: amine, amount: 300000 }, a);
  assert.equal(s.data.balances[me], 0);
  assert.equal(s.data.transfers.length, 1);

  // liste avec mon solde
  const list = await call('GET', '/groups', null, a);
  assert.equal(list.data[0].myBalance, 0);

  // un autre utilisateur n'a aucun accès
  assert.equal((await call('GET', `/groups/${gid}`, null, b)).status, 404);
  assert.equal((await call('POST', `/groups/${gid}/expenses`, exp, b)).status, 404);
  assert.equal((await call('DELETE', `/groups/${gid}`, null, b)).status, 404);

  // suppression d'une dépense : les soldes sont recalculés
  const del = await call('DELETE', `/groups/${gid}/expenses/${e.data.expenses[0].id}`, null, a);
  assert.equal(del.data.expenses.length, 0);
  assert.equal((await call('DELETE', `/groups/${gid}`, null, a)).status, 204);
});
