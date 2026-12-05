import { formatDT } from '../utils/money.js';
import CategoryIcon from './CategoryIcon.jsx';

export default function ProgressBar({ label, spent, limit }) {
  const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const warn = pct >= 90;
  const over = pct >= 100;
  const badge = over
    ? { text: 'Dépassé', cls: 'bg-red-100 text-red-700' }
    : warn
    ? { text: 'Attention', cls: 'bg-orange-100 text-warn' }
    : { text: 'OK', cls: 'bg-emerald-100 text-forest-2' };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <CategoryIcon category={label} size={36} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold">{label}</p>
          <p className="text-sm text-muted">{formatDT(spent)} / {formatDT(limit)}</p>
        </div>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badge.cls}`}>{badge.text}</span>
      </div>
      <div className="h-2.5 rounded-full bg-gray-200" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label={`${label} : ${pct} %`}>
        <div className={`h-2.5 rounded-full ${over ? 'bg-red-600' : warn ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      {warn && (
        <p className="text-xs text-warn font-semibold">
          {over ? 'Limite dépassée !' : `Attention : ${pct} % du budget utilisé`}
        </p>
      )}
    </div>
  );
}
