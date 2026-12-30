import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { DndFeatBenefits } from "@/components/compendium/dnd/dons/DndFeatBenefits";
import type { DndBackground } from "@/types/dnd/backgrounds";
import { BACKGROUND_ABILITY_RULE, formatBackgroundEquipment, skillLabel } from "@/types/dnd/backgrounds";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

interface DndBackgroundCardProps {
  background: DndBackground;
  isOpen: boolean;
  onToggle: () => void;
  readOnly?: boolean;
  onEdit?: (background: DndBackground) => void;
  onDelete?: (background: DndBackground) => void;
}

function Stat({ label, value, hint }: { label: string; value: string | null | undefined; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/55">{label}</p>
      <p className={`text-[12px] leading-snug wrap-break-word ${value ? "text-white/85" : "text-white/25 italic"}`}>{value || "—"}</p>
      {hint && <p className="text-[10px] text-white/35 italic leading-snug mt-0.5">{hint}</p>}
    </div>
  );
}

/** Nom du don lié, ou repli si le don n'est plus lisible. */
function featName(background: DndBackground): string | null {
  if (!background.feat) return null;
  return background.feat.name || "Don introuvable";
}

export function DndBackgroundCard({ background, isOpen, onToggle, readOnly, onEdit, onDelete }: DndBackgroundCardProps) {
  const skills = background.skill_proficiencies.map(skillLabel).join(", ");
  const feat = featName(background);
  const summary = [feat && `Don : ${feat}`, skills].filter(Boolean).join(" · ");
  const canEdit = !readOnly && (onEdit || onDelete);

  return (
    <div
      className={`group rounded-xl border transition-all ${
        isOpen ? "bg-[#1E1941]/60 border-[#E3CCCD]/25" : "bg-[#1E1941]/40 border-[#E3CCCD]/10 hover:bg-[#1E1941]/60 hover:border-[#E3CCCD]/20"
      }`}
    >
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex-1 min-w-0 flex items-center gap-3 px-3 py-2.5 text-left"
        >
          <ChevronDown className={`w-4 h-4 shrink-0 text-white/40 transition-transform ${isOpen ? "rotate-180 text-[#E3CCCD]" : ""}`} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="text-[13px] text-white font-medium truncate">{background.name}</span>
              {background.ability_scores.map((ability) => (
                <span
                  key={ability}
                  title={DND_ABILITY_LABELS[ability]}
                  className="text-[10px] font-semibold tracking-wider px-1.5 py-0.5 rounded-full border border-[#E3CCCD]/30 text-[#E3CCCD]/90 shrink-0"
                >
                  {ability}
                </span>
              ))}
            </div>
            {summary && <p className="text-[11px] text-white/40 mt-0.5 truncate">{summary}</p>}
          </div>
          {background.source_book && (
            <span title={`Source : ${background.source_book}`} className="max-w-[40%] shrink-0 truncate text-[11px] text-white/45">
              {background.source_book}
            </span>
          )}
        </button>

        {canEdit && (
          <div className="flex items-center gap-0.5 shrink-0 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(background)}
                aria-label={`Modifier ${background.name}`}
                className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(background)}
                aria-label={`Supprimer ${background.name}`}
                className="p-1.5 text-white/40 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className={`grid transition-all duration-200 ease-in-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="px-3 pb-3 pt-1 space-y-3">
            <div className="h-px bg-white/10" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
              <Stat
                label="Valeurs de caractéristiques"
                value={background.ability_scores.map((a) => DND_ABILITY_LABELS[a]).join(", ")}
                hint={BACKGROUND_ABILITY_RULE}
              />
              <Stat label="Don d'origine" value={feat} />
              <Stat label="Maîtrise de compétences" value={skills} />
              <Stat label="Maîtrise d'outils" value={background.tool_proficiency} />
            </div>

            {/* Sans nom, le don est introuvable : ses bénéfices sont inconnus, pas « non renseignés ». */}
            {background.feat?.name && (
              <div className="border border-dashed border-[#E3CCCD]/20 rounded-lg px-3 py-2.5 text-[12px] text-white/85">
                <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-1.5">Bénéfices du don : {background.feat.name}</p>
                <DndFeatBenefits benefits={background.feat.benefits} />
              </div>
            )}

            <div className="border border-dashed border-[#E3CCCD]/20 rounded-lg px-3 py-2.5 text-[12px] text-white/85">
              <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-1.5">Équipement</p>
              <p className="font-light leading-relaxed whitespace-pre-wrap">{formatBackgroundEquipment(background.equipment)}</p>
            </div>

            {background.description && (
              <div className="border border-dashed border-[#E3CCCD]/20 rounded-lg px-3 py-2.5 text-[12px] text-white/85">
                <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-1.5">Description</p>
                <p className="font-light leading-relaxed whitespace-pre-wrap">{background.description}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
