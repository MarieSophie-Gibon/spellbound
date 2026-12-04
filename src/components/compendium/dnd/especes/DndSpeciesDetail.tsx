import { useState } from "react";
import { Image as ImageIcon, Maximize2, Minimize2, Pencil, Trash2 } from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import { DndSpellCard } from "@/components/compendium/dnd/sorts/DndSpellCard";
import type { DndSpell } from "@/types/dnd/spells";
import type { DndSpecies, DndSpeciesTrait } from "@/types/dnd/species";
import { SPECIES_SIZE_CHOICE_RULE, creatureTypeLabel, formatSizes, formatSpeed, formatTraitUses, traitRecoveryLabel } from "@/types/dnd/species";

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
  const spellsById = new Map((spells ?? []).map((s) => [s.id, s]));

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
        <h1 className="font-serif text-2xl md:text-3xl text-white tracking-wider min-w-0 wrap-break-word">{species.name}</h1>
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
        {/* ILLUSTRATION + DESCRIPTION */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch">
          <div className="w-44 h-66 shrink-0 self-center sm:self-start rounded-2xl relative border border-white/10 overflow-hidden">
            {species.image_url ? (
              <MagicCard imageUrl={species.image_url} title={species.name} size="fluid" className="w-full! h-full!" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <ImageIcon className="w-10 h-10 text-white/10" />
              </div>
            )}
          </div>

          <div className="w-full flex-1 sm:max-h-66 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-3 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
            <div className="shrink-0 mt-0.5">
              <span className="text-[#E3CCCD]">✧</span>
            </div>
            <div className="whitespace-pre-wrap">{species.description || "Aucune description renseignée."}</div>
          </div>
        </div>

        {/* TRAITS D'ESPÈCE */}
        <div className="border border-dashed border-[#E3CCCD]/25 rounded-2xl p-5 text-[13px] text-white/90">
          <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-3">Traits d'espèce</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            <StatRow label="Type de créature" value={creatureTypeLabel(species.creature_type)} />
            <StatRow label="Catégorie de taille" value={formatSizes(species.sizes)} hint={species.sizes.length > 1 ? SPECIES_SIZE_CHOICE_RULE : undefined} />
            <StatRow label="Vitesse" value={formatSpeed(species.speed_m)} />
            <StatRow label="Source" value={species.source_book} />
          </div>
        </div>

        {/* TRAITS SPÉCIAUX */}
        <div className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-3 py-3 shadow-inner">
          <h3 className="font-serif text-xl text-white mb-4">Traits spéciaux</h3>
          {species.traits.length > 0 ? (
            <div className="space-y-2">
              {species.traits.map((trait, i) => (
                <TraitCard key={i} trait={trait} num={i + 1} spell={trait.spell_id ? (spellsById.get(trait.spell_id) ?? null) : null} spellsLoaded={!!spells} />
              ))}
            </div>
          ) : (
            <p className="text-sm font-light text-white/40 italic">Aucun trait spécial renseigné pour cette espèce.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value, hint }: { label: string; value?: string | null; hint?: string }) {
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

// Mêmes badges néon que les cartes de rang des voies COF.
const ACTIVATION_STYLES = {
  passif: { label: "Passif", badge: "text-[#90e0ef] border-[#90e0ef]/50 bg-[#90e0ef]/10", glow: "0 0 6px rgba(144,224,239,0.45), 0 0 14px rgba(144,224,239,0.2)", border: "border-[#90e0ef]/50", text: "text-[#90e0ef]" },
  actif: { label: "Actif", badge: "text-[#f4a261] border-[#f4a261]/50 bg-[#f4a261]/10", glow: "0 0 6px rgba(244,162,97,0.45), 0 0 14px rgba(244,162,97,0.2)", border: "border-[#f4a261]/50", text: "text-[#f4a261]" },
} as const;

function TraitCard({ trait, num, spell, spellsLoaded }: { trait: DndSpeciesTrait; num: number; spell: DndSpell | null; spellsLoaded: boolean }) {
  const [spellOpen, setSpellOpen] = useState(false);
  const style = ACTIVATION_STYLES[trait.activation];
  const usage = trait.activation === "actif" ? [formatTraitUses(trait.uses), traitRecoveryLabel(trait.recovery)].filter(Boolean).join(" · ") : "";

  return (
    <div className="rounded-lg border border-white/8 bg-black/10 px-3 py-2 space-y-1.5">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="w-5 h-5 rounded-full border border-[#E3CCCD]/25 flex items-center justify-center text-[10px] text-[#E3CCCD]/55 font-medium shrink-0">{num}</span>
        <p className="text-[12px] font-semibold text-white">{trait.title}</p>
        <span
          title="Niveau de personnage à partir duquel le trait s'applique"
          className="text-[10px] tracking-wider px-1.5 py-0.5 rounded-full border border-[#E3CCCD]/30 text-[#E3CCCD]/85 leading-none"
        >
          Niveau {trait.level}
        </span>
        <span
          className={`inline-flex items-center leading-none text-[7px] uppercase tracking-widest font-semibold rounded-full px-1.5 py-0.5 border ${style.badge}`}
          style={{ boxShadow: style.glow }}
        >
          {style.label}
        </span>
        {usage && <span className={`text-[11px] ${style.text}`}>{usage}</span>}
      </div>
      {trait.description && (
        <p className={`border-l-2 ${style.border} pl-2 text-[12px] text-white/70 leading-relaxed whitespace-pre-wrap`}>{trait.description}</p>
      )}
      {trait.options.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">Options au choix</p>
          {trait.options.map((option, j) => (
            <div key={j} className="flex gap-2 rounded-md border border-white/8 bg-white/3 px-2.5 py-1.5">
              <span className="w-4 h-4 mt-0.5 rounded-full border border-[#E3CCCD]/25 flex items-center justify-center text-[9px] text-[#E3CCCD]/60 font-medium shrink-0">
                {j + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[#E3CCCD]">{option.title}</p>
                {option.description && <p className="text-[12px] text-white/65 leading-relaxed whitespace-pre-wrap">{option.description}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
      {trait.spell_id &&
        (spell ? (
          <div className="pt-0.5">
            <p className="text-[9px] uppercase tracking-widest text-violet-200/70 mb-1">Sort accordé</p>
            <DndSpellCard spell={spell} isOpen={spellOpen} onToggle={() => setSpellOpen((o) => !o)} readOnly />
          </div>
        ) : (
          spellsLoaded && <p className="text-[11px] text-white/35 italic">Sort lié introuvable (supprimé ou non visible dans cette campagne).</p>
        ))}
    </div>
  );
}
