import { useMemo, useState } from "react";
import { ChevronsDownUp, Loader2, Maximize2, Minimize2, Plus, RotateCcw, Search, SlidersHorizontal, Swords, X } from "lucide-react";
import { FilterChip, FilterGroup } from "@/components/compendium/dnd/DndFilterChips";
import { TRI_STATE_OPTIONS, toggleValue } from "@/components/compendium/dnd/dndFilterUtils";
import { DndEquipmentCard } from "@/components/compendium/dnd/equipements/DndEquipmentCard";
import type { DndEquipment, DndEquipmentFilters, DndEquipmentKind } from "@/types/dnd/equipment";
import {
  DND_ARMOR_CATEGORIES,
  DND_DAMAGE_TYPES,
  DND_EQUIPMENT_KINDS,
  DND_WEAPON_CATEGORIES,
  DND_WEAPON_MASTERIES,
  DND_WEAPON_PROPERTIES,
  DND_WEAPON_RANGES,
  countActiveEquipmentFilters,
  createEmptyEquipmentFilters,
  filterEquipment,
  groupEquipment,
  listEquipmentSources,
} from "@/types/dnd/equipment";

interface DndEquipmentListProps {
  items: DndEquipment[];
  kind: DndEquipmentKind;
  onKindChange: (kind: DndEquipmentKind) => void;
  isLoading?: boolean;
  error?: string | null;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Sans callback, le bouton correspondant est masqué. */
  onCreate?: () => void;
  onEdit?: (item: DndEquipment) => void;
  onDelete?: (item: DndEquipment) => void;
}

