export default function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="card text-center py-10 flex flex-col items-center gap-2">
      <span className="w-12 h-12 rounded-full bg-lime/40 text-forest inline-flex items-center justify-center" aria-hidden="true">
        <Icon size={24} />
      </span>
      <p className="font-display font-bold text-lg">{title}</p>
      {hint && <p className="text-muted text-sm max-w-xs">{hint}</p>}
      {action}
    </div>
  );
}
