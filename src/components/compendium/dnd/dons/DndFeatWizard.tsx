import { useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Save, Trash2, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { RecapField, RecapGrid, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { useSaveDndFeat } from "@/hooks/systems/dnd5e/compendium/useDndFeats";
import type { DndFeat, DndFeatBenefitDraft, DndFeatDraft } from "@/types/dnd/feats";
import {
  DND_FEAT_CATEGORIES,
  cleanFeatBenefits,
  createEmptyBenefit,
  createEmptyFeatDraft,
  featCategoryInfo,
  featToDraft,
  validateFeatDraft,
} from "@/types/dnd/feats";

const STEPS = [
  { num: 1, label: "Don" },
  { num: 2, label: "Bénéfices" },
  { num: 3, label: "Récapitulatif" },
];

interface DndFeatWizardProps {
  onClose: () => void;
  onSuccess?: (featId: string) => void;
  campaignId?: string;
  /** Don à modifier ; absent pour une création. */
  initialData?: DndFeat;
}

export function DndFeatWizard({ onClose, onSuccess, campaignId, initialData }: DndFeatWizardProps) {
  const isEditing = !!initialData;
  const saveFeat = useSaveDndFeat(campaignId);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<DndFeatDraft>(() => (initialData ? featToDraft(initialData) : createEmptyFeatDraft()));
  const update = <K extends keyof DndFeatDraft>(key: K, value: DndFeatDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const updateBenefit = (key: string, patch: Partial<DndFeatBenefitDraft>) =>
    setDraft((d) => ({ ...d, benefits: d.benefits.map((b) => (b.key === key ? { ...b, ...patch } : b)) }));
  const addBenefit = () => setDraft((d) => ({ ...d, benefits: [...d.benefits, createEmptyBenefit()] }));
  const removeBenefit = (key: string) => setDraft((d) => ({ ...d, benefits: d.benefits.filter((b) => b.key !== key) }));
  const savedBenefits = cleanFeatBenefits(draft.benefits);

  const goNext = () => {
    const error = validateFeatDraft(draft);
    if (error) return alert(error);
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    const error = validateFeatDraft(draft);
    if (error) return alert(error);
    try {
      const featId = await saveFeat.mutateAsync(draft);
      onSuccess?.(featId);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const category = featCategoryInfo(draft.category);

  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{isEditing ? "Modifier le Don" : "Nouveau Don"}</p>
          <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-0">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center">
              <button
                onClick={() => {
                  if (s.num < step || (s.num === step + 1 && !validateFeatDraft(draft))) setStep(s.num);
                }}
                className={`flex items-center gap-2.5 transition-colors ${step === s.num ? "text-[#E3CCCD]" : step > s.num ? "text-white/60 hover:text-white/80" : "text-white/20 cursor-default"}`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold border transition-all ${step === s.num ? "border-[#E3CCCD] bg-[#E3CCCD]/15 text-[#E3CCCD]" : step > s.num ? "border-white/30 bg-white/10 text-white/50" : "border-white/15 text-white/20"}`}
                >
                  {s.num}
                </span>
                <span className="text-[11px] uppercase tracking-widest font-medium hidden sm:block">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && <div className={`w-12 h-px mx-3 transition-colors ${step > s.num ? "bg-white/30" : "bg-white/10"}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-7 scrollbar-thin scrollbar-thumb-white/8">
        {/* STEP 1 – Don */}
        {step === 1 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Nom du don *</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                  autoFocus
                  placeholder="ex: Vigilant, Robuste, Archerie..."
                  className="w-full bg-transparent border-b border-white/30 focus:border-[#E3CCCD]/80 py-2.5 text-white text-lg outline-none transition-colors placeholder:text-white/35"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Source</label>
                <input
                  type="text"
                  value={draft.source_book}
                  onChange={(e) => update("source_book", e.target.value)}
                  placeholder="ex: Manuel des Joueurs"
                  className="w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-3 text-white text-sm outline-none transition-colors placeholder:text-white/25"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-x-8 gap-y-6">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Catégorie *</label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {DND_FEAT_CATEGORIES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => update("category", c.value)}
                      aria-pressed={draft.category === c.value}
                      className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
                        draft.category === c.value ? `${c.color} bg-white/10` : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Répétable</label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.repeatable}
                  onClick={() => update("repeatable", !draft.repeatable)}
                  className={`flex items-center gap-3 px-4 py-2 rounded-xl border transition-all ${
                    draft.repeatable ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/10" : "border-white/15 bg-white/3 hover:border-white/30"
                  }`}
                >
                  <span className={`w-8 h-4.5 rounded-full p-0.5 shrink-0 transition-colors ${draft.repeatable ? "bg-[#E3CCCD]/70" : "bg-white/15"}`}>
                    <span className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${draft.repeatable ? "translate-x-3.5" : ""}`} />
                  </span>
                  <span className={`text-[13px] ${draft.repeatable ? "text-[#E3CCCD]" : "text-white/70"}`}>
                    {draft.repeatable ? "Peut être pris plusieurs fois" : "Une seule fois"}
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Prérequis</label>
              <input
                type="text"
                value={draft.prerequisites}
                onChange={(e) => update("prerequisites", e.target.value)}
                placeholder="ex: Niveau 4+, Force ou Dextérité 13+, Aptitude Style de combat"
                className="w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm outline-none transition-colors placeholder:text-white/25"
              />
              <p className="text-[11px] text-white/40 italic">Laisser vide si le don n'a aucun prérequis.</p>
            </div>
          </div>
        )}

        {/* STEP 2 – Bénéfices */}
        {step === 2 && (
          <div className="space-y-3 animate-in slide-in-from-right-4 fade-in">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] text-white/50 italic">
                {savedBenefits.length === 0
                  ? "Aucun bénéfice renseigné."
                  : `${savedBenefits.length} bénéfice${savedBenefits.length > 1 ? "s" : ""}.`}
              </p>
              <button
                type="button"
                onClick={addBenefit}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-white/20 hover:border-[#E3CCCD]/40 text-white/60 hover:text-white text-[12px] rounded-lg transition-all"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un bénéfice
              </button>
            </div>

            {draft.benefits.length === 0 && (
              <div className="text-center py-12 text-white/25 text-[13px] border border-white/10 rounded-xl border-dashed">
                Pas encore de bénéfice pour ce don
              </div>
            )}

            {draft.benefits.map((benefit, i) => (
              <div key={benefit.key} className="border border-white/10 rounded-xl overflow-hidden bg-white/3">
                <div className="flex items-center gap-3 px-4 py-3 bg-black/10">
                  <span className="text-[10px] font-bold text-white/30 tabular-nums shrink-0">{i + 1}</span>
                  <input
                    type="text"
                    value={benefit.title}
                    onChange={(e) => updateBenefit(benefit.key, { title: e.target.value })}
                    autoFocus={i === draft.benefits.length - 1 && !benefit.title && !benefit.description && i > 0}
                    placeholder="Titre du bénéfice (ex: Augmentation de caractéristique)"
                    aria-label={`Titre du bénéfice ${i + 1}`}
                    className="flex-1 bg-transparent outline-none text-white text-[14px] font-medium placeholder:text-white/30"
                  />
                  <button
                    type="button"
                    onClick={() => removeBenefit(benefit.key)}
                    aria-label={`Supprimer le bénéfice ${i + 1}`}
                    className="p-1 text-white/30 hover:text-red-400 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="px-4 pb-4 pt-3">
                  <textarea
                    value={benefit.description}
                    onChange={(e) => updateBenefit(benefit.key, { description: e.target.value })}
                    placeholder="Description : ce que ce bénéfice apporte..."
                    aria-label={`Description du bénéfice ${i + 1}`}
                    className="w-full h-24 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-3 text-white text-sm outline-none transition-colors resize-y leading-relaxed placeholder:text-white/35"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* STEP 3 – Récapitulatif */}
        {step === 3 && (
          <WizardRecap isEditing={isEditing}>
            <RecapSection title="Don" onEdit={() => setStep(1)}>
              <RecapGrid>
                <RecapField label="Nom" value={draft.name.trim()} wide />
                <RecapField
                  label="Catégorie"
                  value={<span className={`text-[11px] tracking-wider px-2 py-0.5 rounded-full border ${category.color}`}>{category.label}</span>}
                />
                <RecapField label="Répétable" value={draft.repeatable ? "Oui" : "Non"} />
                <RecapField label="Prérequis" value={draft.prerequisites.trim() || "Aucun"} />
                <RecapField label="Source" value={draft.source_book.trim()} />
                <RecapField label="Visibilité" value={(isEditing ? initialData?.campaign_id : campaignId) ? "Cette campagne" : "Compendium général"} />
              </RecapGrid>
            </RecapSection>

            <RecapSection title={`Bénéfices (${savedBenefits.length})`} onEdit={() => setStep(2)}>
              {savedBenefits.length === 0 ? (
                <p className="text-[12px] text-white/30 italic">Aucun bénéfice renseigné.</p>
              ) : (
                <ul className="space-y-2.5">
                  {savedBenefits.map((benefit, i) => (
                    <li key={i} className="text-[13px] leading-relaxed">
                      <p className="text-[#E3CCCD] font-medium">{benefit.title}</p>
                      {benefit.description ? (
                        <p className="text-white/85 font-light whitespace-pre-wrap">{benefit.description}</p>
                      ) : (
                        <p className="text-white/25 italic">Sans description</p>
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
          {step > 1 && (
            <button onClick={() => setStep(step - 1)} className="flex items-center gap-2 text-white/55 hover:text-white transition-colors text-[13px]">
              <ArrowLeft className="w-3.5 h-3.5" /> Précédent
            </button>
          )}
        </div>

        {step < STEPS.length ? (
          <button
            onClick={goNext}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#29206A]/60 hover:bg-[#29206A]/80 border border-[#E3CCCD]/25 hover:border-[#E3CCCD]/50 rounded-xl text-white text-[13px] transition-all active:scale-95"
          >
            Suivant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={saveFeat.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saveFeat.isPending ? "Sauvegarde..." : isEditing ? "Confirmer les modifications" : "Confirmer et créer le Don"}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
