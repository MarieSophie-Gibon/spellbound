import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { RecapField, RecapGrid, RecapImage, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndImagePicker } from "@/components/compendium/dnd/DndImagePicker";
import { useDndImageDraft } from "@/hooks/systems/dnd5e/compendium/useDndImageDraft";
import { DndFeatureEditor, type DndFeatureEditorLabels } from "@/components/compendium/dnd/DndFeatureEditor";
import { DndFeatureRecapList } from "@/components/compendium/dnd/DndFeatureViews";
import { DndSearchPicker } from "@/components/compendium/dnd/DndSearchPicker";
import type { DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";
import { DndWizardShell, Field, Pill, Toggle, lineInput, textArea, titleInput } from "@/components/compendium/dnd/DndWizardKit";
import { resolveStep, type WizardStep } from "@/components/compendium/dnd/wizardSteps";
import { useSaveDndClass } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { DND_ABILITIES, DND_SKILLS, toggleLimited } from "@/types/dnd/backgrounds";
import type { DndClass, DndClassDraft, DndProgressionRowDraft, DndStartingEquipmentOptionDraft } from "@/types/dnd/classes";
import {
  CLASS_MAX_PRIMARY_ABILITIES,
  CLASS_SAVING_THROW_COUNT,
  DND_ARMOR_TRAININGS,
  DND_HIT_DICE,
  DND_SPELL_SLOTS_RECOVERIES,
  DND_WEAPON_TRAININGS,
  SPELL_SLOT_LEVELS,
  classDraftToPayload,
  classToDraft,
  cleanProgressionColumns,
  createEmptyClassDraft,
  createEmptyStartingItem,
  createEmptyStartingOption,
  createProgressionColumn,
  draftUsesColumns,
  formatArmorTrainings,
  formatPrimaryAbilities,
  formatSavingThrows,
  formatSkillChoices,
  formatStartingEquipment,
  formatResourceRecovery,
  formatWeaponTrainings,
  startingOptionLetter,
  validateClassBasics,
  validateClassDraft,
  validateClassFeatures,
  validateClassIdentity,
  validateClassProgression,
} from "@/types/dnd/classes";
import { DND_FEATURE_RECOVERIES } from "@/types/dnd/features";
import type { DndEquipment } from "@/types/dnd/equipment";
import { DND_EQUIPMENT_KINDS } from "@/types/dnd/equipment";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

const FEATURE_LABELS: DndFeatureEditorLabels = {
  short: "aptitude",
  addLabel: "Ajouter une aptitude",
  emptyLabel: "Aucune aptitude de classe renseignée.",
  count: (n) => `${n} aptitude${n > 1 ? "s" : ""} de classe.`,
  titlePlaceholder: "Titre de l'aptitude (ex: Rage)",
  descriptionPlaceholder: "Description : ce que cette aptitude apporte...",
  levelHint: "Niveau de personnage auquel l'aptitude est obtenue.",
};

const STEPS: WizardStep<DndClassDraft>[] = [
  { label: "Classe", validate: validateClassIdentity },
  { label: "Traits de base", validate: validateClassBasics },
  { label: "Évolution", validate: validateClassProgression },
  { label: "Aptitudes", validate: validateClassFeatures },
  { label: "Récapitulatif" },
];

interface DndClassWizardProps {
  onClose: () => void;
  onSuccess?: (classId: string) => void;
  campaignId?: string;
  /** Classe à modifier ; absente pour une création. */
  initialData?: DndClass;
  /** Sorts du compendium qu'une aptitude peut accorder. */
  spellOptions?: DndSpellOption[];
  /** Équipements du compendium, pour l'équipement de départ. */
  equipment?: DndEquipment[];
}

export function DndClassWizard({ onClose, onSuccess, campaignId, initialData, spellOptions = [], equipment = [] }: DndClassWizardProps) {
  const isEditing = !!initialData;
  const saveClass = useSaveDndClass(campaignId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndClassDraft>(() => (initialData ? classToDraft(initialData) : createEmptyClassDraft()));
  const update = <K extends keyof DndClassDraft>(key: K, value: DndClassDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const { imageFile, imagePreview, pickImage, removeImage } = useDndImageDraft(draft.image_url, () => update("image_url", null));
  const resourceName = draft.has_resource ? draft.resource_name.trim() || null : null;

  const goTo = (target: number) => {
    const { step, error } = resolveStep(STEPS, stepIndex, target, draft);
    setStepIndex(step);
    if (error) alert(error);
  };

  const handleSubmit = async () => {
    const error = validateClassDraft(draft);
    if (error) return alert(error);
    try {
      const id = await saveClass.mutateAsync({ draft, imageFile });
      onSuccess?.(id);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <DndWizardShell
      title={isEditing ? "Modifier la Classe" : "Nouvelle Classe"}
      steps={STEPS}
      stepIndex={stepIndex}
      onStepClick={goTo}
      onClose={onClose}
      onSubmit={handleSubmit}
      isPending={saveClass.isPending}
      submitLabel={isEditing ? "Confirmer les modifications" : "Confirmer et créer la Classe"}
    >
      {/* ÉTAPE 1 – Classe */}
      {stepIndex === 0 && (
        <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
            <Field label="Nom de la classe *">
              <input
                type="text"
                value={draft.name}
                onChange={(e) => update("name", e.target.value)}
                autoFocus
                placeholder="ex: Barbare, Ensorceleur, Guerrier..."
                className={titleInput}
              />
            </Field>
            <Field label="Source">
              <input type="text" value={draft.source_book} onChange={(e) => update("source_book", e.target.value)} placeholder="ex: Manuel des Joueurs" className={`${lineInput} py-3`} />
            </Field>
          </div>
          <Field label="Description">
            <textarea
              value={draft.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Ce qui définit la classe, son rôle, son style de jeu..."
              className={textArea}
            />
          </Field>

          <Field label="Illustration" hint="Facultative. Formats image courants, 5 Mo maximum.">
            <DndImagePicker previewUrl={imagePreview} onPick={pickImage} onRemove={imagePreview ? removeImage : undefined} />
          </Field>
        </div>
      )}

      {/* ÉTAPE 2 – Traits de base */}
      {stepIndex === 1 && <BasicsStep draft={draft} update={update} equipment={equipment} />}

      {/* ÉTAPE 3 – Évolution */}
      {stepIndex === 2 && <ProgressionStep draft={draft} update={update} />}

      {/* ÉTAPE 4 – Aptitudes */}
      {stepIndex === 3 && (
        <DndFeatureEditor
          features={draft.features}
          onChange={(features) => update("features", features)}
          labels={FEATURE_LABELS}
          spellOptions={spellOptions}
          resourceName={resourceName}
          usesColumns={draftUsesColumns(draft)}
          resourceHint="Pour qu'une aptitude coûte des points, définissez une ressource de classe à l'étape « Évolution »."
          showEffects
          showUpgrades
        />
      )}


      {/* ÉTAPE 5 – Récapitulatif */}
      {stepIndex === 4 && <ClassRecap draft={draft} isEditing={isEditing} campaignId={isEditing ? initialData?.campaign_id : campaignId} spellOptions={spellOptions} equipment={equipment} imagePreview={imagePreview} goTo={setStepIndex} />}
    </DndWizardShell>
  );
}

type UpdateDraft = <K extends keyof DndClassDraft>(key: K, value: DndClassDraft[K]) => void;

// ── Étape « Traits de base » ───────────────────────────────────────────

function BasicsStep({ draft, update, equipment }: { draft: DndClassDraft; update: UpdateDraft; equipment: DndEquipment[] }) {
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  return (
    <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-7">
        <Field label="Caractéristique principale *" hint={`Une, ou ${CLASS_MAX_PRIMARY_ABILITIES} au choix du joueur (ex : Force ou Dextérité).`}>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {DND_ABILITIES.map((a) => (
              <Pill key={a} active={draft.primary_abilities.includes(a)} onClick={() => update("primary_abilities", toggleLimited(draft.primary_abilities, a, CLASS_MAX_PRIMARY_ABILITIES))}>
                {DND_ABILITY_LABELS[a]}
              </Pill>
            ))}
          </div>
        </Field>

        <Field label="Dé de vie *">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {DND_HIT_DICE.map((die) => (
              <Pill key={die} active={draft.hit_die === die} onClick={() => update("hit_die", die)}>
                {die}
              </Pill>
            ))}
          </div>
        </Field>

        <Field label="Maîtrise des jets de sauvegarde *" hint={`Exactement ${CLASS_SAVING_THROW_COUNT}.`}>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {DND_ABILITIES.map((a) => (
              <Pill key={a} active={draft.saving_throws.includes(a)} onClick={() => update("saving_throws", toggleLimited(draft.saving_throws, a, CLASS_SAVING_THROW_COUNT))}>
                {DND_ABILITY_LABELS[a]}
              </Pill>
            ))}
          </div>
        </Field>

        <Field label="Formation aux armures">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {DND_ARMOR_TRAININGS.map((a) => (
              <Pill key={a.value} active={draft.armor_training.includes(a.value)} onClick={() => update("armor_training", toggle(draft.armor_training, a.value))}>
                {a.label}
              </Pill>
            ))}
          </div>
        </Field>
      </div>

      <Field label="Maîtrises de compétence" hint="Nombre de compétences que le joueur choisit, puis la liste proposée.">
        <div className="flex items-center gap-2 pt-1 text-[12px] text-white/70">
          Choisissez
          <input
            type="text"
            inputMode="numeric"
            value={draft.skill_choice_count}
            onChange={(e) => update("skill_choice_count", e.target.value)}
            aria-label="Nombre de compétences au choix"
            className="w-10 bg-transparent border-b border-white/25 focus:border-[#E3CCCD]/60 py-0.5 text-center text-sm text-white outline-none"
          />
          compétence(s) parmi :
          <button
            type="button"
            onClick={() => update("skill_options", draft.skill_options.length === DND_SKILLS.length ? [] : DND_SKILLS.map((s) => s.value))}
            className="ml-auto text-[11px] text-[#E3CCCD]/70 hover:text-[#E3CCCD]"
          >
            {draft.skill_options.length === DND_SKILLS.length ? "Tout décocher" : "Toutes"}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-2">
          {DND_SKILLS.map((s) => (
            <Pill key={s.value} active={draft.skill_options.includes(s.value)} onClick={() => update("skill_options", toggle(draft.skill_options, s.value))}>
              {s.label}
            </Pill>
          ))}
        </div>
      </Field>

      <Field label="Maîtrises d'arme">
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {DND_WEAPON_TRAININGS.map((w) => (
            <Pill key={w.value} active={draft.weapon_trainings.includes(w.value)} onClick={() => update("weapon_trainings", toggle(draft.weapon_trainings, w.value))}>
              {w.label}
            </Pill>
          ))}
        </div>
        <input
          type="text"
          value={draft.weapon_note}
          onChange={(e) => update("weapon_note", e.target.value)}
          placeholder="Précision facultative (ex: armes de guerre dotées de la propriété Légère)"
          className={`${lineInput} mt-2`}
        />
      </Field>

      <StartingEquipmentEditor options={draft.starting_equipment} onChange={(v) => update("starting_equipment", v)} equipment={equipment} />

      <div className="border-t border-white/8 pt-6">
        <Field label="Magie" hint="Ajoute les sorts mineurs, sorts préparés et emplacements de sorts au tableau d'évolution.">
          <Toggle checked={draft.is_spellcaster} onChange={(v) => update("is_spellcaster", v)}>
            La classe lance des sorts
          </Toggle>
          {draft.is_spellcaster && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2">
              <span className="text-[11px] text-white/50 mr-1">Caractéristique d'incantation :</span>
              {DND_ABILITIES.map((a) => (
                <Pill key={a} active={draft.spellcasting_ability === a} onClick={() => update("spellcasting_ability", a)}>
                  {DND_ABILITY_LABELS[a]}
                </Pill>
              ))}
            </div>
          )}
          {draft.is_spellcaster && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2" role="group" aria-label="Récupération des emplacements de sorts">
              <span className="text-[11px] text-white/50 mr-1">Emplacements de sorts récupérés :</span>
              {DND_SPELL_SLOTS_RECOVERIES.map((r) => (
                <Pill key={r.value} active={draft.spell_slots_recovery === r.value} onClick={() => update("spell_slots_recovery", r.value)}>
                  {r.label}
                </Pill>
              ))}
            </div>
          )}
        </Field>
      </div>
    </div>
  );
}

const kindOrder = (e: DndEquipment) => DND_EQUIPMENT_KINDS.findIndex((k) => k.value === e.kind);
const byKindThenName = (a: DndEquipment, b: DndEquipment) => kindOrder(a) - kindOrder(b) || a.name.localeCompare(b.name, "fr");
const kindLabel = (e: DndEquipment) => DND_EQUIPMENT_KINDS.find((k) => k.value === e.kind)?.plural ?? "";
const kindSingular = (e: DndEquipment) => DND_EQUIPMENT_KINDS.find((k) => k.value === e.kind)?.label ?? "";

function StartingEquipmentEditor({
  options,
  onChange,
  equipment,
}: {
  options: DndStartingEquipmentOptionDraft[];
  onChange: (options: DndStartingEquipmentOptionDraft[]) => void;
  equipment: DndEquipment[];
}) {
  const setOption = (index: number, patch: Partial<DndStartingEquipmentOptionDraft>) => onChange(options.map((o, i) => (i === index ? { ...o, ...patch } : o)));

  return (
    <Field label="Équipement de départ" hint="Un ou plusieurs choix (A, B…) ; chacun regroupe des objets du compendium et/ou de l'or.">
      <div className="space-y-3 pt-1">
        {options.map((option, oi) => {
          const letter = startingOptionLetter(oi);
          return (
            <div key={option.key} className="rounded-xl border border-white/10 bg-white/3 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-widest text-[#E3CCCD]/70">Choix {letter}</span>
                <button
                  type="button"
                  onClick={() => onChange(options.filter((_, i) => i !== oi))}
                  aria-label={`Supprimer le choix ${letter}`}
                  className="p-1 text-white/30 hover:text-[#ff6b6b] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {option.items.map((item, ii) => (
                <div key={item.key} className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={item.quantity}
                    onChange={(e) => setOption(oi, { items: option.items.map((it, j) => (j === ii ? { ...it, quantity: e.target.value } : it)) })}
                    aria-label={`Quantité, choix ${letter}, objet ${ii + 1}`}
                    className="w-10 bg-transparent border-b border-white/25 focus:border-[#E3CCCD]/60 py-0.5 text-center text-sm text-white outline-none"
                  />
                  <span className="text-white/40 text-[12px]">×</span>
                  <DndSearchPicker
                    items={equipment}
                    value={item.equipment_id}
                    onChange={(id) => setOption(oi, { items: option.items.map((it, j) => (j === ii ? { ...it, equipment_id: id } : it)) })}
                    label={`Équipement, choix ${letter}, objet ${ii + 1}`}
                    compare={byKindThenName}
                    groupLabel={kindLabel}
                    selectedMeta={kindSingular}
                    placeholder="Rechercher un équipement…"
                    emptyLabel="Aucun équipement dans le compendium."
                    noMatchLabel="Aucun équipement ne correspond."
                    missingLabel="Équipement introuvable"
                    className="flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => setOption(oi, { items: option.items.filter((_, j) => j !== ii) })}
                    aria-label={`Retirer l'objet ${ii + 1} du choix ${letter}`}
                    className="p-1 text-white/30 hover:text-[#ff6b6b] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setOption(oi, { items: [...option.items, createEmptyStartingItem()] })}
                  className="flex items-center gap-1 text-[11px] text-[#E3CCCD]/70 hover:text-[#E3CCCD]"
                >
                  <Plus className="w-3 h-3" /> Objet
                </button>
                <label className="flex items-center gap-2 text-[12px] text-white/60">
                  Or :
                  <input
                    type="text"
                    inputMode="decimal"
                    value={option.gold}
                    onChange={(e) => setOption(oi, { gold: e.target.value })}
                    placeholder="—"
                    aria-label={`Or, choix ${letter}`}
                    className="w-16 bg-transparent border-b border-white/25 focus:border-[#E3CCCD]/60 py-0.5 text-center text-sm text-white outline-none placeholder:text-white/25"
                  />
                  po
                </label>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => onChange([...options, createEmptyStartingOption()])}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/25 text-[12px] text-white/75 hover:bg-white/5"
        >
          <Plus className="w-3.5 h-3.5" /> Ajouter un choix ({startingOptionLetter(options.length)})
        </button>
      </div>
    </Field>
  );
}

// ── Étape « Évolution » ────────────────────────────────────────────────

/** Ressource de classe : nom et récupération. Sa colonne apparaît dans le tableau d'évolution. */
function ResourceSettings({ draft, update }: { draft: DndClassDraft; update: UpdateDraft }) {
  return (
    <div className="rounded-xl border border-[#E3CCCD]/20 bg-[#29206A]/25 px-4 py-3 space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-[10px] uppercase tracking-[0.15em] text-white/60">Ressource de classe</span>
        <Toggle checked={draft.has_resource} onChange={(v) => update("has_resource", v)}>
          La classe a une ressource
        </Toggle>
        {draft.has_resource && (
          <input
            type="text"
            value={draft.resource_name}
            onChange={(e) => update("resource_name", e.target.value)}
            autoFocus={!draft.resource_name}
            placeholder="Nom (ex: Points de sorcellerie)"
            aria-label="Nom de la ressource"
            className={`${lineInput} flex-1 min-w-48`}
          />
        )}
      </div>
      {draft.has_resource && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2" role="group" aria-label="Récupération de la ressource">
          <span className="text-[10px] uppercase tracking-[0.15em] text-white/50">Récupération</span>
          {DND_FEATURE_RECOVERIES.filter((r) => r.value !== "repos_long_partiel").map((r) => (
            <Pill key={r.value} active={draft.resource_recovery === r.value} onClick={() => update("resource_recovery", r.value)}>
              {r.value === "repos_court" ? "Tout, au repos court ou long" : "Tout, au repos long"}
            </Pill>
          ))}
          {draft.resource_recovery === "repos_long" && (
            <label className="flex items-center gap-2 text-[12px] text-white/60">
              et
              <input
                type="text"
                inputMode="numeric"
                value={draft.resource_short_rest_regain}
                onChange={(e) => update("resource_short_rest_regain", e.target.value)}
                placeholder="—"
                aria-label="Points récupérés à chaque repos court"
                className="w-10 bg-transparent border-b border-white/25 focus:border-[#E3CCCD]/60 py-0.5 text-center text-sm text-white outline-none placeholder:text-white/25"
              />
              au repos court (facultatif)
            </label>
          )}
        </div>
      )}
      <p className="text-[11px] text-white/40 italic">
        Ex : Rages (1 au repos court, toutes au repos long), Points de sorcellerie (repos long), Points de focalisation (repos court ou long). Son
        maximum par niveau se saisit dans sa colonne du tableau ci-dessous ; les aptitudes peuvent ensuite coûter des points ou y lire leurs utilisations.
      </p>
    </div>
  );
}

const cellInput =
  "w-full min-w-8 bg-transparent border-b border-white/10 focus:border-[#E3CCCD]/60 py-0.5 text-center text-[12px] text-white outline-none placeholder:text-white/20";

function ProgressionStep({ draft, update }: { draft: DndClassDraft; update: UpdateDraft }) {
  const columns = draft.progression_columns;
  const setRow = (level: number, patch: Partial<DndProgressionRowDraft>) =>
    update(
      "progression",
      draft.progression.map((r) => (r.level === level ? { ...r, ...patch } : r)),
    );
  const head = "px-1.5 py-1.5 text-[9px] uppercase tracking-wider text-[#E3CCCD]/60 font-medium text-center whitespace-nowrap";

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 fade-in">
      <ResourceSettings draft={draft} update={update} />
      <Field label="Autres bonus" hint="Colonnes libres du tableau (ex : Dégâts de rage, Arts martiaux, Attaque sournoise).">
        <div className="space-y-2 pt-1">
          {columns.map((column, i) => (
            <div key={column.key} className="flex items-center gap-2">
              <input
                type="text"
                value={column.label}
                onChange={(e) => update("progression_columns", columns.map((c, j) => (j === i ? { ...c, label: e.target.value } : c)))}
                placeholder="Nom de la colonne (ex: Dégâts de rage)"
                aria-label={`Nom de la colonne ${i + 1}`}
                className={`${lineInput} max-w-sm`}
              />
              <button
                type="button"
                onClick={() => update("progression_columns", columns.filter((_, j) => j !== i))}
                aria-label={`Supprimer la colonne ${column.label || i + 1}`}
                className="p-1 text-white/30 hover:text-[#ff6b6b] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => update("progression_columns", [...columns, createProgressionColumn()])}
            className="flex items-center gap-1 text-[11px] text-[#E3CCCD]/70 hover:text-[#E3CCCD]"
          >
            <Plus className="w-3 h-3" /> Ajouter une colonne
          </button>
        </div>
      </Field>

      {!draft.is_spellcaster && (
        <p className="text-[11px] text-white/40 italic">La magie s'active à l'étape « Traits de base ».</p>
      )}

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full border-collapse">
          <thead className="bg-[#29206A]/40">
            <tr>
              <th className={head}>Niv.</th>
              <th className={head}>Maîtrise</th>
              {draft.has_resource && <th className={head}>{draft.resource_name.trim() || "Ressource"}</th>}
              {columns.map((c) => (
                <th key={c.key} className={head}>
                  {c.label.trim() || "—"}
                </th>
              ))}
              {draft.is_spellcaster && (
                <>
                  <th className={head}>Sorts mineurs</th>
                  <th className={head}>Sorts préparés</th>
                  {SPELL_SLOT_LEVELS.map((l) => (
                    <th key={l} className={head} title={`Emplacements de niveau ${l}`}>
                      {l}
                    </th>
                  ))}
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {draft.progression.map((row) => (
              <tr key={row.level} className="border-t border-white/5 odd:bg-white/2">
                <td className="px-1.5 py-1 text-center text-[12px] text-white/70">{row.level}</td>
                <td className="px-1.5 py-1">
                  <input
                    value={row.proficiency_bonus}
                    onChange={(e) => setRow(row.level, { proficiency_bonus: e.target.value })}
                    inputMode="numeric"
                    aria-label={`Bonus de maîtrise, niveau ${row.level}`}
                    className={cellInput}
                  />
                </td>
                {draft.has_resource && (
                  <td className="px-1.5 py-1">
                    <input
                      value={row.resources}
                      onChange={(e) => setRow(row.level, { resources: e.target.value })}
                      inputMode="numeric"
                      placeholder="—"
                      aria-label={`Ressource, niveau ${row.level}`}
                      className={cellInput}
                    />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} className="px-1.5 py-1">
                    <input
                      value={row.extras[c.key] ?? ""}
                      onChange={(e) => setRow(row.level, { extras: { ...row.extras, [c.key]: e.target.value } })}
                      placeholder="—"
                      aria-label={`${c.label || "Colonne"}, niveau ${row.level}`}
                      className={cellInput}
                    />
                  </td>
                ))}
                {draft.is_spellcaster && (
                  <>
                    <td className="px-1.5 py-1">
                      <input
                        value={row.cantrips}
                        onChange={(e) => setRow(row.level, { cantrips: e.target.value })}
                        inputMode="numeric"
                        placeholder="—"
                        aria-label={`Sorts mineurs, niveau ${row.level}`}
                        className={cellInput}
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        value={row.prepared}
                        onChange={(e) => setRow(row.level, { prepared: e.target.value })}
                        inputMode="numeric"
                        placeholder="—"
                        aria-label={`Sorts préparés, niveau ${row.level}`}
                        className={cellInput}
                      />
                    </td>
                    {SPELL_SLOT_LEVELS.map((l, i) => (
                      <td key={l} className="px-1 py-1">
                        <input
                          value={row.slots[i] ?? ""}
                          onChange={(e) => setRow(row.level, { slots: row.slots.map((s, j) => (j === i ? e.target.value : s)) })}
                          inputMode="numeric"
                          placeholder="—"
                          aria-label={`Emplacements de niveau ${l}, niveau ${row.level}`}
                          className={cellInput}
                        />
                      </td>
                    ))}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Récapitulatif ──────────────────────────────────────────────────────

function ClassRecap({
  draft,
  isEditing,
  campaignId,
  spellOptions,
  equipment,
  imagePreview,
  goTo,
}: {
  draft: DndClassDraft;
  imagePreview: string | null;
  isEditing: boolean;
  campaignId?: string | null;
  spellOptions: DndSpellOption[];
  equipment: DndEquipment[];
  goTo: (step: number) => void;
}) {
  const saved = classDraftToPayload(draft);
  const spellNames = new Map(spellOptions.map((s) => [s.id, s.name]));
  const equipmentNames = new Map(equipment.map((e) => [e.id, e.name]));
  const columns = cleanProgressionColumns(draft.progression_columns);
  const tableParts = [
    saved.resource_name,
    ...columns.map((c) => c.label),
    saved.is_spellcaster ? "sorts mineurs, sorts préparés et emplacements de sorts" : null,
  ].filter(Boolean);

  return (
    <WizardRecap isEditing={isEditing}>
      <RecapSection title="Classe" onEdit={() => goTo(0)}>
        <RecapGrid>
          <RecapField label="Nom" value={saved.name} />
          <RecapField label="Source" value={saved.source_book ?? ""} />
          <RecapField label="Visibilité" value={campaignId ? "Cette campagne" : "Compendium général"} />
          <RecapField label="Description" value={saved.description ?? ""} multiline wide />
          <RecapImage src={imagePreview} />
        </RecapGrid>
      </RecapSection>

      <RecapSection title="Traits de base" onEdit={() => goTo(1)}>
        <RecapGrid>
          <RecapField label="Caractéristique principale" value={formatPrimaryAbilities(saved.primary_abilities)} />
          <RecapField label="Dé de vie" value={saved.hit_die} />
          <RecapField label="Jets de sauvegarde" value={formatSavingThrows(saved.saving_throw_proficiencies)} />
          <RecapField label="Compétences" value={formatSkillChoices(saved.skill_choices_count, saved.skill_options)} wide />
          <RecapField label="Armes" value={formatWeaponTrainings(saved.weapon_proficiencies, saved.weapon_proficiency_note)} />
          <RecapField label="Armures" value={formatArmorTrainings(saved.armor_training)} />
          <RecapField label="Équipement de départ" value={formatStartingEquipment(saved.starting_equipment_options, equipmentNames)} wide />
          <RecapField label="Ressource" value={saved.resource_name ? `${saved.resource_name} — ${formatResourceRecovery(saved).toLowerCase()}` : ""} />
          <RecapField
            label="Magie"
            value={
              saved.is_spellcaster && saved.spellcasting_ability
                ? `Oui (${DND_ABILITY_LABELS[saved.spellcasting_ability]}) — emplacements ${saved.spell_slots_recovery === "repos_court" ? "récupérés au repos court" : "récupérés au repos long"}`
                : "Non"
            }
          />
        </RecapGrid>
      </RecapSection>

      <RecapSection title="Tableau d'évolution" onEdit={() => goTo(2)}>
        <p className="text-[13px] text-white/75">
          Niveaux 1 à 20 : bonus de maîtrise{tableParts.length ? `, ${tableParts.join(", ")}` : ""}.
        </p>
      </RecapSection>

      <RecapSection title={`Aptitudes (${saved.features.length})`} onEdit={() => goTo(3)}>
        <DndFeatureRecapList features={saved.features} spellNames={spellNames} resourceName={saved.resource_name} usesColumns={draftUsesColumns(draft)} emptyLabel="Aucune aptitude de classe renseignée." />
      </RecapSection>
    </WizardRecap>
  );
}
