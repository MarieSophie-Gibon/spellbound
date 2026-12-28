import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, Image as ImageIcon, Loader2, Maximize2, Minimize2, Pencil, Plus, Trash2 } from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import { SubclassSpellTable } from "@/components/compendium/dnd/classes/DndSpellTable";
import { DndFeatureCardList } from "@/components/compendium/dnd/DndFeatureViews";
import type { DndClass, DndSubclass } from "@/types/dnd/classes";
import {
  classUsesColumns,
  featuresByLevel,
  formatArmorTrainings,
  formatBonus,
  formatPrimaryAbilities,
  formatSavingThrows,
  formatSkillChoices,
  formatStartingEquipment,
  formatResourceRecovery,
  formatWeaponTrainings,
  highestSlotLevel,
} from "@/types/dnd/classes";
import { sortFeaturesByLevel, type DndUsesColumn } from "@/types/dnd/features";
import type { DndSpell } from "@/types/dnd/spells";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

interface DndClassDetailProps {
  /** Noms des classes du compendium, pour la liste de sorts des sous-classes magiques. */
  classNames?: Map<string, string>;
  cls: DndClass;
  /** Sorts du compendium, pour les aptitudes reliées à un sort ; undefined pendant le chargement. */
  spells?: DndSpell[];
  /** Noms des équipements du compendium, par id. */
  equipmentNames: Map<string, string>;
  subclasses?: DndSubclass[];
  subclassesLoading?: boolean;
  isFullscreen?: boolean;
  readOnly?: boolean;
  onToggleFullscreen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onAddSubclass?: () => void;
  onEditSubclass?: (subclass: DndSubclass) => void;
  onDeleteSubclass?: (subclass: DndSubclass) => void;
}

const iconButton = "p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors";
const deleteButton = "p-1.5 text-white/60 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors";

type SectionId = "traits" | "evolution" | "aptitudes" | "sousclasses";

