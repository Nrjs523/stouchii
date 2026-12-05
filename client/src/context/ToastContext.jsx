import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

const Ctx = createContext(() => {});

// toast('Dépense ajoutée') : petit message de confirmation qui disparaît après 3 s
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((message) => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, message }]);
    setTimeout(() => dismiss(id), 3000);
  }, [dismiss]);

  return (
    <Ctx.Provider value={toast}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="fixed z-50 left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 w-[calc(100%-2rem)] max-w-sm flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div key={t.id} className="toast-enter pointer-events-auto flex items-center gap-2 bg-forest text-white rounded-xl pl-4 pr-2 py-2 shadow-lg">
            <CheckCircle2 size={18} className="text-lime shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold flex-1">{t.message}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Fermer" className="min-h-11 min-w-11 grid place-items-center rounded-lg hover:bg-white/10">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
