import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { CATEGORY_COLORS } from '../data/categories.js';
import { currentMonth, filterMonth, monthlyExpenses, spentByCategory } from '../utils/budget.js';
import { formatDT } from '../utils/money.js';

const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'short' });
};

export default function Stats() {
  const { state } = useStore();
  const ym = currentMonth();
  const byCat = Object.entries(spentByCategory(filterMonth(state.transactions, ym)));
  const totalSpent = byCat.reduce((s, [, v]) => s + v, 0);
  const pie = byCat.map(([name, v]) => ({ name, value: v / 1000 }));
  const months = monthlyExpenses(state.transactions).slice(-6).map(([m, v]) => ({ ym: m, label: monthLabel(m), total: v / 1000 }));
  const tip = (v) => `${v.toFixed(3)} DT`;

  return (
    <section className="space-y-4">
      <PageHeader title="Statistiques" subtitle="Où part ton argent, mois après mois." />

      {byCat.length === 0 ? (
        <EmptyState icon={BarChart3} title="Pas encore de dépenses ce mois-ci" hint="Les graphiques apparaissent dès ta première dépense." />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="card">
            <h3 className="font-bold text-lg mb-2">Dépenses par catégorie</h3>
            <div className="relative">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={pie} dataKey="value" nameKey="name" innerRadius={70} outerRadius={105} paddingAngle={2} stroke="none">
                    {pie.map((p) => <Cell key={p.name} fill={CATEGORY_COLORS[p.name] ?? '#9CA3AF'} />)}
                  </Pie>
                  <Tooltip formatter={tip} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xs text-muted">Total du mois</span>
                <span className="font-display font-bold text-xl">{formatDT(totalSpent)}</span>
              </div>
            </div>
            <ul className="mt-3 space-y-2">
              {byCat.sort((a, b) => b[1] - a[1]).map(([name, v]) => (
                <li key={name} className="flex items-center gap-2 text-sm">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: CATEGORY_COLORS[name] ?? '#9CA3AF' }} aria-hidden="true" />
                  <span className="flex-1">{name}</span>
                  <span className="text-muted">{Math.round((v / totalSpent) * 100)} %</span>
                  <span className="font-semibold w-28 text-right">{formatDT(v)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3 className="font-bold text-lg mb-2">Évolution mensuelle (DT)</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={months}>
                <CartesianGrid vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={44} />
                <Tooltip cursor={{ fill: '#F4F6F1' }} formatter={tip} />
                <Bar dataKey="total" radius={[8, 8, 0, 0]}>
                  {months.map((m) => <Cell key={m.ym} fill={m.ym === ym ? '#04503A' : '#9FD3BC'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <p className="text-xs text-muted">Le mois en cours est en vert foncé.</p>
          </div>
        </div>
      )}
    </section>
  );
}
