import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import EmptyState from '../components/EmptyState.jsx';
import PageHeader from '../components/PageHeader.jsx';
import PageSkeleton from '../components/Skeleton.jsx';
import { formatDT } from '../utils/money.js';

export default function Split() {
  const { logout } = useAuth();
  const toast = useToast();
  const [groups, setGroups] = useState(null);
  const [form, setForm] = useState({ name: '', members: '' });
  const [error, setError] = useState('');

  const fail = (e) => (e.status === 401 ? logout() : setError(e.message));
  useEffect(() => {
    api('/groups').then(setGroups).catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError('Donne un nom au groupe.');
    const members = form.members.split(',').map((m) => m.trim()).filter(Boolean);
    try {
      const g = await api('/groups', { method: 'POST', body: { name: form.name, members } });
      setGroups([{ id: g.id, name: g.name, memberCount: g.members.length, myBalance: 0 }, ...groups]);
      setForm({ name: '', members: '' });
      toast('Groupe créé');
    } catch (err) {
      fail(err);
    }
  };

  const status = (b) =>
    b > 0 ? <span className="text-brand font-semibold">On te doit {formatDT(b)}</span>
    : b < 0 ? <span className="text-warn font-semibold">Tu dois {formatDT(-b)}</span>
    : <span className="text-muted">À l’équilibre</span>;

  return (
    <section className="space-y-4">
      <PageHeader title="Split" subtitle="Partage kraa, courses et sorties : Stouchi calcule qui doit quoi." />

      <form onSubmit={create} className="card space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm">Nom du groupe
            <input className="input" placeholder="Colocation Bardo" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="text-sm">Les autres membres (séparés par des virgules)
            <input className="input" placeholder="Amine, Sarra" value={form.members} onChange={(e) => setForm({ ...form, members: e.target.value })} />
          </label>
        </div>
        {error && <p className="text-sm text-warn" role="alert">{error}</p>}
        <button className="btn-primary"><Plus size={18} aria-hidden="true" /> Créer le groupe</button>
      </form>

      {groups === null && !error && <PageSkeleton />}
      {groups?.length === 0 && (
        <EmptyState icon={Users} title="Aucun groupe" hint="Crée un groupe pour partager le loyer, les courses ou les sorties." />
      )}
      <div className="grid md:grid-cols-2 gap-4">
        {groups?.map((g) => (
          <Link key={g.id} to={`/split/${g.id}`} className="card flex items-center gap-3 hover:shadow-md transition">
            <span className="w-11 h-11 rounded-full bg-lime/50 text-forest grid place-items-center shrink-0" aria-hidden="true"><Users size={20} /></span>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-lg leading-tight">{g.name}</h3>
              <p className="text-sm text-muted">{g.memberCount} membres</p>
              <p className="text-sm mt-1">{status(g.myBalance)}</p>
            </div>
            <ChevronRight className="text-muted" size={20} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
