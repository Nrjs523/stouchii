import { AlertTriangle } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import CategoryIcon from '../components/CategoryIcon.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { EXPENSE_CATEGORIES } from '../data/categories.js';
import { currentMonth, filterMonth, spentByCategory } from '../utils/budget.js';
import { toMillimes } from '../utils/money.js';

export default function Budgets() {
  const { state, dispatch } = useStore();
  const spent = spentByCategory(filterMonth(state.transactions, currentMonth()));
  const alerts = EXPENSE_CATEGORIES
    .filter((c) => (state.budgets[c] ?? 0) > 0 && (spent[c] || 0) / state.budgets[c] >= 0.9)
    .map((c) => ({ cat: c, pct: Math.round(((spent[c] || 0) / state.budgets[c]) * 100) }));

  return (
    <section className="space-y-4">
      <PageHeader title="Budgets mensuels" subtitle="Fixe une limite par catégorie : Stouchi t’alerte à 90 %." />

      {alerts.length > 0 && (
        <div role="alert" className="rounded-2xl bg-orange-50 ring-1 ring-orange-200 p-4 flex gap-3">
          <AlertTriangle className="text-warn shrink-0" size={20} aria-hidden="true" />
          <ul className="text-sm font-semibold space-y-0.5">
            {alerts.map((a) => (
              <li key={a.cat}>{a.cat} : {a.pct} % du budget utilisé{a.pct >= 100 ? ' (limite dépassée)' : ''}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {EXPENSE_CATEGORIES.map((cat) => {
          const limit = state.budgets[cat] ?? 0;
          return (
            <div key={cat} className="card space-y-4">
              {limit > 0 ? (
                <ProgressBar label={cat} spent={spent[cat] || 0} limit={limit} />
              ) : (
                <div className="flex items-center gap-3">
                  <CategoryIcon category={cat} size={36} />
                  <div>
                    <p className="font-semibold">{cat}</p>
                    <p className="text-sm text-muted">Aucune limite définie</p>
                  </div>
                </div>
              )}
              <label className="text-sm flex items-center gap-3">
                <span className="shrink-0">Limite (DT)</span>
                <input
                  className="input"
                  inputMode="decimal"
                  defaultValue={limit ? limit / 1000 : ''}
                  placeholder="0"
                  onBlur={(e) => dispatch({ type: 'SET_BUDGET', category: cat, limit: toMillimes(e.target.value || 0) })}
                />
              </label>
            </div>
          );
        })}
      </div>
    </section>
  );
}
