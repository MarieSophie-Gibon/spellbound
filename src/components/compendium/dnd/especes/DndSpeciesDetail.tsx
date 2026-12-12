import { Image as ImageIcon, Maximize2, Minimize2, Pencil, Trash2 } from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import { DndFeatureCardList } from "@/components/compendium/dnd/DndFeatureViews";
import type { DndSpell } from "@/types/dnd/spells";
import type { DndSpecies } from "@/types/dnd/species";
import { SPECIES_SIZE_CHOICE_RULE, creatureTypeLabel, formatSizes, formatSpeed } from "@/types/dnd/species";

interface DndSpeciesDetailProps {
  species: DndSpecies;
  /** Sorts du compendium, pour afficher ceux accordés par les traits ; undefined pendant le chargement. */
  spells?: DndSpell[];
  isFullscreen?: boolean;
  readOnly?: boolean;
  onToggleFullscreen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

/** Fiche complète d'une espèce, même présentation que la fiche d'un peuple COF. */
export function DndSpeciesDetail({ species, spells, isFullscreen, readOnly, onToggleFullscreen, onEdit, onDelete }: DndSpeciesDetailProps) {
  const canEdit = !readOnly && (onEdit || onDelete);
  // Mobile (compact) : libellé au-dessus de la valeur, la colonne à côté de la carte est étroite.
  const speciesStats = (compact: boolean) => (
    <>
      <StatRow compact={compact} label="Type de créature" value={creatureTypeLabel(species.creature_type)} />
      <StatRow compact={compact} label="Catégorie de taille" value={formatSizes(species.sizes)} hint={species.sizes.length > 1 ? SPECIES_SIZE_CHOICE_RULE : undefined} />
      <StatRow compact={compact} label="Vitesse" value={formatSpeed(species.speed_m)} />
    </>
  );

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
        <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
          <h1 className="font-serif text-2xl md:text-3xl text-white tracking-wider min-w-0 wrap-break-word">{species.name}</h1>
          {species.source_book && <span className="text-[11px] italic text-white/35">{species.source_book}</span>}
        </div>
        {(onToggleFullscreen || canEdit) && (
          <div className="flex items-center gap-1 shrink-0 bg-[#1E1941]/80 border border-[#E3CCCD]/20 rounded-full px-2 py-1.5 backdrop-blur-md shadow-xl">
            {onToggleFullscreen && (
              <button
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
                className="hidden md:block p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            {!readOnly && onEdit && (
              <button onClick={onEdit} aria-label={`Modifier ${species.name}`} className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {!readOnly && onDelete && (
              <button
                onClick={onDelete}
                aria-label={`Supprimer ${species.name}`}
                className="p-1.5 text-white/60 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3 flex-1">
        {/* ILLUSTRATION + DESCRIPTION (mobile : illustration + traits d'espèce côte à côte, description dessous) */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch">
          <div className="flex gap-3 items-stretch sm:contents">
            <div className="w-32 h-48 sm:w-44 sm:h-66 shrink-0 self-start rounded-2xl relative border border-white/10 overflow-hidden">
              {species.image_url ? (
                <MagicCard imageUrl={species.image_url} title={species.name} size="fluid" className="w-full! h-full!" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <ImageIcon className="w-10 h-10 text-white/10" />
                </div>
              )}
            </div>

            <div className="sm:hidden flex-1 min-w-0 border border-dashed border-[#E3CCCD]/25 rounded-2xl p-3 text-[12px] text-white/90">
              <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-2">Traits d'espèce</p>
              <div className="space-y-2">{speciesStats(true)}</div>
            </div>
          </div>

          <div className="w-full flex-1 sm:max-h-66 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-3 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
            <div className="shrink-0 mt-0.5">
              <span className="text-[#E3CCCD]">✧</span>
            </div>
            <div className="whitespace-pre-wrap">{species.description || "Aucune description renseignée."}</div>
          </div>
        </div>

        {/* TRAITS D'ESPÈCE */}
        <div className="hidden sm:block border border-dashed border-[#E3CCCD]/25 rounded-2xl p-5 text-[13px] text-white/90">
          <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-3">Traits d'espèce</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">{speciesStats(false)}</div>
        </div>

        {/* TRAITS SPÉCIAUX */}
        <div className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-3 py-3 shadow-inner">
          <h3 className="font-serif text-xl text-white mb-4">Traits spéciaux</h3>
          <DndFeatureCardList features={species.traits} spells={spells} noun="trait" emptyLabel="Aucun trait spécial renseigné pour cette espèce." />
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value, hint, compact = false }: { label: string; value?: string | null; hint?: string; compact?: boolean }) {
  if (compact) {
    return (
      <div className="min-w-0">
        <p className="font-bold">{label}</p>
        <p className="font-light wrap-break-word">{value || "N/A"}</p>
        {hint && <p className="text-[10px] text-white/40 italic mt-0.5">{hint}</p>}
      </div>
    );
  }
  return (
    <div>
      <div className="flex gap-2">
        <span className="font-bold shrink-0">• {label} :</span>
        <span className="font-light">{value || "N/A"}</span>
      </div>
      {hint && <p className="text-[11px] text-white/40 italic mt-0.5 pl-3">{hint}</p>}
    </div>
  );
}
