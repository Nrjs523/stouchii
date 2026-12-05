import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import TransactionForm from '../components/TransactionForm.jsx';
import CategoryIcon from '../components/CategoryIcon.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { formatDT } from '../utils/money.js';

const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export default function Transactions() {
  const { state, dispatch } = useStore();
  const location = useLocation();
  const [filter, setFilter] = useState('all');
  // Le bouton « Ajouter » du tableau de bord ouvre directement le formulaire
  const [editing, setEditing] = useState(location.state?.add ? 'new' : null); // null | 'new' | transaction

  const list = state.transactions
    .filter((t) => filter === 'all' || t.type === filter)
    .sort((a, b) => b.date.localeCompare(a.date));

  const save = (tx) => {
    dispatch({ type: tx.id ? 'UPDATE' : 'ADD', tx });
    setEditing(null);
  };

  return (
    <section className="space-y-4">
      <PageHeader
        title="Opérations"
        subtitle={`${state.transactions.length} au total`}
        action={<button onClick={() => setEditing('new')} className="btn-primary"><Plus size={18} aria-hidden="true" /> Ajouter</button>}
      />

      {editing && (
        <TransactionForm initial={editing === 'new' ? null : editing} onSubmit={save} onCancel={() => setEditing(null)} />
      )}

      <div className="flex gap-2 flex-wrap">
        {[['all', 'Tout'], ['expense', 'Dépenses'], ['income', 'Revenus']].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`chip ${filter === v ? 'bg-forest text-white' : 'bg-white ring-1 ring-black/10'}`}>
            {l}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState icon={ReceiptText} title="Aucune opération" hint="Ajoute ta première dépense ou ta bourse pour commencer." />
      ) : (
        <ul className="space-y-2">
          {list.map((t) => (
            <li key={t.id} className="card p-3 flex flex-wrap sm:flex-nowrap items-center gap-3">
              <CategoryIcon category={t.category} />
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{t.category}</p>
                <p className="text-sm text-muted truncate">{day(t.date)}{t.note ? ` · ${t.note}` : ''}</p>
              </div>
              <span className={`font-bold whitespace-nowrap ${t.type === 'income' ? 'text-brand' : ''}`}>
                {t.type === 'income' ? '+' : '-'} {formatDT(t.amount)}
              </span>
              <div className="flex gap-2 w-full justify-end sm:w-auto">
                <button onClick={() => setEditing(t)} className="btn-secondary px-3" aria-label={`Modifier ${t.category}`}><Pencil size={16} /></button>
                <button
                  onClick={() => window.confirm('Supprimer cette opération ?') && dispatch({ type: 'DELETE', id: t.id })}
                  className="btn-danger px-3"
                  aria-label={`Supprimer ${t.category}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
