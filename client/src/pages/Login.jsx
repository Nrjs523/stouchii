import { useState } from 'react';
import { PiggyBank, Users, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const PERKS = [
  [Wallet, 'Budget par catégorie', 'Des alertes avant d’atteindre ta limite.'],
  [PiggyBank, 'Objectifs d’épargne', 'Un laptop ? Stouchi estime la date.'],
  [Users, 'Split entre amis', 'Qui doit quoi, avec le moins de virements.'],
];

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register(form.name, form.email, form.password);
        // Inscription réussie : retour à la connexion, e-mail déjà rempli
        setMode('login');
        setForm({ name: '', email: form.email, password: '' });
        setNotice('Compte créé ! Connecte-toi pour continuer.');
        setBusy(false);
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen md:grid md:grid-cols-2">
      <div className="bg-forest text-white p-8 md:p-14 flex flex-col justify-center gap-8">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-lime text-forest grid place-items-center" aria-hidden="true"><PiggyBank size={24} /></span>
          <span className="font-display text-3xl font-bold">Stouchi</span>
        </div>
        <h1 className="font-display text-3xl md:text-5xl font-bold leading-tight">
          Ton argent, <span className="text-lime">sous contrôle</span> jusqu’à la fin du mois.
        </h1>
        <ul className="hidden md:block space-y-5">
          {PERKS.map(([Icon, title, text]) => (
            <li key={title} className="flex gap-3">
              <span className="w-10 h-10 rounded-full bg-white/10 grid place-items-center shrink-0" aria-hidden="true"><Icon size={18} className="text-lime" /></span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-white/70 text-sm">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
          <div>
            <h2 className="text-2xl font-bold text-forest">{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h2>
            <p className="text-muted text-sm">{mode === 'login' ? 'Retrouve ton budget.' : 'Gratuit, pour les étudiants.'}</p>
          </div>

          {mode === 'register' && (
            <label className="text-sm block">Nom
              <input className="input" value={form.name} onChange={set('name')} required />
            </label>
          )}
          <label className="text-sm block">Email
            <input className="input" type="email" value={form.email} onChange={set('email')} required />
          </label>
          <label className="text-sm block">Mot de passe
            <input className="input" type="password" minLength={6} value={form.password} onChange={set('password')} required />
          </label>

          {error && <p className="text-sm text-warn font-semibold" role="alert">{error}</p>}
          {notice && <p className="text-sm text-forest font-semibold" role="status">{notice}</p>}

          <button disabled={busy} className="btn-primary w-full">{mode === 'login' ? 'Se connecter' : 'S’inscrire'}</button>
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setNotice(''); }} className="w-full text-sm font-semibold underline text-muted min-h-11">
            {mode === 'login' ? 'Pas de compte ? Inscris-toi' : 'Déjà un compte ? Connecte-toi'}
          </button>
          {mode === 'login' && (
            <button type="button" onClick={() => setForm({ ...form, email: 'demo@stouchi.tn', password: 'demo1234' })} className="btn-secondary w-full text-sm">
              Utiliser le compte démo
            </button>
          )}
        </form>
      </div>
    </div>
  );
}