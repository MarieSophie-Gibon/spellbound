import { useMemo, useState } from "react";
import { BookPlus, Check, Search } from "lucide-react";
import { DndSpellWizard } from "@/components/compendium/dnd/sorts/DndSpellWizard";
import { useDndClassOptions } from "@/hooks/systems/dnd5e/compendium/useDndSpells";
import type { DndGrantedFeature, DndSpellLimits } from "@/types/dnd/characters";
import { FEATURE_SOURCE_LABELS } from "@/types/dnd/characters";
import { formatResourceCost } from "@/types/dnd/features";
import type { DndSpell } from "@/types/dnd/spells";
import { spellLevelLabel } from "@/types/dnd/spells";

// Briques partagées par le wizard de création, la montée de niveau et la fiche d'un PJ D&D.

const SOURCE_STYLES: Record<DndGrantedFeature["source"], string> = {
  classe: "text-sky-200 border-sky-300/40 bg-sky-300/10",
  "sous-classe": "text-violet-200 border-violet-300/40 bg-violet-300/10",
  espece: "text-emerald-200 border-emerald-300/40 bg-emerald-300/10",
};

export function FeatureSourceBadge({ granted }: { granted: Pick<DndGrantedFeature, "source" | "sourceName"> }) {
  return (
    <span className={`inline-flex items-center leading-none text-[9px] uppercase tracking-widest rounded-full px-1.5 py-0.5 border ${SOURCE_STYLES[granted.source]}`}>
      {FEATURE_SOURCE_LABELS[granted.source]}
      {granted.sourceName ? ` · ${granted.sourceName}` : ""}
    </span>
  );
}

