import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Save, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { RecapField, RecapGrid, RecapImage, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndImagePicker } from "@/components/compendium/dnd/DndImagePicker";
import { DndFeatureEditor, type DndFeatureEditorLabels } from "@/components/compendium/dnd/DndFeatureEditor";
import { DndFeatureRecapList } from "@/components/compendium/dnd/DndFeatureViews";
import type { DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";
import { useDndImageDraft } from "@/hooks/systems/dnd5e/compendium/useDndImageDraft";
import { useSaveDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { parseDecimal } from "@/types/dnd/equipment";
import type { DndSize, DndSpecies, DndSpeciesDraft } from "@/types/dnd/species";
import {
  DND_CREATURE_TYPES,
  DND_SIZES,
  SPECIES_SIZE_CHOICE_RULE,
  cleanSpeciesTraits,
  createEmptySpeciesDraft,
  creatureTypeLabel,
  formatSizes,
  formatSpeed,
  sortSizes,
  speciesToDraft,
  validateSpeciesBasics,
  validateSpeciesDraft,
  validateSpeciesIdentity,
  validateSpeciesTraits,
} from "@/types/dnd/species";

const TRAIT_LABELS: DndFeatureEditorLabels = {
  short: "trait",
  addLabel: "Ajouter un trait",
  emptyLabel: "Aucun trait spécial renseigné.",
  count: (n) => `${n} trait${n > 1 ? "s" : ""} spécia${n > 1 ? "ux" : "l"}.`,
  titlePlaceholder: "Titre du trait (ex: Vision dans le noir)",
  descriptionPlaceholder: "Description : ce que ce trait apporte...",
  levelHint: "Niveau de personnage à partir duquel le trait s'applique.",
};

const STEPS: { label: string; validate?: (draft: DndSpeciesDraft) => string | null }[] = [
  { label: "Espèce", validate: validateSpeciesIdentity },
  { label: "Traits d'espèce", validate: validateSpeciesBasics },
  { label: "Traits spéciaux", validate: validateSpeciesTraits },
  { label: "Récapitulatif" },
];

interface DndSpeciesWizardProps {
  onClose: () => void;
  onSuccess?: (speciesId: string) => void;
  campaignId?: string;
  /** Espèce à modifier ; absente pour une création. */
  initialData?: DndSpecies;
  /** Sorts du compendium qu'un trait peut accorder. */
  spellOptions?: DndSpellOption[];
}

// --- Briques de formulaire (mêmes styles que les autres wizards) ---

function Field({ label, hint, className = "", children }: { label: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-white/40 italic">{hint}</p>}
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
        active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15 text-[#E3CCCD]" : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
      }`}
    >
      {children}
    </button>
  );
}

const lineInput =
  "w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm outline-none transition-colors placeholder:text-white/25";

// --- Wizard ---

export function DndSpeciesWizard({ onClose, onSuccess, campaignId, initialData, spellOptions = [] }: DndSpeciesWizardProps) {
  const isEditing = !!initialData;
  const saveSpecies = useSaveDndSpecies(campaignId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndSpeciesDraft>(() => (initialData ? speciesToDraft(initialData) : createEmptySpeciesDraft()));
  const update = <K extends keyof DndSpeciesDraft>(key: K, value: DndSpeciesDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const { imageFile, imagePreview, pickImage, removeImage } = useDndImageDraft(draft.image_url, () => update("image_url", null));
  const toggleSize = (size: DndSize) =>
    update("sizes", sortSizes(draft.sizes.includes(size) ? draft.sizes.filter((s) => s !== size) : [...draft.sizes, size]));

  const spellNames = new Map(spellOptions.map((s) => [s.id, s.name]));
  const savedTraits = cleanSpeciesTraits(draft.traits);
  const speed = parseDecimal(draft.speed);
  const isLast = stepIndex === STEPS.length - 1;

  /** Avance jusqu'à `target`, en s'arrêtant sur la première étape invalide avec son message. */
  const goTo = (target: number) => {
    if (target <= stepIndex) return setStepIndex(target);
    for (let i = 0; i < target; i++) {
      const error = STEPS[i].validate?.(draft);
      if (error) {
        setStepIndex(i);
        return alert(error);
      }
    }
    setStepIndex(target);
  };

  const handleSubmit = async () => {
    const error = validateSpeciesDraft(draft);
    if (error) return alert(error);
    try {
      const id = await saveSpecies.mutateAsync({ draft, imageFile });
      onSuccess?.(id);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{isEditing ? "Modifier l'Espèce" : "Nouvelle Espèce"}</p>
          <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-0">
          {STEPS.map((s, i) => (
            <div key={s.label} className="flex items-center">
              <button
                onClick={() => goTo(i)}
                className={`flex items-center gap-2.5 transition-colors ${stepIndex === i ? "text-[#E3CCCD]" : stepIndex > i ? "text-white/60 hover:text-white/80" : "text-white/20 hover:text-white/40"}`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold border transition-all ${stepIndex === i ? "border-[#E3CCCD] bg-[#E3CCCD]/15 text-[#E3CCCD]" : stepIndex > i ? "border-white/30 bg-white/10 text-white/50" : "border-white/15 text-white/20"}`}
                >
                  {i + 1}
                </span>
                <span className="text-[11px] uppercase tracking-widest font-medium hidden sm:block">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && <div className={`w-12 h-px mx-3 transition-colors ${stepIndex > i ? "bg-white/30" : "bg-white/10"}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-7 scrollbar-thin scrollbar-thumb-white/8">
        {/* ÉTAPE 1 – Espèce */}
        {stepIndex === 0 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
              <Field label="Nom de l'espèce *">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                  autoFocus
                  placeholder="ex: Elfe, Nain, Halfelin..."
                  className="w-full bg-transparent border-b border-white/30 focus:border-[#E3CCCD]/80 py-2.5 text-white text-lg outline-none transition-colors placeholder:text-white/35"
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
                placeholder="Origines, apparence, culture, place dans le monde..."
                className="w-full h-40 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35"
              />
            </Field>

            <Field label="Illustration" hint="Facultative. Formats image courants, 5 Mo maximum.">
              <DndImagePicker previewUrl={imagePreview} onPick={pickImage} onRemove={imagePreview ? removeImage : undefined} />
            </Field>
          </div>
        )}

        {/* ÉTAPE 2 – Traits d'espèce */}
        {stepIndex === 1 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <Field label="Type de créature *">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_CREATURE_TYPES.map((t) => (
                  <Pill key={t.value} active={draft.creature_type === t.value} onClick={() => update("creature_type", t.value)}>
                    {t.label}
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="Catégorie de taille *" hint={draft.sizes.length > 1 ? `${formatSizes(draft.sizes)}. ${SPECIES_SIZE_CHOICE_RULE}` : "Cochez plusieurs tailles si le joueur peut choisir."}>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_SIZES.map((s) => (
                  <Pill key={s.value} active={draft.sizes.includes(s.value)} onClick={() => toggleSize(s.value)}>
                    {s.label}
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="Vitesse (m) *" hint="Vitesse au sol, en mètres (9 m pour la plupart des espèces).">
              <input type="text" inputMode="decimal" value={draft.speed} onChange={(e) => update("speed", e.target.value)} placeholder="ex: 9" className={`${lineInput} w-28`} />
            </Field>
          </div>
        )}

        {/* ÉTAPE 3 – Traits spéciaux */}
        {stepIndex === 2 && (
          <DndFeatureEditor features={draft.traits} onChange={(traits) => update("traits", traits)} labels={TRAIT_LABELS} spellOptions={spellOptions} />
        )}

        {/* ÉTAPE 4 – Récapitulatif */}
        {stepIndex === 3 && (
          <WizardRecap isEditing={isEditing}>
            <RecapSection title="Espèce" onEdit={() => setStepIndex(0)}>
              <RecapGrid>
                <RecapField label="Nom" value={draft.name.trim()} />
                <RecapField label="Source" value={draft.source_book.trim()} />
                <RecapField label="Visibilité" value={(isEditing ? initialData?.campaign_id : campaignId) ? "Cette campagne" : "Compendium général"} />
                <RecapField label="Description" value={draft.description.trim()} multiline wide />
                <RecapImage src={imagePreview} />
              </RecapGrid>
            </RecapSection>

            <RecapSection title="Traits d'espèce" onEdit={() => setStepIndex(1)}>
              <RecapGrid>
                <RecapField label="Type de créature" value={creatureTypeLabel(draft.creature_type)} />
                <RecapField label="Catégorie de taille" value={formatSizes(draft.sizes)} />
                <RecapField label="Vitesse" value={speed !== null && !Number.isNaN(speed) ? formatSpeed(speed) : ""} />
              </RecapGrid>
            </RecapSection>

            <RecapSection title={`Traits spéciaux (${savedTraits.length})`} onEdit={() => setStepIndex(2)}>
              <DndFeatureRecapList features={savedTraits} spellNames={spellNames} emptyLabel="Aucun trait spécial renseigné." />
            </RecapSection>
          </WizardRecap>
        )}
      </div>

      {/* FOOTER */}
      <div className="relative z-10 shrink-0 px-8 py-5 border-t border-white/8 bg-black/10 flex justify-between items-center">
        <div>
          {stepIndex > 0 && (
            <button onClick={() => setStepIndex(stepIndex - 1)} className="flex items-center gap-2 text-white/55 hover:text-white transition-colors text-[13px]">
              <ArrowLeft className="w-3.5 h-3.5" /> Précédent
            </button>
          )}
        </div>

        {!isLast ? (
          <button
            onClick={() => goTo(stepIndex + 1)}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#29206A]/60 hover:bg-[#29206A]/80 border border-[#E3CCCD]/25 hover:border-[#E3CCCD]/50 rounded-xl text-white text-[13px] transition-all active:scale-95"
          >
            Suivant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={saveSpecies.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saveSpecies.isPending ? "Sauvegarde..." : isEditing ? "Confirmer les modifications" : "Confirmer et créer l'Espèce"}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
