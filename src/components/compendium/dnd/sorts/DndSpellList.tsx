import { useMemo, useState } from "react";
import { ChevronsDownUp, Loader2, Maximize2, Minimize2, Plus, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import type { DndSpell, DndSpellClassRef } from "@/types/dnd/spells";
import { countActiveSpellFilters, createEmptySpellFilters, filterSpells, listSpellSources } from "@/types/dnd/spells";
import { DndSpellCard } from "@/components/compendium/dnd/sorts/DndSpellCard";
import { DndSpellFiltersPanel } from "@/components/compendium/dnd/sorts/DndSpellFiltersPanel";

interface DndSpellListProps {
  spells: DndSpell[];
  classOptions: DndSpellClassRef[];
  isLoading?: boolean;
  error?: string | null;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Branchés par le futur wizard : sans callback, le bouton correspondant est masqué. */
  onCreate?: () => void;
  onEdit?: (spell: DndSpell) => void;
  onDelete?: (spell: DndSpell) => void;
}

function groupLabel(level: number): string {
  return level === 0 ? "Sorts mineurs" : `Niveau ${level}`;
}

export function DndSpellList({
  spells,
  classOptions,
  isLoading,
  error,
  readOnly,
  isFullscreen,
  onToggleFullscreen,
  onCreate,
  onEdit,
  onDelete,
}: DndSpellListProps) {
  const [filters, setFilters] = useState(createEmptySpellFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());

  const sourceOptions = useMemo(() => listSpellSources(spells), [spells]);
  const visibleSpells = useMemo(() => filterSpells(spells, filters), [spells, filters]);
  const groups = useMemo(() => {
    const byLevel = new Map<number, DndSpell[]>();
    for (const spell of visibleSpells) byLevel.set(spell.level, [...(byLevel.get(spell.level) ?? []), spell]);
    return [...byLevel.entries()];
  }, [visibleSpells]);

  // Les filtres de classe portent sur les classes du compendium (+ celles déjà liées à un sort).
  const filterClassOptions = useMemo(() => {
    const map = new Map(classOptions.map((c) => [c.id, c]));
    for (const spell of spells) for (const c of spell.classes) if (!map.has(c.id)) map.set(c.id, c);
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [classOptions, spells]);

  const activeFilterCount = countActiveSpellFilters({ ...filters, search: "" });
  const toggleOpen = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Sparkles className="w-5 h-5 text-[#E3CCCD]/60 shrink-0" />
          <h1 className="font-serif text-xl md:text-2xl text-white tracking-wider truncate">Sorts</h1>
          <span className="text-[11px] text-white/40 shrink-0 tabular-nums">
            {visibleSpells.length !== spells.length ? `${visibleSpells.length} / ` : ""}
            {spells.length} sort{spells.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!readOnly && onCreate && (
            <button
              type="button"
              onClick={onCreate}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Ajouter
            </button>
          )}
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
              className="hidden md:block p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* RECHERCHE + FILTRES */}
      <div className="space-y-2 mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35" />
            <input
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Rechercher un sort…"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-black/20 border border-white/10 text-[12px] text-white placeholder:text-white/30 focus:outline-none focus:border-[#E3CCCD]/40"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => setFilters((f) => ({ ...f, search: "" }))}
                aria-label="Effacer la recherche"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-white/35 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] transition-colors ${
              showFilters || activeFilterCount > 0
                ? "border-[#E3CCCD]/50 bg-[#29206A]/60 text-[#E3CCCD]"
                : "border-white/10 text-white/60 hover:text-white hover:bg-white/5"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filtres
            {activeFilterCount > 0 && (
              <span className="min-w-4 h-4 px-1 rounded-full bg-amber-300 text-[#1E1941] text-[9px] font-bold leading-4 text-center">
                {activeFilterCount}
              </span>
            )}
          </button>
          {openIds.size > 0 && (
            <button
              type="button"
              onClick={() => setOpenIds(new Set())}
              title="Tout replier"
              aria-label="Tout replier"
              className="p-1.5 rounded-lg border border-white/10 text-white/50 hover:text-white hover:bg-white/5 transition-colors"
            >
              <ChevronsDownUp className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {showFilters && (
          <DndSpellFiltersPanel
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters((f) => ({ ...createEmptySpellFilters(), search: f.search }))}
            classOptions={filterClassOptions}
            sourceOptions={sourceOptions}
          />
        )}
      </div>

      {/* LISTE */}
      {isLoading ? (
        <div className="flex items-center gap-2 py-6 justify-center text-white/40 text-[12px]">
          <Loader2 className="w-4 h-4 animate-spin" /> Chargement des sorts…
        </div>
      ) : error ? (
        <p className="py-6 text-center text-[12px] text-red-300">{error}</p>
      ) : spells.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-50 py-10">
          <Sparkles className="w-10 h-10 text-[#E3CCCD]/20 mb-3" />
          <p className="text-[13px] text-white/40 italic">Aucun sort dans le compendium.</p>
        </div>
      ) : visibleSpells.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-[13px] text-white/40 italic">Aucun sort ne correspond aux filtres.</p>
          <button
            type="button"
            onClick={() => setFilters(createEmptySpellFilters())}
            className="text-[12px] text-[#E3CCCD]/80 hover:text-[#E3CCCD] underline underline-offset-2"
          >
            Réinitialiser la recherche et les filtres
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(([level, list]) => (
            <section key={level} className="space-y-1.5">
              <h2 className="text-[10px] uppercase tracking-widest text-[#E3CCCD]/60 font-semibold px-1">
                {groupLabel(level)} <span className="text-white/30">({list.length})</span>
              </h2>
              <div className="space-y-1.5">
                {list.map((spell) => (
                  <DndSpellCard
                    key={spell.id}
                    spell={spell}
                    isOpen={openIds.has(spell.id)}
                    onToggle={() => toggleOpen(spell.id)}
                    readOnly={readOnly}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
