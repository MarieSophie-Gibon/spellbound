import { RotateCcw } from "lucide-react";
import { FilterChip as Chip, FilterGroup as Group } from "@/components/compendium/dnd/DndFilterChips";
import { TRI_STATE_OPTIONS, toggleValue } from "@/components/compendium/dnd/dndFilterUtils";
import type { DndSpellClassRef, DndSpellFilters } from "@/types/dnd/spells";
import { DND_CASTING_TIMES, DND_SPELL_LEVELS, DND_SPELL_SCHOOLS, countActiveSpellFilters } from "@/types/dnd/spells";

interface DndSpellFiltersPanelProps {
  filters: DndSpellFilters;
  onChange: (filters: DndSpellFilters) => void;
  onReset: () => void;
  classOptions: DndSpellClassRef[];
  sourceOptions: string[];
}


export function DndSpellFiltersPanel({ filters, onChange, onReset, classOptions, sourceOptions }: DndSpellFiltersPanelProps) {
  const set = <K extends keyof DndSpellFilters>(key: K, value: DndSpellFilters[K]) => onChange({ ...filters, [key]: value });
  const activeCount = countActiveSpellFilters(filters);

  return (
    <div className="rounded-xl border border-[#E3CCCD]/15 bg-black/15 p-3 space-y-3">
      <Group label="Niveau">
        {DND_SPELL_LEVELS.map((level) => (
          <Chip key={level} active={filters.levels.includes(level)} onClick={() => set("levels", toggleValue(filters.levels, level))}>
            {level === 0 ? "Mineur" : level}
          </Chip>
        ))}
      </Group>

      <Group label="École de magie">
        {DND_SPELL_SCHOOLS.map((school) => (
          <Chip
            key={school.value}
            active={filters.schools.includes(school.value)}
            onClick={() => set("schools", toggleValue(filters.schools, school.value))}
          >
            {school.label}
          </Chip>
        ))}
      </Group>

      <Group label="Temps d'incantation">
        {DND_CASTING_TIMES.map((time) => (
          <Chip
            key={time.value}
            active={filters.castingTimes.includes(time.value)}
            onClick={() => set("castingTimes", toggleValue(filters.castingTimes, time.value))}
          >
            {time.label}
          </Chip>
        ))}
      </Group>

      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["concentration", "Concentration"],
            ["ritual", "Rituel"],
          ] as const
        ).map(([key, groupLabel]) => (
          <Group key={key} label={groupLabel}>
            {TRI_STATE_OPTIONS.map(([value, label]) => (
              <Chip key={value} active={filters[key] === value} onClick={() => set(key, value)}>
                {label}
              </Chip>
            ))}
          </Group>
        ))}
      </div>

      <Group label="Classe(s)">
        {classOptions.length === 0 ? (
          <span className="text-[11px] text-white/30 italic">Aucune classe dans le compendium.</span>
        ) : (
          classOptions.map((cls) => (
            <Chip key={cls.id} active={filters.classIds.includes(cls.id)} onClick={() => set("classIds", toggleValue(filters.classIds, cls.id))}>
              {cls.name}
            </Chip>
          ))
        )}
      </Group>

      {sourceOptions.length > 0 && (
        <Group label="Source">
          {sourceOptions.map((source) => (
            <Chip key={source} active={filters.sources.includes(source)} onClick={() => set("sources", toggleValue(filters.sources, source))}>
              {source}
            </Chip>
          ))}
        </Group>
      )}

      {activeCount > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] text-white/50 hover:text-white hover:bg-white/5 transition-colors"
          >
            <RotateCcw className="w-3 h-3" /> Réinitialiser les filtres
          </button>
        </div>
      )}
    </div>
  );
}
