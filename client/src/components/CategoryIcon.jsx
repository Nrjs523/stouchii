import { Briefcase, Bus, Coffee, GraduationCap, Home, PartyPopper, Repeat, Tag, Utensils } from 'lucide-react';

const MAP = {
  Alimentation: [Utensils, 'bg-orange-100 text-orange-700'],
  Transport: [Bus, 'bg-sky-100 text-sky-700'],
  Café: [Coffee, 'bg-amber-100 text-amber-800'],
  Abonnement: [Repeat, 'bg-violet-100 text-violet-700'],
  Sortie: [PartyPopper, 'bg-pink-100 text-pink-700'],
  Bourse: [GraduationCap, 'bg-emerald-100 text-emerald-800'],
  Famille: [Home, 'bg-lime-100 text-lime-800'],
  Stage: [Briefcase, 'bg-indigo-100 text-indigo-700'],
};

export default function CategoryIcon({ category, size = 40 }) {
  const [Icon, color] = MAP[category] ?? [Tag, 'bg-gray-100 text-gray-700'];
  return (
    <span className={`inline-flex items-center justify-center rounded-full shrink-0 ${color}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.5)} />
    </span>
  );
}
