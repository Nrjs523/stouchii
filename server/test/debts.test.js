import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeBalances, simplifyDebts, splitEqual } from '../src/debts.js';

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test('splitEqual : la somme des parts est exacte (pas de millime perdu)', () => {
  const shares = splitEqual(100000, [1, 2, 3]);
  assert.deepEqual(shares, { 1: 33334, 2: 33333, 3: 33333 });
  assert.equal(sum(shares), 100000);
  assert.equal(sum(splitEqual(1, [1, 2, 3])), 1);
  assert.deepEqual(splitEqual(5000, [7]), { 7: 5000 });
});

test('computeBalances : un seul payeur', () => {
  // A paie 90 DT pour A, B, C
  const b = computeBalances([1, 2, 3], [{ paidBy: 1, amount: 90000 }],
    [1, 2, 3].map((m) => ({ memberId: m, share: 30000 })), []);
  assert.deepEqual(b, { 1: 60000, 2: -30000, 3: -30000 });
  assert.equal(sum(b), 0);
});

test('computeBalances : un remboursement remet à zéro', () => {
  const b = computeBalances([1, 2], [{ paidBy: 1, amount: 20000 }],
    [{ memberId: 1, share: 10000 }, { memberId: 2, share: 10000 }],
    [{ fromId: 2, toId: 1, amount: 10000 }]);
  assert.deepEqual(b, { 1: 0, 2: 0 });
});

test('simplifyDebts : A->B et B->C devient A->C (1 seul virement)', () => {
  // A doit 10 à B, B doit 10 à C => soldes : A=-10, B=0, C=+10
  assert.deepEqual(simplifyDebts({ 1: -10000, 2: 0, 3: 10000 }), [{ from: 1, to: 3, amount: 10000 }]);
});

test('simplifyDebts : cas à plusieurs personnes, total conservé', () => {
  const balances = { 1: 60000, 2: -45000, 3: 25000, 4: -40000 };
  const transfers = simplifyDebts(balances);
  assert.ok(transfers.length <= 3); // au plus (n - 1) virements
  const after = { ...balances };
  transfers.forEach((t) => { after[t.from] += t.amount; after[t.to] -= t.amount; });
  assert.deepEqual(Object.values(after), [0, 0, 0, 0]); // tout le monde est à zéro
  assert.deepEqual(simplifyDebts({ 1: 0, 2: 0 }), []);
});
