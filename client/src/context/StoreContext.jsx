import { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import PageSkeleton from '../components/Skeleton.jsx';

const Ctx = createContext(null);

const MESSAGES = {
  ADD: 'Opération ajoutée', UPDATE: 'Opération modifiée', DELETE: 'Opération supprimée',
  SET_BUDGET: 'Budget enregistré', ADD_GOAL: 'Objectif créé', DEPOSIT_GOAL: 'Épargne ajoutée', DELETE_GOAL: 'Objectif supprimé',
};

function reducer(state, a) {
  switch (a.type) {
    case 'LOAD':
      return { transactions: a.state.transactions, budgets: a.state.budgets, goals: a.state.goals || [] };
    case 'ADD':
      return { ...state, transactions: [a.tx, ...state.transactions] };
    case 'UPDATE':
      return { ...state, transactions: state.transactions.map((t) => (t.id === a.tx.id ? a.tx : t)) };
    case 'DELETE':
      return { ...state, transactions: state.transactions.filter((t) => t.id !== a.id) };
    case 'SET_BUDGET':
      return { ...state, budgets: { ...state.budgets, [a.category]: a.limit } };
    case 'GOAL_SAVED': // ajout ou remplacement d'un objectif renvoyé par le serveur
      return {
        ...state,
        goals: state.goals.some((g) => g.id === a.goal.id)
          ? state.goals.map((g) => (g.id === a.goal.id ? a.goal : g))
          : [a.goal, ...state.goals],
      };
    case 'GOAL_REMOVED':
      return { ...state, goals: state.goals.filter((g) => g.id !== a.id) };
    default:
      return state;
  }
}

export function StoreProvider({ children }) {
  const { logout } = useAuth();
  const toast = useToast();
  const [state, rawDispatch] = useReducer(reducer, { transactions: [], budgets: {}, goals: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fail = (e) => (e.status === 401 ? logout() : setError(e.message));

  // Chargement initial depuis le backend
  useEffect(() => {
    api('/state')
      .then((s) => rawDispatch({ type: 'LOAD', state: s }))
      .catch(fail)
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Même interface qu'avant (dispatch({type, ...})) : les pages ne changent pas.
  // On appelle l'API d'abord, puis on met à jour l'état local si ça a réussi.
  const dispatch = async (a) => {
    setError('');
    try {
      if (a.type === 'ADD') {
        const { id, ...body } = a.tx;
        rawDispatch({ type: 'ADD', tx: await api('/transactions', { method: 'POST', body }) });
      } else if (a.type === 'UPDATE') {
        const { id, ...body } = a.tx;
        rawDispatch({ type: 'UPDATE', tx: await api(`/transactions/${id}`, { method: 'PUT', body }) });
      } else if (a.type === 'DELETE') {
        await api(`/transactions/${a.id}`, { method: 'DELETE' });
        rawDispatch(a);
      } else if (a.type === 'SET_BUDGET') {
        await api(`/budgets/${encodeURIComponent(a.category)}`, { method: 'PUT', body: { limit: a.limit } });
        rawDispatch(a);
      } else if (a.type === 'ADD_GOAL') {
        rawDispatch({ type: 'GOAL_SAVED', goal: await api('/goals', { method: 'POST', body: a.goal }) });
      } else if (a.type === 'DEPOSIT_GOAL') {
        rawDispatch({ type: 'GOAL_SAVED', goal: await api(`/goals/${a.id}/deposit`, { method: 'POST', body: { amount: a.amount } }) });
      } else if (a.type === 'DELETE_GOAL') {
        await api(`/goals/${a.id}`, { method: 'DELETE' });
        rawDispatch({ type: 'GOAL_REMOVED', id: a.id });
      }
      toast(MESSAGES[a.type]); // confirmation visible pour l'utilisateur
    } catch (e) {
      fail(e);
    }
  };

  if (loading) return <div className="p-4 md:p-8 max-w-5xl"><PageSkeleton /></div>;
  return <Ctx.Provider value={{ state, dispatch, error }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
