import { useState } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories.js';
import { toMillimes } from '../utils/money.js';

export default function TransactionForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    type: initial?.type ?? 'expense',
    amount: initial ? String(initial.amount / 1000) : '',
    category: initial?.category ?? EXPENSE_CATEGORIES[0],
    date: initial?.date ?? new Date().toISOString().slice(0, 10),
    note: initial?.note ?? '',
  });
  const [error, setError] = useState('');
  const cats = form.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const changeType = (e) => {
    const type = e.target.value;
    setForm({ ...form, type, category: (type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES)[0] });
  };

  const submit = (e) => {
    e.preventDefault();
    const amount = toMillimes(form.amount);
    if (!amount || amount <= 0) return setError('Entre un montant valide (> 0).');
    onSubmit({ ...initial, ...form, amount });
  };

  const input = 'input';
  return (
    <form onSubmit={submit} className="card space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">Type
          <select className={input} value={form.type} onChange={changeType}>
            <option value="expense">Dépense</option>
            <option value="income">Revenu</option>
          </select>
        </label>
        <label className="text-sm">Montant (DT)
          <input className={input} inputMode="decimal" placeholder="12,500" value={form.amount} onChange={set('amount')} />
        </label>
        <label className="text-sm">Catégorie
          <select className={input} value={form.category} onChange={set('category')}>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-sm">Date
          <input type="date" className={input} value={form.date} onChange={set('date')} />
        </label>
      </div>
      <label className="text-sm block">Note
        <input className={input} value={form.note} onChange={set('note')} />
      </label>
      {error && <p className="text-sm text-warn" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary">Enregistrer</button>
        <button type="button" onClick={onCancel} className="btn-secondary">Annuler</button>
      </div>
    </form>
  );
}
