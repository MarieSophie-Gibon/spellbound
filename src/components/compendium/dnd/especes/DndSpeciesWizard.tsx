import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Plus, Save, Trash2, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { RecapField, RecapGrid, RecapImage, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndImagePicker } from "@/components/compendium/dnd/DndImagePicker";
import { useDndImageDraft } from "@/hooks/systems/dnd5e/compendium/useDndImageDraft";
import { useSaveDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { parseDecimal } from "@/types/dnd/equipment";
import { DndSpellPicker, type DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";
import type { DndSize, DndSpecies, DndSpeciesDraft, DndSpeciesTraitDraft, DndTraitOptionDraft } from "@/types/dnd/species";
import {
  DND_CREATURE_TYPES,
  DND_SIZES,
  DND_TRAIT_ACTIVATIONS,
  DND_TRAIT_RECOVERIES,
  SPECIES_SIZE_CHOICE_RULE,
  formatTraitUsage,
  cleanSpeciesTraits,
  createEmptySpeciesDraft,
  createEmptyTrait,
  createEmptyTraitOption,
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

  const updateTrait = (key: string, patch: Partial<DndSpeciesTraitDraft>) =>
    setDraft((d) => ({ ...d, traits: d.traits.map((t) => (t.key === key ? { ...t, ...patch } : t)) }));
  const addTrait = () => setDraft((d) => ({ ...d, traits: [...d.traits, createEmptyTrait()] }));
  const removeTrait = (key: string) => setDraft((d) => ({ ...d, traits: d.traits.filter((t) => t.key !== key) }));
  const updateOptions = (traitKey: string, change: (options: DndTraitOptionDraft[]) => DndTraitOptionDraft[]) =>
    setDraft((d) => ({ ...d, traits: d.traits.map((t) => (t.key === traitKey ? { ...t, options: change(t.options) } : t)) }));
  const addOption = (traitKey: string) => updateOptions(traitKey, (options) => [...options, createEmptyTraitOption()]);
  const updateOption = (traitKey: string, optionKey: string, patch: Partial<DndTraitOptionDraft>) =>
    updateOptions(traitKey, (options) => options.map((o) => (o.key === optionKey ? { ...o, ...patch } : o)));
  const removeOption = (traitKey: string, optionKey: string) => updateOptions(traitKey, (options) => options.filter((o) => o.key !== optionKey));
  const toggleSize = (size: DndSize) =>
    update("sizes", sortSizes(draft.sizes.includes(size) ? draft.sizes.filter((s) => s !== size) : [...draft.sizes, size]));

  const spellsById = new Map(spellOptions.map((s) => [s.id, s]));
  /** Relie un sort ; un trait encore sans titre prend le nom du sort. */
  const pickSpell = (trait: DndSpeciesTraitDraft, spellId: string | null) =>
    updateTrait(trait.key, { spell_id: spellId, ...(spellId && !trait.title.trim() ? { title: spellsById.get(spellId)?.name ?? "" } : {}) });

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
          <div className="space-y-3 animate-in slide-in-from-right-4 fade-in">
            {/* Barre collante : le bouton d'ajout reste visible quand on fait défiler une longue liste de traits. */}
            <div className="sticky -top-7 z-20 -mx-8 -mt-7 px-8 pt-7 pb-3 mb-2 flex items-center justify-between bg-[#2b2a6e]/85 backdrop-blur-md border-b border-white/8">
              <p className="text-[11px] text-white/50 italic">
                {savedTraits.length === 0 ? "Aucun trait spécial renseigné." : `${savedTraits.length} trait${savedTraits.length > 1 ? "s" : ""} spécia${savedTraits.length > 1 ? "ux" : "l"}.`}
              </p>
              <button
                type="button"
                onClick={addTrait}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-white/20 hover:border-[#E3CCCD]/40 text-white/60 hover:text-white text-[12px] rounded-lg transition-all"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un trait
              </button>
            </div>

            {draft.traits.length === 0 && (
              <div className="text-center py-12 text-white/25 text-[13px] border border-white/10 rounded-xl border-dashed">Pas encore de trait spécial pour cette espèce</div>
            )}

            {draft.traits.map((trait, i) => (
              <div key={trait.key} className="border border-white/10 rounded-xl overflow-hidden bg-white/3">
                <div className="flex items-center gap-3 px-4 py-3 bg-black/10">
                  <span className="text-[10px] font-bold text-white/30 tabular-nums shrink-0">{i + 1}</span>
                  <input
                    type="text"
                    value={trait.title}
                    onChange={(e) => updateTrait(trait.key, { title: e.target.value })}
                    autoFocus={i === draft.traits.length - 1 && !trait.title && !trait.description && i > 0}
                    placeholder="Titre du trait (ex: Vision dans le noir)"
                    aria-label={`Titre du trait ${i + 1}`}
                    className="flex-1 bg-transparent outline-none text-white text-[14px] font-medium placeholder:text-white/30"
                  />
                  <button
                    type="button"
                    onClick={() => removeTrait(trait.key)}
                    aria-label={`Supprimer le trait ${i + 1}`}
                    className="p-1 text-white/30 hover:text-red-400 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="px-4 pb-4 pt-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    <label className="flex items-center gap-2" title="Niveau de personnage à partir duquel le trait s'applique.">
                      <span className="text-[10px] uppercase tracking-[0.15em] text-white/50">Niveau</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={trait.level}
                        onChange={(e) => updateTrait(trait.key, { level: e.target.value })}
                        placeholder="1"
                        aria-label={`Niveau de personnage du trait ${i + 1}`}
                        className="w-10 bg-transparent border-b border-[#E3CCCD]/50 py-0.5 text-center text-sm text-white outline-none transition-colors placeholder:text-white/25"
                      />
                    </label>

                    <div className="flex gap-1.5" role="group" aria-label={`Activation du trait ${i + 1}`}>
                      {DND_TRAIT_ACTIVATIONS.map((a) => (
                        <Pill key={a.value} active={trait.activation === a.value} onClick={() => updateTrait(trait.key, { activation: a.value })}>
                          {a.label}
                        </Pill>
                      ))}
                    </div>

                    {trait.activation === "actif" && (
                      <>
                        <div className="flex items-center gap-2 animate-in fade-in" role="group" aria-label={`Utilisations du trait ${i + 1}`}>
                          <span className="text-[10px] uppercase tracking-[0.15em] text-white/50">Utilisations</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={trait.usesMode === "nombre" ? trait.uses : ""}
                            onChange={(e) => updateTrait(trait.key, { usesMode: "nombre", uses: e.target.value })}
                            onFocus={() => trait.usesMode !== "nombre" && updateTrait(trait.key, { usesMode: "nombre" })}
                            placeholder="ex: 1"
                            aria-label={`Nombre d'utilisations du trait ${i + 1}`}
                            className={`w-12 bg-transparent border-b py-0.5 text-center text-sm outline-none transition-colors placeholder:text-white/25 ${
                              trait.usesMode === "nombre" ? "border-[#E3CCCD]/50 text-white" : "border-white/15 text-white/40"
                            }`}
                          />
                          <span className="text-[11px] text-white/35">ou</span>
                          <Pill active={trait.usesMode === "maitrise"} onClick={() => updateTrait(trait.key, { usesMode: "maitrise" })}>
                            Bonus de maîtrise
                          </Pill>
                        </div>

                        <div className="flex items-center gap-2 animate-in fade-in" role="group" aria-label={`Récupération du trait ${i + 1}`}>
                          <span className="text-[10px] uppercase tracking-[0.15em] text-white/50">Récupération</span>
                          {DND_TRAIT_RECOVERIES.map((r) => (
                            <Pill key={r.value} active={trait.recovery === r.value} onClick={() => updateTrait(trait.key, { recovery: r.value })}>
                              {r.label}
                            </Pill>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={trait.linkSpell}
                        onChange={(e) => updateTrait(trait.key, { linkSpell: e.target.checked })}
                        className="w-3.5 h-3.5 accent-[#E3CCCD] cursor-pointer"
                      />
                      <span className={`text-[12px] ${trait.linkSpell ? "text-[#E3CCCD]" : "text-white/60"}`}>Relié à un sort</span>
                    </label>
                    {trait.linkSpell && (
                      <div className="flex-1 min-w-56 animate-in fade-in">
                        <DndSpellPicker
                          spells={spellOptions}
                          value={trait.spell_id}
                          onChange={(spellId) => pickSpell(trait, spellId)}
                          label={`Sort lié au trait ${i + 1}`}
                          autoFocus={!trait.spell_id}
                        />
                      </div>
                    )}
                  </div>

                  <textarea
                    value={trait.description}
                    onChange={(e) => updateTrait(trait.key, { description: e.target.value })}
                    placeholder="Description : ce que ce trait apporte..."
                    aria-label={`Description du trait ${i + 1}`}
                    className="w-full h-24 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-3 text-white text-sm outline-none transition-colors resize-y leading-relaxed placeholder:text-white/35"
                  />

                  {/* Options au choix du trait */}
                  <div className="space-y-2">
                    {trait.options.length > 0 && (
                      <p className="text-[10px] uppercase tracking-[0.15em] text-white/50">Options ({trait.options.length})</p>
                    )}
                    {trait.options.map((option, j) => (
                      <div key={option.key} className="ml-4 border-l-2 border-[#E3CCCD]/25 pl-3 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-white/30 tabular-nums shrink-0">{j + 1}</span>
                          <input
                            type="text"
                            value={option.title}
                            onChange={(e) => updateOption(trait.key, option.key, { title: e.target.value })}
                            autoFocus={!option.title && !option.description}
                            placeholder="Titre de l'option (ex: Ailes célestes)"
                            aria-label={`Titre de l'option ${j + 1} du trait ${i + 1}`}
                            className="flex-1 bg-transparent border-b border-white/15 focus:border-[#E3CCCD]/50 py-1 outline-none text-white text-[13px] font-medium placeholder:text-white/30"
                          />
                          <button
                            type="button"
                            onClick={() => removeOption(trait.key, option.key)}
                            aria-label={`Supprimer l'option ${j + 1} du trait ${i + 1}`}
                            className="p-1 text-white/30 hover:text-red-400 transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          value={option.description}
                          onChange={(e) => updateOption(trait.key, option.key, { description: e.target.value })}
                          placeholder="Effet de cette option..."
                          aria-label={`Description de l'option ${j + 1} du trait ${i + 1}`}
                          className="w-full h-16 bg-white/5 border border-white/15 focus:border-white/30 rounded-lg p-2.5 text-white text-[13px] outline-none transition-colors resize-y leading-relaxed placeholder:text-white/30"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addOption(trait.key)}
                      className="flex items-center gap-1.5 px-2.5 py-1 border border-dashed border-white/20 hover:border-[#E3CCCD]/40 text-white/50 hover:text-white text-[11px] rounded-lg transition-all"
                    >
                      <Plus className="w-3 h-3" /> Ajouter une option
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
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
              {savedTraits.length === 0 ? (
                <p className="text-[12px] text-white/30 italic">Aucun trait spécial renseigné.</p>
              ) : (
                <ul className="space-y-2.5">
                  {savedTraits.map((trait, i) => (
                    <li key={i} className="text-[13px] leading-relaxed">
                      <p className="text-[#E3CCCD] font-medium">
                        {trait.title}{" "}
                        <span className="text-[11px] font-normal text-white/45">
                          — Niveau {trait.level} · {formatTraitUsage(trait)}
                        </span>
                      </p>
                      {trait.spell_id && (
                        <p className="text-[12px] text-violet-200/80">
                          ✦ Sort : {spellsById.get(trait.spell_id)?.name ?? "Sort introuvable"}
                        </p>
                      )}
                      {trait.description ? (
                        <p className="text-white/85 font-light whitespace-pre-wrap">{trait.description}</p>
                      ) : (
                        <p className="text-white/25 italic">Sans description</p>
                      )}
                      {trait.options.length > 0 && (
                        <ol className="mt-1 ml-4 space-y-1 list-decimal list-outside text-[12px] marker:text-white/35">
                          {trait.options.map((option, j) => (
                            <li key={j}>
                              <span className="text-[#E3CCCD]/90">{option.title}</span>
                              {option.description && <span className="text-white/65 font-light"> : {option.description}</span>}
                            </li>
                          ))}
                        </ol>
                      )}
                    </li>
                  ))}
                </ul>
              )}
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
