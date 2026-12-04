import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Save, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { RecapField, RecapGrid, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { useSaveDndBackground } from "@/hooks/systems/dnd5e/compendium/useDndBackgrounds";
import type { DndBackground, DndBackgroundDraft, DndBackgroundFeatRef } from "@/types/dnd/backgrounds";
import {
  BACKGROUND_ABILITY_COUNT,
  BACKGROUND_ABILITY_RULE,
  BACKGROUND_GOLD_ALTERNATIVE,
  BACKGROUND_SKILL_COUNT,
  DND_ABILITIES,
  DND_SKILLS,
  backgroundToDraft,
  createEmptyBackgroundDraft,
  formatBackgroundEquipment,
  skillLabel,
  sortAbilities,
  sortSkills,
  toggleLimited,
  validateBackgroundAbilities,
  validateBackgroundDraft,
  validateBackgroundIdentity,
  validateBackgroundProficiencies,
} from "@/types/dnd/backgrounds";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

const STEPS = [
  { num: 1, label: "Historique" },
  { num: 2, label: "Caractéristiques et don" },
  { num: 3, label: "Maîtrises et équipement" },
  { num: 4, label: "Récapitulatif" },
];

/** Validation propre à chaque étape (la dernière, le récapitulatif, n'a rien à valider). */
const STEP_VALIDATORS: Record<number, (draft: DndBackgroundDraft) => string | null> = {
  1: validateBackgroundIdentity,
  2: validateBackgroundAbilities,
  3: validateBackgroundProficiencies,
};

interface DndBackgroundWizardProps {
  onClose: () => void;
  onSuccess?: (backgroundId: string) => void;
  campaignId?: string;
  /** Dons d'origine proposés. */
  originFeats: DndBackgroundFeatRef[];
  /** Historique à modifier ; absent pour une création. */
  initialData?: DndBackground;
}

// --- Briques de formulaire (mêmes styles que les wizards COF) ---

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-white/40 italic">{hint}</p>}
    </div>
  );
}

