import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Plus, Receipt, Trash2, Undo2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Avatar from '../components/Avatar.jsx';
import PageSkeleton from '../components/Skeleton.jsx';
import { formatDT, toMillimes } from '../utils/money.js';

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = { description: '', amount: '', paidBy: null, participants: null, date: today() };

export default function GroupDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [newMember, setNewMember] = useState('');

  const fail = (e) => (e.status === 401 ? logout() : setError(e.message));
  useEffect(() => {
    api(`/groups/${id}`).then(setData).catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Chaque action renvoie le groupe complet (soldes recalculés par le serveur).
  const act = async (fn, message) => {
    setError('');
    try {
      setData(await fn());
      if (message) toast(message);
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  if (!data) return error ? <p role="alert" className="text-warn font-semibold">{error}</p> : <PageSkeleton />;

  const { members, expenses, settlements, balances, transfers } = data;
  const me = members.find((m) => m.isMe);
  const byId = (mid) => members.find((x) => x.id === mid);
  const nameOf = (mid) => (byId(mid)?.isMe ? 'Toi' : byId(mid)?.name);
  const paidBy = form.paidBy ?? me.id;
  const participants = form.participants ?? members.map((m) => m.id);

  const sentence = (t) =>
    t.from === me.id ? `Tu dois ${formatDT(t.amount)} à ${nameOf(t.to)}`
    : t.to === me.id ? `${nameOf(t.from)} te doit ${formatDT(t.amount)}`
    : `${nameOf(t.from)} doit ${formatDT(t.amount)} à ${nameOf(t.to)}`;

  const toggle = (mid) =>
    setForm({ ...form, participants: participants.includes(mid) ? participants.filter((p) => p !== mid) : [...participants, mid] });

  const addExpense = async (e) => {
    e.preventDefault();
    const amount = toMillimes(form.amount);
    if (!form.description.trim()) return setError('Ajoute une description (ex. Loyer).');
    if (!amount || amount <= 0) return setError('Entre un montant valide (> 0).');
    if (participants.length === 0) return setError('Choisis au moins un participant.');
    const ok = await act(
      () => api(`/groups/${id}/expenses`, { method: 'POST', body: { description: form.description, amount, paidBy, participants, date: form.date } }),
      'Dépense partagée ajoutée'
    );
    if (ok) setForm(emptyForm);
  };

  return (
    <section className="space-y-4">
      <Link to="/split" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand min-h-11">
        <ArrowLeft size={16} aria-hidden="true" /> Tous les groupes
      </Link>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-3xl font-bold text-forest">{data.name}</h2>
        <button
          className="btn-danger"
          onClick={async () => {
            if (!window.confirm(`Supprimer le groupe « ${data.name} » et toutes ses dépenses ?`)) return;
            try {
              await api(`/groups/${id}`, { method: 'DELETE' });
              toast('Groupe supprimé');
              navigate('/split');
            } catch (e) { fail(e); }
          }}
        >
          <Trash2 size={16} aria-hidden="true" /> Supprimer
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-orange-50 ring-1 ring-orange-200 text-warn px-4 py-3 text-sm font-semibold">{error}</p>}

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card space-y-3">
          <h3 className="font-bold text-lg">Qui doit quoi</h3>
          {transfers.length === 0 && <p className="text-sm text-muted">Tout le monde est à l’équilibre.</p>}
          {transfers.map((t) => (
            <div key={`${t.from}-${t.to}`} className="rounded-xl bg-ground p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Avatar name={byId(t.from)?.name} id={t.from} />
                <ArrowRight size={16} className="text-muted" aria-hidden="true" />
                <Avatar name={byId(t.to)?.name} id={t.to} />
                <span className="font-bold ml-auto">{formatDT(t.amount)}</span>
              </div>
              <p className={`text-sm font-semibold ${t.from === me.id ? 'text-warn' : t.to === me.id ? 'text-brand' : ''}`}>{sentence(t)}</p>
              <button
                className="btn-secondary w-full"
                onClick={() => act(() => api(`/groups/${id}/settlements`, { method: 'POST', body: { from: t.from, to: t.to, amount: t.amount } }), 'Remboursement enregistré')}
              >
                <CheckCircle2 size={16} aria-hidden="true" /> Marquer remboursé
              </button>
            </div>
          ))}
          <p className="text-xs text-muted">Remboursements simplifiés : le moins de virements possible.</p>
        </div>

        <div className="card space-y-3">
          <h3 className="font-bold text-lg">Soldes</h3>
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3 text-sm">
              <Avatar name={m.name} id={m.id} />
              <span className="flex-1 font-semibold">{m.isMe ? `${m.name} (toi)` : m.name}</span>
              <span className={balances[m.id] > 0 ? 'text-brand font-bold' : balances[m.id] < 0 ? 'text-warn font-bold' : 'text-muted'}>
                {balances[m.id] > 0 ? '+ ' : balances[m.id] < 0 ? '- ' : ''}{formatDT(Math.abs(balances[m.id]))}
              </span>
            </div>
          ))}
          <form
            className="flex gap-2 pt-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (newMember.trim() && (await act(() => api(`/groups/${id}/members`, { method: 'POST', body: { name: newMember } }), 'Membre ajouté'))) setNewMember('');
            }}
          >
            <input className="input" placeholder="Ajouter un membre" aria-label="Nom du nouveau membre" value={newMember} onChange={(e) => setNewMember(e.target.value)} />
            <button className="btn-secondary px-3" aria-label="Ajouter le membre"><Plus size={18} /></button>
          </form>
        </div>
      </div>

      <form onSubmit={addExpense} className="card space-y-3">
        <h3 className="font-bold text-lg">Nouvelle dépense partagée</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm">Description
            <input className="input" placeholder="Loyer, courses, sortie…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label className="text-sm">Montant (DT)
            <input className="input" inputMode="decimal" placeholder="86,400" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </label>
          <label className="text-sm">Payé par
            <select className="input" value={paidBy} onChange={(e) => setForm({ ...form, paidBy: Number(e.target.value) })}>
              {members.map((m) => <option key={m.id} value={m.id}>{m.isMe ? `${m.name} (toi)` : m.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Date
            <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
        </div>
        <fieldset className="text-sm">
          <legend className="mb-2">Partagé entre</legend>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <label key={m.id} className="flex items-center gap-2 rounded-full ring-1 ring-black/10 bg-white pl-2 pr-4 min-h-11 cursor-pointer">
                <input type="checkbox" className="accent-forest-2" checked={participants.includes(m.id)} onChange={() => toggle(m.id)} />
                <Avatar name={m.name} id={m.id} size={24} />
                {m.isMe ? 'Toi' : m.name}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="btn-primary"><Plus size={18} aria-hidden="true" /> Ajouter la dépense</button>
      </form>

      <div className="card">
        <h3 className="font-bold text-lg mb-2">Dépenses partagées</h3>
        {expenses.length === 0 && <p className="text-sm text-muted">Aucune dépense pour le moment.</p>}
        <ul className="divide-y divide-gray-100">
          {expenses.map((e) => (
            <li key={e.id} className="py-3 flex items-center gap-3 text-sm">
              <span className="w-10 h-10 rounded-full bg-lime/40 text-forest grid place-items-center shrink-0" aria-hidden="true"><Receipt size={18} /></span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{e.description}</p>
                <p className="text-muted">{e.date} · payé par {nameOf(e.paidBy)} · {e.shares.length} participant(s)</p>
              </div>
              <span className="font-bold whitespace-nowrap">{formatDT(e.amount)}</span>
              <button
                className="btn-danger px-3"
                aria-label={`Supprimer ${e.description}`}
                onClick={() => window.confirm('Supprimer cette dépense ?') && act(() => api(`/groups/${id}/expenses/${e.id}`, { method: 'DELETE' }), 'Dépense supprimée')}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {settlements.length > 0 && (
        <div className="card">
          <h3 className="font-bold text-lg mb-2">Remboursements effectués</h3>
          <ul className="divide-y divide-gray-100">
            {settlements.map((s) => (
              <li key={s.id} className="py-3 flex items-center gap-3 text-sm">
                <Avatar name={byId(s.fromId)?.name} id={s.fromId} size={28} />
                <ArrowRight size={14} className="text-muted" aria-hidden="true" />
                <Avatar name={byId(s.toId)?.name} id={s.toId} size={28} />
                <span className="flex-1 text-muted">{s.date} · {formatDT(s.amount)}</span>
                <button className="btn-secondary" onClick={() => act(() => api(`/groups/${id}/settlements/${s.id}`, { method: 'DELETE' }), 'Remboursement annulé')}>
                  <Undo2 size={15} aria-hidden="true" /> Annuler
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
