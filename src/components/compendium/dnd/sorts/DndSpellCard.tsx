import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import type { DndSpell } from "@/types/dnd/spells";
import {
  DND_ABILITY_LABELS,
  castingTimeLabel,
  formatSpellComponents,
  spellLevelLabel,
  spellSchoolInfo,
} from "@/types/dnd/spells";

interface DndSpellCardProps {
  spell: DndSpell;
  isOpen: boolean;
  onToggle: () => void;
  readOnly?: boolean;
  onEdit?: (spell: DndSpell) => void;
  onDelete?: (spell: DndSpell) => void;
}

function Stat({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/55">{label}</p>
      <p className={`text-[12px] leading-snug wrap-break-word ${value ? "text-white/85" : "text-white/25 italic"}`}>
        {value || "—"}
      </p>
    </div>
  );
}

export function DndSpellCard({ spell, isOpen, onToggle, readOnly, onEdit, onDelete }: DndSpellCardProps) {
  const school = spellSchoolInfo(spell.school);
  const components = formatSpellComponents(spell.components, spell.material);
  const castingTime = castingTimeLabel(spell.casting_time) + (spell.ritual ? " ou rituel" : "");
  // Le temps d'incantation est en badge : la ligne de résumé reprend l'école à sa place.
  const summary = [school.label, spell.range, components.split(" (")[0]].filter(Boolean).join(" · ");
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
              <span className="text-[13px] text-white font-medium truncate">{spell.name}</span>
              <span
                title="Temps d'incantation"
                className="text-[10px] tracking-wider px-1.5 py-0.5 rounded-full border border-[#E3CCCD]/30 text-[#E3CCCD]/90 shrink-0"
              >
                {castingTimeLabel(spell.casting_time)}
              </span>
              {spell.concentration && (
                <span
                  title="Concentration"
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-amber-300/30 text-amber-200/90 shrink-0"
                >
                  C
                </span>
              )}
              {spell.ritual && (
                <span
                  title="Rituel"
                  className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-sky-300/30 text-sky-200/90 shrink-0"
                >
                  R
                </span>
              )}
            </div>
            {summary && <p className="text-[11px] text-white/40 mt-0.5 truncate">{summary}</p>}
          </div>
          <span className="text-[11px] text-white/45 shrink-0 tabular-nums">{spellLevelLabel(spell.level)}</span>
        </button>

        {canEdit && (
          <div className="flex items-center gap-0.5 shrink-0 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(spell)}
                aria-label={`Modifier ${spell.name}`}
                className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(spell)}
                aria-label={`Supprimer ${spell.name}`}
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
              <Stat label="Niveau" value={spellLevelLabel(spell.level)} />
              <Stat label="École" value={school.label} />
              <Stat label="Temps d'incantation" value={castingTime} />
              <Stat label="Portée" value={spell.range} />
              <Stat label="Composantes" value={components} />
              <Stat label="Durée" value={spell.duration} />
              <Stat label="Concentration" value={spell.concentration ? "Oui" : "Non"} />
              <Stat label="Rituel" value={spell.ritual ? "Oui" : "Non"} />
              <Stat label="Jet de sauvegarde" value={spell.saving_throw ? DND_ABILITY_LABELS[spell.saving_throw] : null} />
              <Stat label="Dégâts" value={spell.damage} />
              <Stat label="Classe(s)" value={spell.classes.map((c) => c.name).join(", ")} />
              <Stat label="Source" value={spell.source_book} />
            </div>

            {(spell.description || spell.higher_levels) && (
              <div className="border border-dashed border-[#E3CCCD]/20 rounded-lg px-3 py-2.5 space-y-2.5 text-[12px] text-white/85">
                {spell.description && <p className="font-light leading-relaxed whitespace-pre-wrap">{spell.description}</p>}
                {spell.higher_levels && (
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65">Amélioration</p>
                    <p className="font-light leading-relaxed whitespace-pre-wrap text-white/75">{spell.higher_levels}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
