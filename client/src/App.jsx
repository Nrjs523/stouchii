import { NavLink, Route, Routes } from 'react-router-dom';
import { ArrowLeftRight, LayoutDashboard, LogOut, PieChart, PiggyBank, Target, Users, Wallet } from 'lucide-react';
import { useAuth } from './context/AuthContext.jsx';
import { StoreProvider, useStore } from './context/StoreContext.jsx';
import Avatar from './components/Avatar.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Budgets from './pages/Budgets.jsx';
import Stats from './pages/Stats.jsx';
import Goals from './pages/Goals.jsx';
import Split from './pages/Split.jsx';
import GroupDetail from './pages/GroupDetail.jsx';

// [adresse, nom complet (menu bureau), nom court (menu mobile), icône]
const links = [
  ['/', 'Tableau de bord', 'Accueil', LayoutDashboard],
  ['/operations', 'Opérations', 'Opérations', ArrowLeftRight],
  ['/budgets', 'Budgets', 'Budgets', Wallet],
  ['/statistiques', 'Statistiques', 'Stats', PieChart],
  ['/objectifs', 'Objectifs', 'Objectifs', Target],
  ['/split', 'Split', 'Split', Users],
];

const Logo = () => (
  <div className="flex items-center gap-2">
    <span className="w-9 h-9 rounded-xl bg-lime text-forest grid place-items-center" aria-hidden="true"><PiggyBank size={20} /></span>
    <span className="font-display text-2xl font-bold">Stouchi</span>
  </div>
);

function Shell() {
  const { user, logout } = useAuth();
  const { error } = useStore();
  return (
    <div className="min-h-screen md:flex">
      {/* Menu latéral (ordinateur) */}
      <aside className="hidden md:flex flex-col gap-6 w-64 h-screen sticky top-0 bg-forest text-white p-5">
        <Logo />
        <nav className="flex flex-col gap-1" aria-label="Navigation principale">
          {links.map(([to, label, , Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 min-h-11 rounded-xl text-sm font-semibold transition ${
                  isActive ? 'bg-lime text-forest' : 'text-white/80 hover:bg-white/10'
                }`
              }
            >
              <Icon size={18} aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3">
          <Avatar name={user.name} id={user.id} size={40} />
          <p className="flex-1 text-sm font-semibold truncate">{user.name}</p>
          <button onClick={logout} aria-label="Déconnexion" className="min-h-11 min-w-11 grid place-items-center rounded-xl hover:bg-white/10">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        {/* Barre du haut (mobile) */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-forest text-white px-4 py-2">
          <Logo />
          <button onClick={logout} aria-label="Déconnexion" className="min-h-11 min-w-11 grid place-items-center rounded-xl hover:bg-white/10">
            <LogOut size={18} />
          </button>
        </header>

        <main className="w-full max-w-5xl mx-auto p-4 md:p-8 pb-28 md:pb-8 space-y-6">
          {error && (
            <p role="alert" className="rounded-xl bg-orange-50 ring-1 ring-orange-200 text-warn px-4 py-3 text-sm font-semibold">{error}</p>
          )}
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/operations" element={<Transactions />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/statistiques" element={<Stats />} />
            <Route path="/objectifs" element={<Goals />} />
            <Route path="/split" element={<Split />} />
            <Route path="/split/:id" element={<GroupDetail />} />
          </Routes>
        </main>
      </div>

      {/* Navigation en bas (mobile) */}
      <nav aria-label="Navigation principale" className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-6 bg-white border-t border-gray-200 pb-[env(safe-area-inset-bottom)]">
        {links.map(([to, , short, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold">
            {({ isActive }) => (
              <>
                <span className={`grid place-items-center w-12 h-7 rounded-full transition ${isActive ? 'bg-lime text-forest' : 'text-muted'}`}>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className={isActive ? 'text-forest' : 'text-muted'}>{short}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  const { user } = useAuth();
  if (!user) return <Login />;
  // key : si on change de compte, le store est rechargé depuis zéro
  return (
    <StoreProvider key={user.id}>
      <Shell />
    </StoreProvider>
  );
}