/** Aptitudes à options : une option à retenir pour chacune. */
export function FeatureChoicePicker({
  features,
  choices,
  onChoose,
  resourceName,
}: {
  features: DndGrantedFeature[];
  choices: Record<string, string>;
  onChoose: (key: string, option: string) => void;
  /** Nom de la ressource de la classe, pour afficher le coût des options. */
  resourceName?: string | null;
}) {
  const withOptions = features.filter((g) => g.feature.options.length > 0);
  if (withOptions.length === 0) return null;
  return (
    <div className="space-y-3">
      {withOptions.map((g) => {
        const chosen = choices[g.key];
        return (
          <div key={g.key} className={`rounded-xl border px-4 py-3 space-y-2 ${chosen ? "border-white/10 bg-white/3" : "border-amber-300/40 bg-amber-300/5"}`}>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[13px] font-semibold text-white">{g.feature.title}</p>
              <FeatureSourceBadge granted={g} />
              <span className="text-[10px] text-white/40">Niveau {g.feature.level}</span>
              {!chosen && <span className="text-[10px] text-amber-200/80 italic">Choix à faire</span>}
            </div>
            {g.feature.description && <p className="text-[12px] text-white/60 leading-relaxed whitespace-pre-wrap">{g.feature.description}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {g.feature.options.map((option) => {
                const active = chosen === option.title;
                return (
                  <button
                    key={option.title}
                    type="button"
                    onClick={() => onChoose(g.key, option.title)}
                    aria-pressed={active}
                    className={`text-left rounded-lg border px-3 py-2 transition-all ${
                      active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/12" : "border-white/10 hover:border-white/25 hover:bg-white/5"
                    }`}
                  >
                    <p className={`text-[12px] font-medium flex items-center gap-1.5 ${active ? "text-[#E3CCCD]" : "text-white/80"}`}>
                      {active && <Check className="w-3 h-3" />}
                      {option.title}
                      {option.resource_cost !== null && (
                        <span className="text-[11px] font-normal text-[#f4a261]">{formatResourceCost(option.resource_cost, resourceName)}</span>
                      )}
                    </p>
                    {option.description && <p className="text-[11px] text-white/55 leading-relaxed mt-0.5 whitespace-pre-wrap">{option.description}</p>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function SpellGroup({
  title,
  spells,
  selected,
  max,
  onToggle,
  emptyLabel,
}: {
  title: string;
  spells: DndSpell[];
  selected: string[];
  max: number;
  onToggle: (id: string) => void;
  emptyLabel: string;
}) {
  const count = selected.length;
  const byLevel = new Map<number, DndSpell[]>();
  for (const s of spells) byLevel.set(s.level, [...(byLevel.get(s.level) ?? []), s]);
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[10px] uppercase tracking-[0.15em] text-white/60">{title}</p>
        <span className={`text-[12px] tabular-nums ${count === max ? "text-emerald-300" : count > max ? "text-red-300" : "text-[#E3CCCD]"}`}>
          {count} / {max}
        </span>
      </div>
      {spells.length === 0 ? (
        <p className="text-[12px] text-white/35 italic">{emptyLabel}</p>
      ) : (
        [...byLevel.entries()]
          .sort(([a], [b]) => a - b)
          .map(([level, list]) => (
            <div key={level} className="space-y-1.5">
              {byLevel.size > 1 && <p className="text-[10px] text-white/40">{spellLevelLabel(level)}</p>}
              <div className="flex flex-wrap gap-1.5">
                {list
                  .sort((a, b) => a.name.localeCompare(b.name, "fr"))
                  .map((spell) => {
                    const active = selected.includes(spell.id);
                    const disabled = !active && count >= max;
                    return (
                      <button
                        key={spell.id}
                        type="button"
                        onClick={() => onToggle(spell.id)}
                        disabled={disabled}
                        aria-pressed={active}
                        className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
                          active
                            ? "border-violet-300/60 bg-violet-300/15 text-violet-100"
                            : disabled
                              ? "border-white/5 text-white/20 cursor-not-allowed"
                              : "border-white/15 text-white/60 hover:border-white/30 hover:text-white"
                        }`}
                      >
                        {spell.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))
      )}
    </div>
  );
}

/** Choix des sorts mineurs et des sorts préparés, dans la liste de la classe. */
export function SpellSelector({
  spells,
  limits,
  cantripIds,
  spellIds,
  onChange,
  onCreateSpell,
}: {
  /** Sorts de la liste de la classe. */
  spells: DndSpell[];
  limits: DndSpellLimits;
  cantripIds: string[];
  spellIds: string[];
  onChange: (next: { cantrip_ids: string[]; spell_ids: string[] }) => void;
  /** Ouvre la création d'un sort absent du livre de sorts. */
  onCreateSpell?: () => void;
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = normalize(query);
    return spells.filter((s) => !q || normalize(s.name).includes(q));
  }, [spells, query]);
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 border-b border-white/15 focus-within:border-[#E3CCCD]/50 transition-colors max-w-sm">
        <Search className="w-3.5 h-3.5 text-white/35" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un sort…"
          aria-label="Rechercher un sort"
          className="flex-1 bg-transparent py-1.5 text-sm text-white outline-none placeholder:text-white/25"
        />
      </div>
      {onCreateSpell && (
        <p className="flex flex-wrap items-center gap-2 text-[11px] text-white/45">
          Un sort manque au livre de sorts ?
          <button
            type="button"
            onClick={onCreateSpell}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-violet-300/40 text-violet-100 hover:bg-violet-300/10 transition-colors"
          >
            <BookPlus className="w-3.5 h-3.5" /> Nouveau sort
          </button>
          <span className="italic">Il rejoint le compendium de la campagne et le grimoire du personnage.</span>
        </p>
      )}
      {limits.cantrips > 0 && (
        <SpellGroup
          title="Sorts mineurs"
          spells={filtered.filter((s) => s.level === 0)}
          selected={cantripIds}
          max={limits.cantrips}
          onToggle={(id) => onChange({ cantrip_ids: toggle(cantripIds, id), spell_ids: spellIds })}
          emptyLabel="Aucun sort mineur dans la liste de la classe."
        />
      )}
      {limits.prepared > 0 && (
        <SpellGroup
          title={`Sorts préparés (niveau ${limits.maxSpellLevel} au plus)`}
          spells={filtered.filter((s) => s.level >= 1 && s.level <= limits.maxSpellLevel)}
          selected={spellIds}
          max={limits.prepared}
          onToggle={(id) => onChange({ cantrip_ids: cantripIds, spell_ids: toggle(spellIds, id) })}
          emptyLabel="Aucun sort de ce niveau dans la liste de la classe."
        />
      )}
    </div>
  );
}

/**
 * Sélecteur de sorts d'un PJ, avec création d'un sort absent du livre de sorts :
 * le sort rejoint le compendium de la campagne (lié à la classe du PJ) et est aussitôt ajouté au grimoire.
 */
export function CharacterSpellPicker({
  campaignId,
  classId,
  spells,
  limits,
  cantripIds,
  spellIds,
  onChange,
}: {
  campaignId: string;
  classId: string | null;
  /** Sorts de la liste de la classe. */
  spells: DndSpell[];
  limits: DndSpellLimits;
  cantripIds: string[];
  spellIds: string[];
  onChange: (next: { cantrip_ids: string[]; spell_ids: string[] }) => void;
}) {
  const [creating, setCreating] = useState(false);
  const classOptionsQuery = useDndClassOptions(campaignId, creating);

  const addCreated = (id: string, level: number) => {
    if (level === 0) onChange({ cantrip_ids: [...new Set([...cantripIds, id])], spell_ids: spellIds });
    else onChange({ cantrip_ids: cantripIds, spell_ids: [...new Set([...spellIds, id])] });
  };

  return (
    <>
      <SpellSelector spells={spells} limits={limits} cantripIds={cantripIds} spellIds={spellIds} onChange={onChange} onCreateSpell={() => setCreating(true)} />
      {creating && (
        <DndSpellWizard
          campaignId={campaignId}
          classOptions={classOptionsQuery.data ?? []}
          defaultClassIds={classId ? [classId] : []}
          onSuccess={addCreated}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  );
}

/** Pastille de valeur calculée (récapitulatif du wizard, montée de niveau). */
export function StatPill({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#1E1941]/50 px-3 py-2 min-w-0" title={hint}>
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60 truncate">{label}</p>
      <p className="font-serif text-lg text-white leading-tight mt-0.5">{value}</p>
    </div>
  );
}
