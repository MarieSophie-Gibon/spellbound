import { useState } from "react";
import { RecapField, RecapGrid, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndFeatureEditor, type DndFeatureEditorLabels } from "@/components/compendium/dnd/DndFeatureEditor";
import { DndFeatureRecapList } from "@/components/compendium/dnd/DndFeatureViews";
import type { DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";
import { DndWizardShell, Field, lineInput, textArea, titleInput } from "@/components/compendium/dnd/DndWizardKit";
import { resolveStep, type WizardStep } from "@/components/compendium/dnd/wizardSteps";
import { useSaveDndSubclass } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import type { DndClass, DndSubclass, DndSubclassDraft } from "@/types/dnd/classes";
import {
  classUsesColumns,
  createEmptySubclassDraft,
  subclassDraftToPayload,
  subclassToDraft,
  validateSubclassDraft,
  validateSubclassFeatures,
  validateSubclassIdentity,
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

const STEPS: WizardStep<DndSubclassDraft>[] = [
  { label: "Sous-classe", validate: validateSubclassIdentity },
  { label: "Aptitudes", validate: validateSubclassFeatures },
  { label: "Récapitulatif" },
];

interface DndSubclassWizardProps {
  /** Classe parente : son nom et sa ressource (coût en points des aptitudes). */
  parentClass: DndClass;
  onClose: () => void;
  /** Sous-classe à modifier ; absente pour une création. */
  initialData?: DndSubclass;
  spellOptions?: DndSpellOption[];
  /** Campagne ouverte : une nouvelle sous-classe lui est réservée. */
  campaignId?: string;
}

export function DndSubclassWizard({ parentClass, onClose, initialData, spellOptions = [], campaignId }: DndSubclassWizardProps) {
  const isEditing = !!initialData;
  const saveSubclass = useSaveDndSubclass(campaignId);
  const isCampaignScoped = !!(isEditing ? initialData?.campaign_id : campaignId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndSubclassDraft>(() => (initialData ? subclassToDraft(initialData) : createEmptySubclassDraft(parentClass.id)));
  const update = <K extends keyof DndSubclassDraft>(key: K, value: DndSubclassDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const goTo = (target: number) => {
    const { step, error } = resolveStep(STEPS, stepIndex, target, draft);
    setStepIndex(step);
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

  const saved = stepIndex === 2 ? subclassDraftToPayload(draft) : null;

  return (
    <DndWizardShell
      title={`${parentClass.name} · ${isEditing ? "Modifier la sous-classe" : "Nouvelle sous-classe"}`}
      steps={STEPS}
      stepIndex={stepIndex}
      onStepClick={goTo}
      onClose={onClose}
      onSubmit={handleSubmit}
      isPending={saveSubclass.isPending}
      submitLabel={isEditing ? "Confirmer les modifications" : "Confirmer et créer la sous-classe"}
    >
      {stepIndex === 0 && (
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

      {stepIndex === 1 && (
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
          <RecapSection title="Sous-classe" onEdit={() => setStepIndex(0)}>
            <RecapGrid>
              <RecapField label="Nom" value={saved.name} />
              <RecapField label="Classe" value={parentClass.name} />
              <RecapField label="Visibilité" value={isCampaignScoped ? "Cette campagne uniquement" : "Compendium général"} />
              <RecapField label="Niveau d'accès" value={String(saved.entry_level)} />
              <RecapField label="Source" value={saved.source_book ?? ""} />
              <RecapField label="Description" value={saved.description ?? ""} multiline wide />
            </RecapGrid>
          </RecapSection>
          <RecapSection title={`Aptitudes (${saved.features.length})`} onEdit={() => setStepIndex(1)}>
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
