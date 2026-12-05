import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, PiggyBank, Plus, ReceiptText, TrendingUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';
import CategoryIcon from '../components/CategoryIcon.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { balance, currentMonth, filterMonth, predictZeroDay, spentByCategory, total } from '../utils/budget.js';
import { formatDT } from '../utils/money.js';

const MiniStat = ({ icon: Icon, label, value }) => (
  <div className="rounded-2xl bg-white/10 p-3">
    <div className="flex items-center gap-1.5 text-white/70 text-xs"><Icon size={14} aria-hidden="true" /> {label}</div>
    <p className="font-semibold text-xs sm:text-lg mt-1 whitespace-nowrap">{value}</p>
  </div>
);

const TONES = {
  warn: { box: 'bg-orange-50 ring-orange-200', Icon: AlertTriangle, icon: 'text-warn', bar: 'bg-warn' },
  good: { box: 'bg-emerald-50 ring-emerald-200', Icon: TrendingUp, icon: 'text-forest-2', bar: 'bg-brand' },
  neutral: { box: 'bg-white ring-black/5', Icon: TrendingUp, icon: 'text-muted', bar: 'bg-brand' },
};

// La prédiction de fin de mois : la carte la plus importante du tableau de bord
function Prediction({ prediction, balanceNow, today }) {
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const day = today.getDate();
  const remaining = daysInMonth - day;
  let tone = 'warn';
  let title;
  let detail;

  if (!prediction) {
    tone = 'neutral';
    title = 'Pas encore de prédiction';
    detail = 'Ajoute quelques dépenses : Stouchi estimera la date où ton solde atteint 0 DT.';
  } else if (balanceNow <= 0) {
    title = 'Ton solde est déjà à 0 DT.';
    detail = 'Évite les dépenses non essentielles jusqu’à ta prochaine rentrée d’argent.';
  } else if (prediction.daysLeft >= remaining) {
    tone = 'good';
    title = 'Ton solde tient jusqu’à la fin du mois.';
    detail = `Il te resterait environ ${formatDT(Math.max(0, balanceNow - prediction.avgPerDay * remaining))}, au rythme de ${formatDT(prediction.avgPerDay)} par jour.`;
  } else {
    const n = prediction.daysLeft;
    const date = prediction.zeroDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    title = n <= 0 ? 'Ton solde atteint 0 DT aujourd’hui.' : `Plus que ${n} jour${n > 1 ? 's' : ''} : ton solde atteint 0 DT le ${date}.`;
    detail = `Au rythme de ${formatDT(prediction.avgPerDay)} par jour.`;
  }

  const t = TONES[tone];
  return (
    <div className={`rounded-2xl ring-1 p-5 space-y-3 ${t.box}`}>
      <div className="flex items-center gap-2 text-sm font-bold">
        <t.Icon size={18} className={t.icon} aria-hidden="true" /> Prédiction de fin de mois
      </div>
      <p className="font-display text-xl sm:text-2xl font-bold">{title}</p>
      <p className="text-sm text-muted">{detail}</p>
      <div>
        <div className="h-2 rounded-full bg-black/10" role="progressbar" aria-valuenow={day} aria-valuemin="0" aria-valuemax={daysInMonth} aria-label="Avancement du mois">
          <div className={`h-2 rounded-full ${t.bar}`} style={{ width: `${Math.round((day / daysInMonth) * 100)}%` }} />
        </div>
        <p className="text-xs text-muted mt-1">Jour {day} sur {daysInMonth}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { state } = useStore();
  const today = new Date();
  const month = filterMonth(state.transactions, currentMonth());
  const spent = spentByCategory(month);
  const income = total(month, 'income');
  const expenses = total(month, 'expense');
  const budgets = Object.entries(state.budgets).filter(([, l]) => l > 0);
  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`Salut ${user.name}`}
        subtitle={today.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
        action={
          <Link to="/operations" state={{ add: true }} className="btn-primary"><Plus size={18} aria-hidden="true" /> Ajouter</Link>
        }
      />

      <div className="rounded-3xl bg-forest text-white p-6 md:p-8 space-y-5">
        <div>
          <p className="text-white/70 text-sm">Solde actuel</p>
          <p className="font-display text-4xl sm:text-5xl font-bold text-lime">{formatDT(balance(state.transactions))}</p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <MiniStat icon={ArrowDownLeft} label="Revenus" value={formatDT(income)} />
          <MiniStat icon={ArrowUpRight} label="Dépenses" value={formatDT(expenses)} />
          <MiniStat icon={PiggyBank} label="Épargné" value={formatDT(income - expenses)} />
        </div>
      </div>

      <Prediction prediction={predictZeroDay(state.transactions)} balanceNow={balance(state.transactions)} today={today} />

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card space-y-5">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-lg">Budgets du mois</h3>
            <Link to="/budgets" className="text-sm text-brand font-semibold underline">Gérer</Link>
          </div>
          {budgets.length === 0 && <p className="text-sm text-muted">Aucun budget défini pour le moment.</p>}
          {budgets.map(([cat, limit]) => <ProgressBar key={cat} label={cat} spent={spent[cat] || 0} limit={limit} />)}
        </div>

        <div className="card">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-lg">Dernières opérations</h3>
            <Link to="/operations" className="text-sm text-brand font-semibold underline">Tout voir</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState icon={ReceiptText} title="Aucune opération" hint="Ajoute ta première dépense ou ta bourse." />
          ) : (
            <ul className="space-y-3">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center gap-3">
                  <CategoryIcon category={t.category} size={36} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm">{t.category}</p>
                    <p className="text-xs text-muted truncate">{t.note || t.date}</p>
                  </div>
                  <span className={`font-semibold text-sm whitespace-nowrap ${t.type === 'income' ? 'text-brand' : ''}`}>
                    {t.type === 'income' ? '+' : '-'} {formatDT(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
