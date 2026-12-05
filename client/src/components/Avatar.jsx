const COLORS = ['bg-emerald-700', 'bg-sky-700', 'bg-violet-600', 'bg-pink-600', 'bg-amber-700', 'bg-indigo-600'];

// Cercle coloré avec l'initiale du prénom
export default function Avatar({ name, id = 0, size = 36 }) {
  const initial = (name || '?').trim()[0]?.toUpperCase() ?? '?';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full text-white font-bold shrink-0 ${COLORS[id % COLORS.length]}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
