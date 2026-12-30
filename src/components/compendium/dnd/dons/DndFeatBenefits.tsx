import type { DndFeatBenefit } from "@/types/dnd/feats";

/** Bénéfices d'un don, partagés entre la carte du don et celle de l'historique qui l'accorde. */
export function DndFeatBenefits({ benefits }: { benefits: DndFeatBenefit[] }) {
  if (benefits.length === 0) return <p className="text-white/25 italic">Non renseignés.</p>;
  return (
    <ul className="space-y-2">
      {benefits.map((benefit, i) => (
        <li key={i} className="leading-relaxed">
          {benefit.title && <span className="font-medium text-[#E3CCCD]">{benefit.title}. </span>}
          <span className="font-light whitespace-pre-wrap">{benefit.description}</span>
        </li>
      ))}
    </ul>
  );
}
