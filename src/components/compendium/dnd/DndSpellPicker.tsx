import { X } from "lucide-react";
import { DndSearchPicker } from "@/components/compendium/dnd/DndSearchPicker";
import { spellLevelLabel } from "@/types/dnd/spells";

export interface DndSpellOption {
  id: string;
  name: string;
  level: number;
}

interface DndSpellPickerProps {
  spells: DndSpellOption[];
  value: string | null;
  onChange: (spellId: string | null) => void;
  /** Libellé accessible du champ. */
  label: string;
  autoFocus?: boolean;
  placeholder?: string;
}

const byLevelThenName = (a: DndSpellOption, b: DndSpellOption) => a.level - b.level || a.name.localeCompare(b.name, "fr");
const levelOf = (spell: DndSpellOption) => spellLevelLabel(spell.level);

interface DndSpellMultiPickerProps {
  spells: DndSpellOption[];
  value: string[];
  onChange: (spellIds: string[]) => void;
  /** Libellé accessible du champ d'ajout. */
  label: string;
  autoFocus?: boolean;
}

/** Sélecteur de plusieurs sorts : sorts choisis en étiquettes, et un champ de recherche pour en ajouter. */
export function DndSpellMultiPicker({ spells, value, onChange, label, autoFocus }: DndSpellMultiPickerProps) {
  const byId = new Map(spells.map((s) => [s.id, s]));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((id) => {
        const spell = byId.get(id);
        const name = spell?.name ?? "Sort introuvable";
        return (
          <span key={id} className="flex items-center gap-1.5 rounded-full border border-violet-200/30 bg-violet-200/10 pl-2.5 pr-1 py-0.5 text-[12px] text-violet-100">
            {name}
            {spell && <span className="text-[10px] text-white/40">{levelOf(spell)}</span>}
            <button
              type="button"
              onClick={() => onChange(value.filter((v) => v !== id))}
              aria-label={`Retirer ${name} : ${label}`}
              className="p-0.5 text-white/40 hover:text-white transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        );
      })}
      <DndSpellPicker
        spells={spells.filter((s) => !value.includes(s.id))}
        value={null}
        onChange={(id) => id && onChange([...value, id])}
        label={label}
        autoFocus={autoFocus}
        placeholder={value.length > 0 ? "Ajouter un autre sort…" : undefined}
      />
    </div>
  );
}

/** Sélecteur de sort avec recherche, groupé par niveau (sorts mineurs d'abord). */
export function DndSpellPicker({ spells, value, onChange, label, autoFocus, placeholder = "Rechercher un sort…" }: DndSpellPickerProps) {
  return (
    <DndSearchPicker
      items={spells}
      value={value}
      onChange={onChange}
      label={label}
      autoFocus={autoFocus}
      compare={byLevelThenName}
      groupLabel={levelOf}
      selectedMeta={levelOf}
      placeholder={placeholder}
      emptyLabel="Aucun sort dans le compendium."
      noMatchLabel="Aucun sort ne correspond."
      missingLabel="Sort introuvable"
    />
  );
}
