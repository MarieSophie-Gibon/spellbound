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
}

const byLevelThenName = (a: DndSpellOption, b: DndSpellOption) => a.level - b.level || a.name.localeCompare(b.name, "fr");
const levelOf = (spell: DndSpellOption) => spellLevelLabel(spell.level);

/** Sélecteur de sort avec recherche, groupé par niveau (sorts mineurs d'abord). */
export function DndSpellPicker({ spells, value, onChange, label, autoFocus }: DndSpellPickerProps) {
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
      placeholder="Rechercher un sort…"
      emptyLabel="Aucun sort dans le compendium."
      noMatchLabel="Aucun sort ne correspond."
      missingLabel="Sort introuvable"
    />
  );
}
