import { useState } from "react";
import { RecapField, RecapGrid, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndFeatureEditor, type DndFeatureEditorLabels } from "@/components/compendium/dnd/DndFeatureEditor";
import { DndFeatureRecapList } from "@/components/compendium/dnd/DndFeatureViews";
import type { DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";
import { SpellHeadCells, SpellRowCells, SubclassSpellTable, spellTableHead } from "@/components/compendium/dnd/classes/DndSpellTable";
import { AppSelect } from "@/components/ui/AppSelect";
import { DndWizardShell, Field, Pill, Toggle, lineInput, textArea, titleInput } from "@/components/compendium/dnd/DndWizardKit";
import { resolveStep, type WizardStep } from "@/components/compendium/dnd/wizardSteps";
import { useSaveDndSubclass } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { DND_ABILITIES } from "@/types/dnd/backgrounds";
import type { DndClass, DndSpellRowDraft, DndSubclass, DndSubclassDraft } from "@/types/dnd/classes";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";
import {
  DND_SPELL_SLOTS_RECOVERIES,
  SPELL_SLOT_LEVELS,
  classUsesColumns,
  createEmptySubclassDraft,
  subclassDraftToPayload,
  subclassToDraft,
  validateSubclassDraft,
  validateSubclassFeatures,
  validateSubclassIdentity,
  validateSubclassSpellcasting,
} from "@/types/dnd/classes";

const FEATURE_LABELS: DndFeatureEditorLabels = {
  short: "aptitude",
  addLabel: "Ajouter une aptitude",
  emptyLabel: "Aucune aptitude de sous-classe renseignée.",
  count: (n) => `${n} aptitude${n > 1 ? "s" : ""} de sous-classe.`,
  titlePlaceholder: "Titre de l'aptitude (ex: Frénésie)",
  descriptionPlaceholder: "Description : ce que cette aptitude apporte...",
  levelHint: "Niveau de personnage auquel l'aptitude est obtenue.",
};

type SubclassStep = WizardStep<DndSubclassDraft> & { id: "identity" | "magic" | "features" | "recap" };

const STEPS: SubclassStep[] = [
  { id: "identity", label: "Sous-classe", validate: validateSubclassIdentity },
  { id: "magic", label: "Magie", validate: validateSubclassSpellcasting },
  { id: "features", label: "Aptitudes", validate: validateSubclassFeatures },
  { id: "recap", label: "Récapitulatif" },
];

interface DndSubclassWizardProps {
  /** Classe parente : son nom et sa ressource (coût en points des aptitudes). */
  parentClass: DndClass;
  /** Classes du compendium : choix de la liste de sorts d'une sous-classe magique. */
  classes: DndClass[];
  onClose: () => void;
  /** Sous-classe à modifier ; absente pour une création. */
  initialData?: DndSubclass;
  spellOptions?: DndSpellOption[];
  /** Campagne ouverte : une nouvelle sous-classe lui est réservée. */
  campaignId?: string;
}

export function DndSubclassWizard({ parentClass, classes, onClose, initialData, spellOptions = [], campaignId }: DndSubclassWizardProps) {
  const isEditing = !!initialData;
  const saveSubclass = useSaveDndSubclass(campaignId);
  const isCampaignScoped = !!(isEditing ? initialData?.campaign_id : campaignId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndSubclassDraft>(() => (initialData ? subclassToDraft(initialData) : createEmptySubclassDraft(parentClass.id)));
  const update = <K extends keyof DndSubclassDraft>(key: K, value: DndSubclassDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  // Une classe magique a déjà son tableau de sorts : l'étape « Magie » ne concerne que les autres.
  const steps = STEPS.filter((s) => s.id !== "magic" || !parentClass.is_spellcaster);
  const step = steps[stepIndex].id;
  const editStep = (id: SubclassStep["id"]) => () => setStepIndex(steps.findIndex((s) => s.id === id));

  const goTo = (target: number) => {
    const { step: next, error } = resolveStep(steps, stepIndex, target, draft);
    setStepIndex(next);
    if (error) alert(error);
  };

  const handleSubmit = async () => {
    const error = validateSubclassDraft(draft);
    if (error) return alert(error);
    try {
      await saveSubclass.mutateAsync(draft);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const saved = step === "recap" ? subclassDraftToPayload(draft) : null;

  return (
    <DndWizardShell
      title={`${parentClass.name} · ${isEditing ? "Modifier la sous-classe" : "Nouvelle sous-classe"}`}
      steps={steps}
      stepIndex={stepIndex}
      onStepClick={goTo}
      onClose={onClose}
      onSubmit={handleSubmit}
      isPending={saveSubclass.isPending}
      submitLabel={isEditing ? "Confirmer les modifications" : "Confirmer et créer la sous-classe"}
    >
      {step === "identity" && (
        <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem_14rem] gap-x-8 gap-y-6">
            <Field label="Nom de la sous-classe *">
              <input
                type="text"
                value={draft.name}
                onChange={(e) => update("name", e.target.value)}
                autoFocus
                placeholder="ex: Voie du Berserker"
                className={titleInput}
              />
            </Field>
            <Field label="Niveau *" hint="Niveau d'accès.">
              <input type="text" inputMode="numeric" value={draft.entry_level} onChange={(e) => update("entry_level", e.target.value)} className={`${lineInput} py-3`} />
            </Field>
            <Field label="Source">
              <input type="text" value={draft.source_book} onChange={(e) => update("source_book", e.target.value)} placeholder="ex: Manuel des Joueurs" className={`${lineInput} py-3`} />
            </Field>
          </div>
          <Field label="Description">
            <textarea value={draft.description} onChange={(e) => update("description", e.target.value)} placeholder="Philosophie, style, origine de la sous-classe..." className={textArea} />
          </Field>
        </div>
      )}

      {step === "magic" && <MagicStep draft={draft} update={update} parentClass={parentClass} classes={classes} />}

      {step === "features" && (
        <DndFeatureEditor
          features={draft.features}
          onChange={(features) => update("features", features)}
          labels={FEATURE_LABELS}
          spellOptions={spellOptions}
          resourceName={parentClass.resource_name}
          usesColumns={classUsesColumns(parentClass)}
          resourceHint={`La classe ${parentClass.name} n'a pas de ressource : ajoutez-en une à l'étape « Évolution » de la classe pour qu'une aptitude coûte des points.`}
          showEffects
          showUpgrades
          intro={
            parentClass.resource_name && (
              <p className="rounded-xl border border-[#E3CCCD]/20 bg-[#29206A]/25 px-4 py-2.5 text-[12px] text-white/70">
                Ressource de la classe : <span className="text-[#E3CCCD]">{parentClass.resource_name}</span>. Une aptitude active peut coûter des points de
                cette ressource.
              </p>
            )
          }
        />
      )}

      {saved && (
        <WizardRecap isEditing={isEditing}>
          <RecapSection title="Sous-classe" onEdit={editStep("identity")}>
            <RecapGrid>
              <RecapField label="Nom" value={saved.name} />
              <RecapField label="Classe" value={parentClass.name} />
              <RecapField label="Visibilité" value={isCampaignScoped ? "Cette campagne uniquement" : "Compendium général"} />
              <RecapField label="Niveau d'accès" value={String(saved.entry_level)} />
              <RecapField label="Source" value={saved.source_book ?? ""} />
              <RecapField label="Description" value={saved.description ?? ""} multiline wide />
            </RecapGrid>
          </RecapSection>
          {!parentClass.is_spellcaster && (
            <RecapSection title="Magie" onEdit={editStep("magic")}>
              {saved.spellcasting ? (
                <div className="space-y-3">
                  <RecapGrid>
                    <RecapField label="Caractéristique d'incantation" value={DND_ABILITY_LABELS[saved.spellcasting.ability]} />
                    <RecapField label="Liste de sorts" value={classes.find((c) => c.id === saved.spellcasting?.spell_list_class_id)?.name ?? "Classe introuvable"} />
                    <RecapField label="Emplacements récupérés" value={DND_SPELL_SLOTS_RECOVERIES.find((r) => r.value === saved.spellcasting?.slots_recovery)?.label ?? ""} />
                  </RecapGrid>
                  <SubclassSpellTable rows={saved.spellcasting.progression} entryLevel={saved.entry_level} />
                </div>
              ) : (
                <p className="text-[12px] text-white/30 italic">La sous-classe n'ajoute pas de magie.</p>
              )}
            </RecapSection>
          )}
          <RecapSection title={`Aptitudes (${saved.features.length})`} onEdit={editStep("features")}>
            <DndFeatureRecapList
              features={saved.features}
              spellNames={new Map(spellOptions.map((s) => [s.id, s.name]))}
              resourceName={parentClass.resource_name}
              usesColumns={classUsesColumns(parentClass)}
              emptyLabel="Aucune aptitude de sous-classe renseignée."
            />
          </RecapSection>
        </WizardRecap>
      )}
    </DndWizardShell>
  );
}

type UpdateDraft = <K extends keyof DndSubclassDraft>(key: K, value: DndSubclassDraft[K]) => void;

/** Magie apportée à une classe qui n'en a pas : caractéristique, liste de sorts et tableau par niveau. */
function MagicStep({ draft, update, parentClass, classes }: { draft: DndSubclassDraft; update: UpdateDraft; parentClass: DndClass; classes: DndClass[] }) {
  const setRow = (level: number, patch: Partial<DndSpellRowDraft>) =>
    update(
      "spell_progression",
      draft.spell_progression.map((r) => (r.level === level ? { ...r, ...patch } : r)),
    );
  // L'étape précédente garantit un niveau d'accès valide.
  const entryLevel = Number(draft.entry_level);

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 fade-in">
      <Field label="Magie" hint={`La classe ${parentClass.name} est sans magie : la sous-classe peut en apporter (ex : Chevalier occulte).`}>
        <Toggle checked={draft.has_spellcasting} onChange={(v) => update("has_spellcasting", v)}>
          La sous-classe lance des sorts
        </Toggle>
      </Field>

      {draft.has_spellcasting && (
        <>
          <Field label="Caractéristique d'incantation *">
            <div className="flex flex-wrap gap-1.5">
              {DND_ABILITIES.map((a) => (
                <Pill key={a} active={draft.spellcasting_ability === a} onClick={() => update("spellcasting_ability", a)}>
                  {DND_ABILITY_LABELS[a]}
                </Pill>
              ))}
            </div>
          </Field>

          <Field label="Liste de sorts *" hint="Classe dont le personnage choisit les sorts (ex : Magicien pour le Chevalier occulte).">
            <AppSelect
              variant="box"
              value={draft.spell_list_class_id ?? ""}
              onValueChange={(v) => update("spell_list_class_id", v || null)}
              aria-label="Classe dont la liste de sorts est utilisée"
              className="w-64!"
              options={[{ value: "", label: "Choisir une classe…", muted: true }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
            />
          </Field>

          <Field label="Emplacements de sorts récupérés">
            <div className="flex flex-wrap gap-1.5">
              {DND_SPELL_SLOTS_RECOVERIES.map((r) => (
                <Pill key={r.value} active={draft.spell_slots_recovery === r.value} onClick={() => update("spell_slots_recovery", r.value)}>
                  {r.label}
                </Pill>
              ))}
            </div>
          </Field>

          <Field label="Niveau de sort maximum" hint="Nombre de colonnes d'emplacements du tableau.">
            <div className="flex flex-wrap gap-1.5">
              {SPELL_SLOT_LEVELS.map((l) => (
                <Pill key={l} active={draft.max_slot_level === l} onClick={() => update("max_slot_level", l)} label={`Sorts jusqu'au niveau ${l}`}>
                  {l}
                </Pill>
              ))}
            </div>
          </Field>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full border-collapse">
              <thead className="bg-[#29206A]/40">
                <tr>
                  <th className={spellTableHead}>Niv.</th>
                  <SpellHeadCells maxSlotLevel={draft.max_slot_level} />
                </tr>
              </thead>
              <tbody>
                {draft.spell_progression
                  .filter((row) => row.level >= entryLevel)
                  .map((row) => (
                    <tr key={row.level} className="border-t border-white/5 odd:bg-white/2">
                      <td className="px-1.5 py-1 text-center text-[12px] text-white/70">{row.level}</td>
                      <SpellRowCells row={row} onChange={(patch) => setRow(row.level, patch)} maxSlotLevel={draft.max_slot_level} />
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