function EquipmentFiltersPanel({
  kind,
  filters,
  onChange,
  onReset,
  sourceOptions,
}: {
  kind: DndEquipmentKind;
  filters: DndEquipmentFilters;
  onChange: (filters: DndEquipmentFilters) => void;
  onReset: () => void;
  sourceOptions: string[];
}) {
  const set = <K extends keyof DndEquipmentFilters>(key: K, value: DndEquipmentFilters[K]) => onChange({ ...filters, [key]: value });
  const toggle = <K extends "weaponCategories" | "weaponRanges" | "damageTypes" | "properties" | "masteries" | "armorCategories" | "sources">(
    key: K,
    value: DndEquipmentFilters[K][number],
  ) => set(key, toggleValue(filters[key] as DndEquipmentFilters[K][number][], value) as DndEquipmentFilters[K]);

  return (
    <div className="rounded-xl border border-[#E3CCCD]/15 bg-black/15 p-3 space-y-3">
      {kind === "arme" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <FilterGroup label="Catégorie">
              {DND_WEAPON_CATEGORIES.map((c) => (
                <FilterChip key={c.value} active={filters.weaponCategories.includes(c.value)} onClick={() => toggle("weaponCategories", c.value)}>
                  {c.label}
                </FilterChip>
              ))}
            </FilterGroup>
            <FilterGroup label="Type">
              {DND_WEAPON_RANGES.map((r) => (
                <FilterChip key={r.value} active={filters.weaponRanges.includes(r.value)} onClick={() => toggle("weaponRanges", r.value)}>
                  {r.label}
                </FilterChip>
              ))}
            </FilterGroup>
          </div>
          <FilterGroup label="Type de dégâts">
            {DND_DAMAGE_TYPES.map((d) => (
              <FilterChip key={d.value} active={filters.damageTypes.includes(d.value)} onClick={() => toggle("damageTypes", d.value)}>
                {d.label}
              </FilterChip>
            ))}
          </FilterGroup>
          <FilterGroup label="Propriétés (toutes requises)">
            {DND_WEAPON_PROPERTIES.map((p) => (
              <FilterChip key={p.value} active={filters.properties.includes(p.value)} onClick={() => toggle("properties", p.value)}>
                {p.label}
              </FilterChip>
            ))}
          </FilterGroup>
          <FilterGroup label="Botte d'arme">
            {DND_WEAPON_MASTERIES.map((m) => (
              <FilterChip key={m.value} title={m.description} active={filters.masteries.includes(m.value)} onClick={() => toggle("masteries", m.value)}>
                {m.label}
              </FilterChip>
            ))}
          </FilterGroup>
        </>
      )}

      {kind === "armure" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FilterGroup label="Catégorie">
            {DND_ARMOR_CATEGORIES.map((c) => (
              <FilterChip key={c.value} active={filters.armorCategories.includes(c.value)} onClick={() => toggle("armorCategories", c.value)}>
                {c.label}
              </FilterChip>
            ))}
          </FilterGroup>
          <FilterGroup label="Désavantage en Discrétion">
            {TRI_STATE_OPTIONS.map(([value, label]) => (
              <FilterChip key={value} active={filters.stealth === value} onClick={() => set("stealth", value)}>
                {label}
              </FilterChip>
            ))}
          </FilterGroup>
        </div>
      )}

      {sourceOptions.length > 0 ? (
        <FilterGroup label="Source">
          {sourceOptions.map((source) => (
            <FilterChip key={source} active={filters.sources.includes(source)} onClick={() => toggle("sources", source)}>
              {source}
            </FilterChip>
          ))}
        </FilterGroup>
      ) : (
        kind === "aventurier" && <p className="text-[11px] text-white/30 italic">Pas d'autre filtre pour l'équipement d'aventurier.</p>
      )}

      {countActiveEquipmentFilters({ ...filters, search: "" }, kind) > 0 && (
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

export function DndEquipmentList({
  items,
  kind,
  onKindChange,
  isLoading,
  error,
  readOnly,
  isFullscreen,
  onToggleFullscreen,
  onCreate,
  onEdit,
  onDelete,
}: DndEquipmentListProps) {
  const [filters, setFilters] = useState(createEmptyEquipmentFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());

  const ofKind = useMemo(() => items.filter((i) => i.kind === kind), [items, kind]);
  const sourceOptions = useMemo(() => listEquipmentSources(ofKind), [ofKind]);
  const visible = useMemo(() => filterEquipment(items, kind, filters), [items, kind, filters]);
  const groups = useMemo(() => groupEquipment(visible, kind), [visible, kind]);
  const counts = useMemo(() => new Map(DND_EQUIPMENT_KINDS.map((k) => [k.value, items.filter((i) => i.kind === k.value).length])), [items]);
  const activeFilterCount = countActiveEquipmentFilters({ ...filters, search: "" }, kind);
  const kindInfo = DND_EQUIPMENT_KINDS.find((k) => k.value === kind)!;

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
          <Swords className="w-5 h-5 text-[#E3CCCD]/60 shrink-0" />
          <h1 className="font-serif text-xl md:text-2xl text-white tracking-wider truncate">Équipements</h1>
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

      {/* ONGLETS PAR TYPE */}
      <div role="tablist" aria-label="Type d'équipement" className="flex flex-wrap gap-1 mb-3 shrink-0">
        {DND_EQUIPMENT_KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            role="tab"
            aria-selected={kind === k.value}
            onClick={() => onKindChange(k.value)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] transition-colors ${
              kind === k.value
                ? "border-[#E3CCCD]/50 bg-[#29206A]/60 text-[#E3CCCD]"
                : "border-white/10 text-white/55 hover:text-white hover:bg-white/5"
            }`}
          >
            {k.plural}
            <span className="text-[10px] tabular-nums text-white/35">{counts.get(k.value) ?? 0}</span>
          </button>
        ))}
      </div>

      {/* RECHERCHE + FILTRES */}
      <div className="space-y-2 mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35" />
            <input
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder={`Rechercher (${kindInfo.plural.toLowerCase()})…`}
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
              <span className="min-w-4 h-4 px-1 rounded-full bg-amber-300 text-[#1E1941] text-[9px] font-bold leading-4 text-center">{activeFilterCount}</span>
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
          <EquipmentFiltersPanel
            kind={kind}
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters((f) => ({ ...createEmptyEquipmentFilters(), search: f.search }))}
            sourceOptions={sourceOptions}
          />
        )}
      </div>

      {/* LISTE */}
      {isLoading ? (
        <div className="flex items-center gap-2 py-6 justify-center text-white/40 text-[12px]">
          <Loader2 className="w-4 h-4 animate-spin" /> Chargement des équipements…
        </div>
      ) : error ? (
        <p className="py-6 text-center text-[12px] text-red-300">{error}</p>
      ) : ofKind.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center opacity-50 py-10">
          <Swords className="w-10 h-10 text-[#E3CCCD]/20 mb-3" />
          <p className="text-[13px] text-white/40 italic">Aucun élément « {kindInfo.plural} » dans le compendium.</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <p className="text-[13px] text-white/40 italic">Aucun élément ne correspond aux filtres.</p>
          <button
            type="button"
            onClick={() => setFilters(createEmptyEquipmentFilters())}
            className="text-[12px] text-[#E3CCCD]/80 hover:text-[#E3CCCD] underline underline-offset-2"
          >
            Réinitialiser la recherche et les filtres
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section key={group.key} className="space-y-1.5">
              <h2 className="text-[10px] uppercase tracking-widest text-[#E3CCCD]/60 font-semibold px-1">
                {group.label} <span className="text-white/30">({group.items.length})</span>
              </h2>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <DndEquipmentCard
                    key={item.id}
                    item={item}
                    isOpen={openIds.has(item.id)}
                    onToggle={() => toggleOpen(item.id)}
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
