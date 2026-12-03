import type { ReactNode } from "react";
import { CheckCircle2, Pencil } from "lucide-react";
import { RangCard } from "@/components/ui/RangCard";
import type { RangsState } from "@/types/compendium";
import { cleanupRangsForSave, hasRangContent, normalizeVoieRang } from "@/lib/voieRanks";

// Briques de l'étape "Récapitulatif et Confirmation" commune aux wizards du Compendium.

export function WizardRecap({ isEditing, children }: { isEditing: boolean; children: ReactNode }) {
  return (
    <div className="space-y-5 animate-in slide-in-from-right-4 fade-in">
      <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-[#E3CCCD]/25 bg-[#E3CCCD]/5">
        <CheckCircle2 className="w-4 h-4 text-[#E3CCCD] shrink-0 mt-0.5" />
        <p className="text-[12px] text-white/75 leading-relaxed">
          Vérifiez les informations ci-dessous avant de {isEditing ? "enregistrer les modifications" : "confirmer la création"}.
          Cliquez sur « Modifier » pour revenir à une étape.
        </p>
      </div>
      {children}
    </div>
  );
}

export function RecapSection({ title, onEdit, children }: { title: string; onEdit?: () => void; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/3 overflow-hidden">
      <header className="flex items-center justify-between px-4 py-2.5 bg-black/10 border-b border-white/8">
        <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/70">{title}</h3>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="flex items-center gap-1.5 text-[11px] text-white/45 hover:text-white transition-colors"
          >
            <Pencil className="w-3 h-3" /> Modifier
          </button>
        )}
      </header>
      <div className="px-4 py-3 space-y-3">{children}</div>
    </section>
  );
}

export function RecapGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">{children}</div>;
}

function isEmpty(value: ReactNode) {
  return value === null || value === undefined || value === false || (typeof value === "string" && !value.trim());
}

export function RecapField({ label, value, multiline, wide }: { label: string; value: ReactNode; multiline?: boolean; wide?: boolean }) {
  return (
    <div className={`space-y-0.5 min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <p className="text-[10px] uppercase tracking-[0.15em] text-white/40">{label}</p>
      {isEmpty(value) ? (
        <p className="text-[13px] text-white/25 italic">Non renseigné</p>
      ) : (
        <div className={`text-[13px] text-white/90 ${multiline ? "whitespace-pre-wrap leading-relaxed font-light" : "break-words"}`}>{value}</div>
      )}
    </div>
  );
}

export function RecapImage({ src }: { src: string | null }) {
  if (!src) return <RecapField label="Illustration" value={null} />;
  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-[0.15em] text-white/40">Illustration</p>
      <img src={src} alt="Illustration" className="w-20 h-20 rounded-xl object-cover border border-white/10" />
    </div>
  );
}

/** Affiche en lecture seule les rangs remplis d'une voie, tels qu'ils seront enregistrés. */
export function RecapRangs({ rangs }: { rangs: RangsState }) {
  const cleaned = cleanupRangsForSave(rangs);
  const cards = ([1, 2, 3, 4, 5] as const)
    .map((rangNum) => ({ rangNum, rang: normalizeVoieRang(cleaned[`rang${rangNum}` as keyof RangsState]) }))
    .filter(({ rang }) => hasRangContent(rang));

  if (cards.length === 0) {
    return <p className="text-[12px] text-white/30 italic">Aucun rang renseigné.</p>;
  }
  return (
    <div className="space-y-1.5">
      {cards.map(({ rangNum, rang }) => (
        <RangCard key={rangNum} rang={rang} rangNum={rangNum} />
      ))}
    </div>
  );
}

export function RecapVisibility({ campaignId, isPrivate }: { campaignId?: string | null; isPrivate: boolean }) {
  let label = "Compendium général";
  if (campaignId) label = isPrivate ? "Privé à cette campagne" : "Public (compendium général)";
  return <RecapField label="Visibilité" value={label} />;
}