function Pill({ active, onClick, title, children }: { active: boolean; onClick: () => void; title?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
        active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15 text-[#E3CCCD]" : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
      }`}
    >
      {children}
    </button>
  );
}

function Counter({ count, max }: { count: number; max: number }) {
  return (
    <span className={`ml-2 tabular-nums normal-case tracking-normal ${count === max ? "text-emerald-300/80" : "text-white/35"}`}>
      {count} / {max}
    </span>
  );
}

const lineInput =
  "w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm outline-none transition-colors placeholder:text-white/25";
const areaInput =
  "w-full bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35";

// --- Wizard ---

export function DndBackgroundWizard({ onClose, onSuccess, campaignId, originFeats, initialData }: DndBackgroundWizardProps) {
  const isEditing = !!initialData;
  const saveBackground = useSaveDndBackground(campaignId);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<DndBackgroundDraft>(() => (initialData ? backgroundToDraft(initialData) : createEmptyBackgroundDraft()));
  const update = <K extends keyof DndBackgroundDraft>(key: K, value: DndBackgroundDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  // Le don déjà lié reste proposé même s'il n'est plus classé « Origine ».
  const featOptions = [...originFeats];
  if (initialData?.feat && !featOptions.some((f) => f.id === initialData.feat?.id)) {
    featOptions.push({ id: initialData.feat.id, name: initialData.feat.name || "Don introuvable" });
  }
  featOptions.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const selectedFeat = featOptions.find((f) => f.id === draft.feat_id) ?? null;

  /** Première erreur des étapes 1 à `upTo` (incluse). */
  const firstErrorUpTo = (upTo: number): { step: number; error: string } | null => {
    for (let s = 1; s <= upTo; s++) {
      const error = STEP_VALIDATORS[s]?.(draft);
      if (error) return { step: s, error };
    }
    return null;
  };

  const goTo = (target: number) => {
    if (target <= step) return setStep(target);
    const problem = firstErrorUpTo(target - 1);
    if (problem) {
      setStep(problem.step);
      return alert(problem.error);
    }
    setStep(target);
  };

  const handleSubmit = async () => {
    const error = validateBackgroundDraft(draft);
    if (error) return alert(error);
    try {
      const backgroundId = await saveBackground.mutateAsync(draft);
      onSuccess?.(backgroundId);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const abilities = sortAbilities(draft.ability_scores);
  const skills = sortSkills(draft.skill_proficiencies);

  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{isEditing ? "Modifier l'Historique" : "Nouvel Historique"}</p>
          <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-0">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center">
              <button
                onClick={() => goTo(s.num)}
                className={`flex items-center gap-2.5 transition-colors ${step === s.num ? "text-[#E3CCCD]" : step > s.num ? "text-white/60 hover:text-white/80" : "text-white/20 hover:text-white/40"}`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold border transition-all ${step === s.num ? "border-[#E3CCCD] bg-[#E3CCCD]/15 text-[#E3CCCD]" : step > s.num ? "border-white/30 bg-white/10 text-white/50" : "border-white/15 text-white/20"}`}
                >
                  {s.num}
                </span>
                <span className="text-[11px] uppercase tracking-widest font-medium hidden md:block">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && <div className={`w-8 lg:w-12 h-px mx-3 transition-colors ${step > s.num ? "bg-white/30" : "bg-white/10"}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-7 scrollbar-thin scrollbar-thumb-white/8">
        {/* STEP 1 – Historique */}
        {step === 1 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
              <Field label="Nom de l'historique *">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                  autoFocus
                  placeholder="ex: Acolyte, Soldat, Érudit..."
                  className="w-full bg-transparent border-b border-white/30 focus:border-[#E3CCCD]/80 py-2.5 text-white text-lg outline-none transition-colors placeholder:text-white/35"
                />
              </Field>
              <Field label="Source">
                <input
                  type="text"
                  value={draft.source_book}
                  onChange={(e) => update("source_book", e.target.value)}
                  placeholder="ex: Manuel des Joueurs"
                  className={`${lineInput} py-3`}
                />
              </Field>
            </div>

            <Field label="Description">
              <textarea
                value={draft.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Le passé du personnage, ce qu'il faisait avant de devenir aventurier..."
                className={`${areaInput} h-40`}
              />
            </Field>
          </div>
        )}

        {/* STEP 2 – Caractéristiques et don */}
        {step === 2 && (
          <div className="space-y-8 animate-in slide-in-from-right-4 fade-in">
            <Field
              label={`Valeurs de caractéristiques *`}
              hint={`Choisissez ${BACKGROUND_ABILITY_COUNT} caractéristiques. À la création du personnage : ${BACKGROUND_ABILITY_RULE.charAt(0).toLowerCase()}${BACKGROUND_ABILITY_RULE.slice(1)}`}
            >
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {DND_ABILITIES.map((a) => (
                  <Pill
                    key={a}
                    active={draft.ability_scores.includes(a)}
                    onClick={() => update("ability_scores", toggleLimited(draft.ability_scores, a, BACKGROUND_ABILITY_COUNT))}
                  >
                    <span className="font-mono font-semibold mr-1">{a}</span>
                    {DND_ABILITY_LABELS[a]}
                  </Pill>
                ))}
                <Counter count={draft.ability_scores.length} max={BACKGROUND_ABILITY_COUNT} />
              </div>
            </Field>

            <Field
              label="Don d'origine"
              hint={
                originFeats.length === 0
                  ? "Aucun don de catégorie « Origine » dans le compendium : créez-le d'abord dans la section Dons."
                  : "Don accordé par l'historique (dons de catégorie « Origine »)."
              }
            >
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Pill active={draft.feat_id === null} onClick={() => update("feat_id", null)}>
                  Aucun
                </Pill>
                {featOptions.map((f) => (
                  <Pill key={f.id} active={draft.feat_id === f.id} onClick={() => update("feat_id", f.id)}>
                    {f.name}
                  </Pill>
                ))}
              </div>
            </Field>
          </div>
        )}

        {/* STEP 3 – Maîtrises et équipement */}
        {step === 3 && (
          <div className="space-y-8 animate-in slide-in-from-right-4 fade-in">
            <Field label="Maîtrise de compétences *" hint={`Choisissez ${BACKGROUND_SKILL_COUNT} compétences.`}>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {DND_SKILLS.map((s) => (
                  <Pill
                    key={s.value}
                    title={DND_ABILITY_LABELS[s.ability]}
                    active={draft.skill_proficiencies.includes(s.value)}
                    onClick={() => update("skill_proficiencies", toggleLimited(draft.skill_proficiencies, s.value, BACKGROUND_SKILL_COUNT))}
                  >
                    {s.label} <span className="font-mono text-[9px] opacity-50 ml-0.5">{s.ability}</span>
                  </Pill>
                ))}
                <Counter count={draft.skill_proficiencies.length} max={BACKGROUND_SKILL_COUNT} />
              </div>
            </Field>

            <Field label="Maîtrise d'outils">
              <input
                type="text"
                value={draft.tool_proficiency}
                onChange={(e) => update("tool_proficiency", e.target.value)}
                placeholder="ex: Outils de calligraphe, Un type de jeu, Instruments de navigateur"
                className={lineInput}
              />
            </Field>

            <Field
              label="Équipement"
              hint={
                <>
                  Ensemble d'équipement proposé. Le personnage peut toujours prendre{" "}
                  <span className="not-italic text-white/60">{BACKGROUND_GOLD_ALTERNATIVE} po</span> à la place.
                </>
              }
            >
              <textarea
                value={draft.equipment}
                onChange={(e) => update("equipment", e.target.value)}
                placeholder="ex: Lance, arc court, 20 flèches, jeu de cartes, trousse de soins, tenue de voyageur, 14 po"
                className={`${areaInput} h-28`}
              />
            </Field>
          </div>
        )}

        {/* STEP 4 – Récapitulatif */}
        {step === 4 && (
          <WizardRecap isEditing={isEditing}>
            <RecapSection title="Historique" onEdit={() => setStep(1)}>
              <RecapGrid>
                <RecapField label="Nom" value={draft.name.trim()} />
                <RecapField label="Source" value={draft.source_book.trim()} />
                <RecapField label="Visibilité" value={(isEditing ? initialData?.campaign_id : campaignId) ? "Cette campagne" : "Compendium général"} />
                <RecapField label="Description" value={draft.description.trim()} multiline wide />
              </RecapGrid>
            </RecapSection>

            <RecapSection title="Caractéristiques et don" onEdit={() => setStep(2)}>
              <RecapGrid>
                <RecapField
                  label="Valeurs de caractéristiques"
                  value={
                    <>
                      {abilities.map((a) => DND_ABILITY_LABELS[a]).join(", ")}
                      <span className="block text-[11px] text-white/40 italic">{BACKGROUND_ABILITY_RULE}</span>
                    </>
                  }
                />
                <RecapField label="Don d'origine" value={selectedFeat?.name ?? "Aucun"} />
              </RecapGrid>
            </RecapSection>

            <RecapSection title="Maîtrises et équipement" onEdit={() => setStep(3)}>
              <RecapGrid>
                <RecapField label="Compétences" value={skills.map(skillLabel).join(", ")} />
                <RecapField label="Outils" value={draft.tool_proficiency.trim()} />
                <RecapField label="Équipement" value={formatBackgroundEquipment(draft.equipment)} multiline wide />
              </RecapGrid>
            </RecapSection>
          </WizardRecap>
        )}
      </div>

      {/* FOOTER */}
      <div className="relative z-10 shrink-0 px-8 py-5 border-t border-white/8 bg-black/10 flex justify-between items-center">
        <div>
          {step > 1 && (
            <button onClick={() => setStep(step - 1)} className="flex items-center gap-2 text-white/55 hover:text-white transition-colors text-[13px]">
              <ArrowLeft className="w-3.5 h-3.5" /> Précédent
            </button>
          )}
        </div>

        {step < STEPS.length ? (
          <button
            onClick={() => goTo(step + 1)}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#29206A]/60 hover:bg-[#29206A]/80 border border-[#E3CCCD]/25 hover:border-[#E3CCCD]/50 rounded-xl text-white text-[13px] transition-all active:scale-95"
          >
            Suivant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={saveBackground.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saveBackground.isPending ? "Sauvegarde..." : isEditing ? "Confirmer les modifications" : "Confirmer et créer l'Historique"}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
