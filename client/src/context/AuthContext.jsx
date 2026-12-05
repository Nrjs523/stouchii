import { createContext, useCallback, useContext, useState } from 'react';
import { api, getToken, setToken } from '../api/client.js';

const Ctx = createContext(null);
const USER_KEY = 'stouchi:user';

const loadUser = () => {
  try {
    return getToken() ? JSON.parse(localStorage.getItem(USER_KEY)) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  const startSession = ({ token, user }) => {
    setToken(token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setUser(user);
  };

  const login = async (email, password) =>
    startSession(await api('/auth/login', { method: 'POST', body: { email, password } }));

    // On crée le compte mais on ne connecte PAS : l'utilisateur retourne sur la page de connexion.
  const register = async (name, email, password) => {
    await api('/auth/register', { method: 'POST', body: { name, email, password } });
  };

  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, login, register, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
