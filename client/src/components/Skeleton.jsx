// Blocs gris animés affichés pendant le chargement
export default function PageSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Chargement">
      <div className="h-8 w-48 rounded-lg bg-gray-200" />
      <div className="h-44 rounded-3xl bg-gray-200" />
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="h-32 rounded-2xl bg-gray-200" />
        <div className="h-32 rounded-2xl bg-gray-200" />
      </div>
    </div>
  );
}