/** Fiche complète d'une classe : traits de base, tableau d'évolution, aptitudes et sous-classes. */
export function DndClassDetail({
  classNames,
  cls,
  spells,
  equipmentNames,
  subclasses,
  subclassesLoading,
  isFullscreen,
  readOnly,
  onToggleFullscreen,
  onEdit,
  onDelete,
  onAddSubclass,
  onEditSubclass,
  onDeleteSubclass,
}: DndClassDetailProps) {
  const canEdit = !readOnly && (onEdit || onDelete);
  const features = sortFeaturesByLevel(cls.features);
  const usesColumns = classUsesColumns(cls);
  const [closedSections, setClosedSections] = useState<Set<SectionId>>(new Set());
  const [openSubclasses, setOpenSubclasses] = useState<Set<string>>(new Set());
  /** Sous-classe mise en surbrillance après un clic sur son raccourci. */
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const isOpen = (id: SectionId) => !closedSections.has(id);
  const toggleSection = (id: SectionId) =>
    setClosedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleSubclass = (id: string) =>
    setOpenSubclasses((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /**
   * Raccourci : ouvre la section et la sous-classe (rendu immédiat), fait défiler la fiche
   * jusqu'à elle, puis la met brièvement en surbrillance.
   */
  const jumpToSubclass = (id: string) => {
    flushSync(() => {
      setClosedSections((prev) => {
        const next = new Set(prev);
        next.delete("sousclasses");
        return next;
      });
      setOpenSubclasses((prev) => new Set(prev).add(id));
      setHighlighted(id);
    });
    const root = rootRef.current;
    // Recherche dans cette fiche : la mise en page du livre rend la page deux fois (mobile masqué + bureau).
    const target = root?.querySelector<HTMLElement>(`[data-subclass-id="${id}"]`);
    if (root && target) {
      // Défilement de la fiche seule (pas des conteneurs du livre autour).
      const top = target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop - 12;
      root.scrollTo?.({ top, behavior: "smooth" });
    }
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlighted(null), 1600);
  };

  useEffect(() => () => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);

  // Mobile (compact) : libellé au-dessus de la valeur, la colonne à côté de l'illustration est étroite.
  const baseTraits = (compact: boolean) => (
    <>
      <StatRow compact={compact} label="Caractéristique principale" value={formatPrimaryAbilities(cls.primary_abilities)} />
      <StatRow compact={compact} label="Dé de vie" value={`${cls.hit_die} par niveau de ${cls.name}`} />
      <StatRow compact={compact} label="Jets de sauvegarde" value={formatSavingThrows(cls.saving_throws)} />
      <StatRow compact={compact} label="Compétences" value={formatSkillChoices(cls.skill_choice_count, cls.skill_options)} />
      <StatRow compact={compact} label="Armes" value={formatWeaponTrainings(cls.weapon_trainings, cls.weapon_note)} />
      <StatRow compact={compact} label="Formation aux armures" value={formatArmorTrainings(cls.armor_training) || "Aucune"} />
      {cls.is_spellcaster && cls.spellcasting_ability && (
        <StatRow compact={compact} label="Caractéristique d'incantation" value={DND_ABILITY_LABELS[cls.spellcasting_ability]} />
      )}
      {cls.is_spellcaster && (
        <StatRow
          compact={compact}
          label="Emplacements de sorts"
          value={cls.spell_slots_recovery === "repos_court" ? "Tous récupérés au repos court ou long" : "Tous récupérés au repos long"}
        />
      )}
      <StatRow compact={compact} label="Équipement de départ" value={formatStartingEquipment(cls.starting_equipment, equipmentNames)} wide />
    </>
  );

  return (
    <div ref={rootRef}className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-3 min-w-0 flex-wrap">
            <h1 className="font-serif text-2xl md:text-3xl text-white tracking-wider min-w-0 wrap-break-word">{cls.name}</h1>
            {cls.source_book && (
              <span title="Source" className="text-[10px] italic text-white/30 tracking-wide">
                {cls.source_book}
              </span>
            )}
          </div>
          {(onToggleFullscreen || canEdit) && (
            <div className="flex items-center gap-1 shrink-0 bg-[#1E1941]/80 border border-[#E3CCCD]/20 rounded-full px-2 py-1.5 backdrop-blur-md shadow-xl">
              {onToggleFullscreen && (
                <button onClick={onToggleFullscreen} aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"} className={`hidden md:block ${iconButton}`}>
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              )}
              {!readOnly && onEdit && (
                <button onClick={onEdit} aria-label={`Modifier ${cls.name}`} className={iconButton}>
                  <Pencil className="w-4 h-4" />
                </button>
              )}
              {!readOnly && onDelete && (
                <button onClick={onDelete} aria-label={`Supprimer ${cls.name}`} className={deleteButton}>
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Raccourcis vers les sous-classes */}
        {!!subclasses?.length && (
          <nav aria-label="Sous-classes" className="flex flex-wrap items-center gap-1.5">
            <span className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/50 mr-1">Sous-classes</span>
            {subclasses.map((subclass) => (
              <button
                key={subclass.id}
                type="button"
                onClick={() => jumpToSubclass(subclass.id)}
                className="px-2 py-0.5 rounded-full border border-[#E3CCCD]/20 bg-[#29206A]/30 text-[11px] text-white/70 hover:text-white hover:border-[#E3CCCD]/50 transition-colors"
              >
                {subclass.name}
              </button>
            ))}
          </nav>
        )}
      </div>

      <div className="space-y-3 flex-1">
        {/* ILLUSTRATION + DESCRIPTION (mobile : illustration + traits de base côte à côte, description dessous) */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch">
          <div className="flex gap-3 items-start sm:contents">
            <div className="w-32 h-48 sm:w-44 sm:h-66 shrink-0 self-start rounded-2xl relative border border-white/10 overflow-hidden">
              {cls.image_url ? (
                <MagicCard imageUrl={cls.image_url} title={cls.name} size="fluid" className="w-full! h-full!" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <ImageIcon className="w-10 h-10 text-white/10" />
                </div>
              )}
            </div>

            {/* Même hauteur que l'illustration, on fait défiler le reste. */}
            <div className="sm:hidden flex-1 min-w-0 h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 border border-dashed border-[#E3CCCD]/25 rounded-2xl p-3 text-[12px] text-white/90">
              <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-2">Traits de base</p>
              <div className="space-y-2">{baseTraits(true)}</div>
            </div>
          </div>

          <div className="w-full flex-1 sm:max-h-66 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-3 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
            <div className="shrink-0 mt-0.5">
              <span className="text-[#E3CCCD]">✧</span>
            </div>
            <div className="whitespace-pre-wrap">{cls.description || "Aucune description renseignée."}</div>
          </div>
        </div>

        {/* TRAITS DE BASE */}
        {/* Mobile : les traits de base sont à droite de l'illustration (plus haut). */}
        <div className="hidden sm:block">
          <Section title="Traits de base" variant="dashed" open={isOpen("traits")} onToggle={() => toggleSection("traits")}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-[13px] text-white/90">{baseTraits(false)}</div>
          </Section>
        </div>

        {/* TABLEAU D'ÉVOLUTION */}
        <Section title={`Évolution du ${cls.name.toLowerCase() || "personnage"}`} open={isOpen("evolution")} onToggle={() => toggleSection("evolution")}>
          <ProgressionTable cls={cls} />
          {cls.resource_name && (
            <p className="mt-2 text-[11px] text-white/45 italic">
              {cls.resource_name} : récupération {formatResourceRecovery(cls).toLowerCase()}.
            </p>
          )}
        </Section>

        {/* APTITUDES DE CLASSE */}
        <Section title="Aptitudes de classe" count={features.length} open={isOpen("aptitudes")} onToggle={() => toggleSection("aptitudes")}>
          <DndFeatureCardList features={features} spells={spells} resourceName={cls.resource_name} usesColumns={usesColumns} emptyLabel="Aucune aptitude renseignée pour cette classe." />
        </Section>

        {/* SOUS-CLASSES */}
        <Section
          title="Sous-classes"
          count={subclasses?.length}
          open={isOpen("sousclasses")}
          onToggle={() => toggleSection("sousclasses")}
          actions={
            !readOnly &&
            onAddSubclass && (
              <button
                type="button"
                onClick={onAddSubclass}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter une sous-classe
              </button>
            )
          }
        >
          {subclassesLoading ? (
            <p className="flex items-center gap-2 text-[13px] text-white/50">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement des sous-classes…
            </p>
          ) : !subclasses?.length ? (
            <p className="text-sm font-light text-white/40 italic">Aucune sous-classe pour cette classe.</p>
          ) : (
            <div className="space-y-2">
              {subclasses.map((subclass) => (
                <SubclassPanel
                  key={subclass.id}
                  subclass={subclass}
                  open={openSubclasses.has(subclass.id)}
                  highlighted={highlighted === subclass.id}
                  onToggle={() => toggleSubclass(subclass.id)}
                  spells={spells}
                  resourceName={cls.resource_name}
                  usesColumns={usesColumns}
                  // Une classe devenue magique garde son propre tableau : celui de la sous-classe ne s'applique plus.
                  showMagic={!cls.is_spellcaster}
                  classNames={classNames}
                  onEdit={readOnly || !onEditSubclass ? undefined : () => onEditSubclass(subclass)}
                  onDelete={readOnly || !onDeleteSubclass ? undefined : () => onDeleteSubclass(subclass)}
                />
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

/** Bloc repliable de la fiche : un clic sur l'en-tête ouvre ou ferme son contenu. */
function Section({
  title,
  count,
  open,
  onToggle,
  actions,
  variant = "panel",
  children,
}: {
  title: string;
  count?: number;
  open: boolean;
  onToggle: () => void;
  actions?: ReactNode;
  variant?: "panel" | "dashed";
  children: ReactNode;
}) {
  const frame = variant === "dashed" ? "border border-dashed border-[#E3CCCD]/25" : "bg-[#29206A]/20 border border-[#E3CCCD]/20 shadow-inner";
  return (
    <section className={`${frame} rounded-2xl px-3 py-3`}>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex-1 min-w-0 flex items-center gap-2 text-left group">
          <ChevronDown className={`w-4 h-4 shrink-0 text-[#E3CCCD]/60 group-hover:text-[#E3CCCD] transition-transform ${open ? "" : "-rotate-90"}`} />
          {variant === "dashed" ? (
            <span className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65">{title}</span>
          ) : (
            <span className="font-serif text-xl text-white">{title}</span>
          )}
          {count !== undefined && count > 0 && <span className="text-[11px] text-white/35">({count})</span>}
        </button>
        {actions}
      </div>
      {open && <div className={variant === "dashed" ? "mt-3 px-2 pb-2" : "mt-3"}>{children}</div>}
    </section>
  );
}


function StatRow({ label, value, wide, compact = false }: { label: string; value?: string | null; wide?: boolean; compact?: boolean }) {
  if (compact) {
    return (
      <div className="min-w-0">
        <p className="font-bold">{label}</p>
        <p className="font-light wrap-break-word">{value || "N/A"}</p>
      </div>
    );
  }
  return (
    <div className={`flex gap-2 ${wide ? "md:col-span-2" : ""}`}>
      <span className="font-bold shrink-0">• {label} :</span>
      <span className="font-light">{value || "N/A"}</span>
    </div>
  );
}

/** Tableau d'évolution : seules les colonnes utiles sont affichées. */
function ProgressionTable({ cls }: { cls: DndClass }) {
  const featureTitles = featuresByLevel(cls.features);
  const slotLevels = cls.is_spellcaster ? highestSlotLevel(cls.progression) : 0;
  const showCantrips = cls.is_spellcaster && cls.progression.some((r) => r.cantrips !== null);
  const showPrepared = cls.is_spellcaster && cls.progression.some((r) => r.prepared !== null);
  const head = "px-2 py-2 text-[9px] uppercase tracking-wider text-[#E3CCCD]/70 font-medium whitespace-nowrap";
  const cell = "px-2 py-1.5 text-center whitespace-nowrap";
  const dash = (value: number | string | null | undefined) => (value === null || value === undefined || value === "" || value === 0 ? "—" : value);

  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full border-collapse text-[12px] text-white/85">
        <thead className="bg-[#29206A]/50">
          {slotLevels > 0 && (
            <tr>
              <th colSpan={3 + (cls.resource_name ? 1 : 0) + cls.progression_columns.length + (showCantrips ? 1 : 0) + (showPrepared ? 1 : 0)} />
              <th colSpan={slotLevels} className={`${head} border-b border-white/10 text-center`}>
                Emplacements de sorts par niveau de sort
              </th>
            </tr>
          )}
          <tr>
            <th className={`${head} text-center`}>Niveau</th>
            <th className={`${head} text-center`}>Bonus de maîtrise</th>
            <th className={`${head} text-left`}>Aptitudes de classe</th>
            {cls.resource_name && <th className={`${head} text-center`}>{cls.resource_name}</th>}
            {cls.progression_columns.map((c) => (
              <th key={c.key} className={`${head} text-center`}>
                {c.label}
              </th>
            ))}
            {showCantrips && <th className={`${head} text-center`}>Sorts mineurs</th>}
            {showPrepared && <th className={`${head} text-center`}>Sorts préparés</th>}
            {Array.from({ length: slotLevels }, (_, i) => (
              <th key={i} className={`${head} text-center`}>
                {i + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cls.progression.map((row) => (
            <tr key={row.level} className="border-t border-white/5 odd:bg-white/3">
              <td className={cell}>{row.level}</td>
              <td className={cell}>{formatBonus(row.proficiency_bonus)}</td>
              <td className="px-2 py-1.5 text-left text-white/75 min-w-40">{featureTitles.get(row.level)?.join(", ") || "—"}</td>
              {cls.resource_name && <td className={cell}>{dash(row.resources)}</td>}
              {cls.progression_columns.map((c) => (
                <td key={c.key} className={cell}>
                  {dash(row.extras[c.key])}
                </td>
              ))}
              {showCantrips && <td className={cell}>{dash(row.cantrips)}</td>}
              {showPrepared && <td className={cell}>{dash(row.prepared)}</td>}
              {row.slots.slice(0, slotLevels).map((count, i) => (
                <td key={i} className={cell}>
                  {dash(count)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SubclassPanel({
  subclass,
  open,
  onToggle,
  highlighted,
  spells,
  resourceName,
  usesColumns,
  showMagic,
  classNames,
  onEdit,
  onDelete,
}: {
  subclass: DndSubclass;
  open: boolean;
  onToggle: () => void;
  highlighted?: boolean;
  spells?: DndSpell[];
  resourceName: string | null;
  usesColumns: DndUsesColumn[];
  showMagic: boolean;
  /** Noms des classes, pour nommer la liste de sorts. */
  classNames?: Map<string, string>;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const magic = showMagic ? subclass.spellcasting : null;
  return (
    <div
      data-subclass-id={subclass.id}
      className={`rounded-xl border bg-[#1E1941]/40 transition-all duration-500 ${
        highlighted ? "border-[#E3CCCD]/70 shadow-[0_0_18px_rgba(227,204,205,0.35)]" : "border-[#E3CCCD]/15"
      }`}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex-1 min-w-0 flex items-center gap-2 text-left">
          <ChevronDown className={`w-4 h-4 text-[#E3CCCD]/60 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="font-serif text-lg text-white wrap-break-word min-w-0">{subclass.name}</span>
          <span className="text-[10px] uppercase tracking-widest text-white/40 shrink-0">Niveau {subclass.entry_level}</span>
          {subclass.campaign_id && (
            <span
              title="Sous-classe réservée à cette campagne"
              className="text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded-full border border-[#e9c46a]/40 text-[#e9c46a]/85 shrink-0"
            >
              Campagne
            </span>
          )}
        </button>
        {onEdit && (
          <button onClick={onEdit} aria-label={`Modifier ${subclass.name}`} className={iconButton}>
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        {onDelete && (
          <button onClick={onDelete} aria-label={`Supprimer ${subclass.name}`} className={deleteButton}>
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {open && (
        <div className="px-3 pb-3 space-y-3">
          {subclass.description && <p className="text-[13px] font-light text-white/85 leading-relaxed whitespace-pre-wrap">{subclass.description}</p>}
          {subclass.source_book && <p className="text-[11px] text-white/40 italic">Source : {subclass.source_book}</p>}
          {magic && (
            <div className="space-y-2">
              <p className="text-[9px] uppercase tracking-widest text-violet-200/70">Magie</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5 text-[13px] text-white/90">
                <StatRow label="Caractéristique d'incantation" value={DND_ABILITY_LABELS[magic.ability]} />
                <StatRow label="Liste de sorts" value={classNames?.get(magic.spell_list_class_id ?? "") ?? "Classe introuvable"} />
                <StatRow
                  wide
                  label="Emplacements de sorts"
                  value={magic.slots_recovery === "repos_court" ? "Tous récupérés au repos court ou long" : "Tous récupérés au repos long"}
                />
              </div>
              <SubclassSpellTable rows={magic.progression} entryLevel={subclass.entry_level} />
            </div>
          )}
          <DndFeatureCardList
            features={sortFeaturesByLevel(subclass.features)}
            spells={spells}
            resourceName={resourceName}
            usesColumns={usesColumns}
            emptyLabel="Aucune aptitude renseignée pour cette sous-classe."
          />
        </div>
      )}
    </div>
  );
}
