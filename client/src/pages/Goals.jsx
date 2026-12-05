import { useState } from 'react';
import { PiggyBank, Plus, Target, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { goalEta } from '../utils/budget.js';
import { formatDT, toMillimes } from '../utils/money.js';

function GoalCard({ goal, txs, dispatch }) {
  const [amount, setAmount] = useState('');
  const pct = Math.min(100, Math.round((goal.saved / goal.target) * 100));
  const eta = goalEta(goal, txs);

  const deposit = (e) => {
    e.preventDefault();
    const m = toMillimes(amount);
    if (!m || m <= 0) return;
    dispatch({ type: 'DEPOSIT_GOAL', id: goal.id, amount: m });
    setAmount('');
  };

  return (
    <div className="card space-y-3">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-lime/50 text-forest grid place-items-center shrink-0" aria-hidden="true"><PiggyBank size={20} /></span>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-lg leading-tight">{goal.name}</h3>
          <p className="text-sm text-muted">{formatDT(goal.saved)} / {formatDT(goal.target)}</p>
        </div>
        <span className="font-display font-bold text-2xl text-forest">{pct} %</span>
      </div>

      <div className="h-2.5 rounded-full bg-gray-200" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label={`${goal.name} : ${pct} %`}>
        <div className="h-2.5 rounded-full bg-brand" style={{ width: `${pct}%` }} />
      </div>

      <p className="text-sm text-muted">
        {eta?.done && 'Objectif atteint, bravo !'}
        {eta && !eta.done && `Estimation : atteint vers ${eta.date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} (${eta.months} mois), selon ton épargne mensuelle moyenne.`}
        {!eta && 'Estimation indisponible : tes dépenses dépassent tes revenus en moyenne.'}
      </p>

      <form onSubmit={deposit} className="flex gap-2">
        <input className="input" inputMode="decimal" placeholder="Montant (DT)" aria-label={`Montant à ajouter à ${goal.name}`} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button className="btn-primary shrink-0"><Plus size={16} aria-hidden="true" /> Ajouter</button>
      </form>

      <button
        onClick={() => window.confirm(`Supprimer l’objectif « ${goal.name} » ?`) && dispatch({ type: 'DELETE_GOAL', id: goal.id })}
        className="text-sm font-semibold text-warn inline-flex items-center gap-1.5 min-h-11"
      >
        <Trash2 size={15} aria-hidden="true" /> Supprimer l’objectif
      </button>
    </div>
  );
}

export default function Goals() {
  const { state, dispatch } = useStore();
  const [form, setForm] = useState({ name: '', target: '' });
  const [error, setError] = useState('');

  const create = (e) => {
    e.preventDefault();
    const target = toMillimes(form.target);
    if (!form.name.trim()) return setError('Donne un nom à ton objectif.');
    if (!target || target <= 0) return setError('Entre un montant cible valide (> 0).');
    setError('');
    dispatch({ type: 'ADD_GOAL', goal: { name: form.name.trim(), target } });
    setForm({ name: '', target: '' });
  };

  return (
    <section className="space-y-4">
      <PageHeader title="Objectifs d’épargne" subtitle="Un laptop, un voyage : mets de côté, Stouchi estime la date." />

      <form onSubmit={create} className="card space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm">Nom
            <input className="input" placeholder="Laptop neuf" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="text-sm">Montant cible (DT)
            <input className="input" inputMode="decimal" placeholder="2000" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
          </label>
        </div>
        {error && <p className="text-sm text-warn" role="alert">{error}</p>}
        <button className="btn-primary"><Plus size={18} aria-hidden="true" /> Nouvel objectif</button>
      </form>

      {state.goals.length === 0 ? (
        <EmptyState icon={Target} title="Aucun objectif" hint="Crée ton premier objectif d’épargne ci-dessus." />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {state.goals.map((g) => <GoalCard key={g.id} goal={g} txs={state.transactions} dispatch={dispatch} />)}
        </div>
      )}
    </section>
  );
}
