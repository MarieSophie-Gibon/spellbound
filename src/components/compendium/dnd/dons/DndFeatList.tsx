import { useEffect, useMemo, useRef, useState } from "react";
import { FilterChip as Chip, FilterGroup as Group } from "@/components/compendium/dnd/DndFilterChips";
import { TRI_STATE_OPTIONS, toggleValue } from "@/components/compendium/dnd/dndFilterUtils";
import { Award, ChevronsDownUp, Loader2, Maximize2, Minimize2, Plus, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import type { DndFeat, DndFeatFilters } from "@/types/dnd/feats";
import { DND_FEAT_CATEGORIES, countActiveFeatFilters, createEmptyFeatFilters, filterFeats, groupFeatsByCategory, listFeatSources } from "@/types/dnd/feats";
import { DndFeatCard } from "@/components/compendium/dnd/dons/DndFeatCard";

/** Durée d'ouverture d'une carte (duration-200) : on défile une fois la carte dépliée. */
const CARD_OPEN_MS = 220;

interface DndFeatListProps {
  feats: DndFeat[];
  isLoading?: boolean;
  error?: string | null;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Sans callback, le bouton correspondant est masqué. */
  onCreate?: () => void;
  onEdit?: (feat: DndFeat) => void;
  onDelete?: (feat: DndFeat) => void;
  /** Don choisi dans la barre latérale : déplié et amené à l'écran. Un nouvel objet à chaque clic. */
  selection?: { id: string } | null;
}

function FeatFiltersPanel({
  filters,
  onChange,
  onReset,
  sourceOptions,
}: {
  filters: DndFeatFilters;
  onChange: (filters: DndFeatFilters) => void;
  onReset: () => void;
  sourceOptions: string[];
}) {
  const set = <K extends keyof DndFeatFilters>(key: K, value: DndFeatFilters[K]) => onChange({ ...filters, [key]: value });
  return (
    <div className="rounded-xl border border-[#E3CCCD]/15 bg-black/15 p-3 space-y-3">
      <Group label="Catégorie">
        {DND_FEAT_CATEGORIES.map((c) => (
          <Chip key={c.value} active={filters.categories.includes(c.value)} onClick={() => set("categories", toggleValue(filters.categories, c.value))}>
            {c.label}
          </Chip>
        ))}
      </Group>

      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["prerequisites", "Avec prérequis"],
            ["repeatable", "Répétable"],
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

      {sourceOptions.length > 0 && (
        <Group label="Source">
          {sourceOptions.map((source) => (
            <Chip key={source} active={filters.sources.includes(source)} onClick={() => set("sources", toggleValue(filters.sources, source))}>
              {source}
            </Chip>
          ))}
        </Group>
      )}

      {countActiveFeatFilters({ ...filters, search: "" }) > 0 && (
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

export function DndFeatList({ feats, isLoading, error, readOnly, isFullscreen, onToggleFullscreen, onCreate, onEdit, onDelete, selection = null }: DndFeatListProps) {
  const [filters, setFilters] = useState(createEmptyFeatFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());

  const sourceOptions = useMemo(() => listFeatSources(feats), [feats]);
  const visibleFeats = useMemo(() => filterFeats(feats, filters), [feats, filters]);
  const groups = useMemo(() => groupFeatsByCategory(visibleFeats), [visibleFeats]);

  const listRef = useRef<HTMLDivElement>(null);
  const [followedSelection, setFollowedSelection] = useState<{ id: string } | null>(null);
  if (selection !== followedSelection) {
    setFollowedSelection(selection);
    if (selection) {
      setOpenIds((prev) => new Set(prev).add(selection.id));
      // Un don masqué par les filtres doit quand même s'afficher quand on le choisit.
      if (!visibleFeats.some((f) => f.id === selection.id)) setFilters(createEmptyFeatFilters());
    }
  }
  useEffect(() => {
    if (!selection) return;
    const timer = setTimeout(() => {
      listRef.current
        ?.querySelector(`[data-feat-id="${selection.id}"]`)
        ?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, CARD_OPEN_MS);
    return () => clearTimeout(timer);
  }, [selection]);

  const activeFilterCount = countActiveFeatFilters({ ...filters, search: "" });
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
          <Award className="w-5 h-5 text-[#E3CCCD]/60 shrink-0" />
          <h1 className="font-serif text-xl md:text-2xl text-white tracking-wider truncate">Dons</h1>
          <span className="text-[11px] text-white/40 shrink-0 tabular-nums">
            {visibleFeats.length !== feats.length ? `${visibleFeats.length} / ` : ""}
            {feats.length} don{feats.length !== 1 ? "s" : ""}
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
              placeholder="Rechercher un don…"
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
          <FeatFiltersPanel
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters((f) => ({ ...createEmptyFeatFilters(), search: f.search }))}
            sourceOptions={sourceOptions}
          />
        )}
      </div>

      {/* LISTE */}
      {isLoading ? (
        <div className="flex items-center gap-2 py-6 justify-center text-white/40 text-[12px]">
          <Loader2 className="w-4 h-4 animate-spin" /> Chargement des dons…
        </div>
      ) : error ? (
        <p className="py-6 text-center text-[12px] text-red-300">{error}</p>
      ) : feats.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-50 py-10">
          <Award className="w-10 h-10 text-[#E3CCCD]/20 mb-3" />
          <p className="text-[13px] text-white/40 italic">Aucun don dans le compendium.</p>
        </div>
      ) : visibleFeats.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-[13px] text-white/40 italic">Aucun don ne correspond aux filtres.</p>
          <button
            type="button"
            onClick={() => setFilters(createEmptyFeatFilters())}
            className="text-[12px] text-[#E3CCCD]/80 hover:text-[#E3CCCD] underline underline-offset-2"
          >
            Réinitialiser la recherche et les filtres
          </button>
        </div>
      ) : (
        <div ref={listRef} className="space-y-4">
          {groups.map(({ category, label, feats: list }) => (
            <section key={category} className="space-y-1.5">
              <h2 className="text-[10px] uppercase tracking-widest text-[#E3CCCD]/60 font-semibold px-1">
                {label} <span className="text-white/30">({list.length})</span>
              </h2>
              <div className="space-y-1.5">
                {list.map((feat) => (
                  <div key={feat.id} data-feat-id={feat.id} className="scroll-mt-3">
                    <DndFeatCard
                      feat={feat}
                      isOpen={openIds.has(feat.id)}
                      onToggle={() => toggleOpen(feat.id)}
                      readOnly={readOnly}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
