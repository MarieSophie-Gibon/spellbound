import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Save, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { RecapField, RecapGrid, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { useSaveDndSpell } from "@/hooks/systems/dnd5e/compendium/useDndSpells";
import type { DndAbility } from "@/types/dnd/compendium";
import type { DndSpell, DndSpellClassRef, DndSpellComponent, DndSpellDraft } from "@/types/dnd/spells";
import {
  DND_ABILITY_LABELS,
  DND_CASTING_TIMES,
  DND_SPELL_COMPONENTS,
  DND_SPELL_LEVELS,
  DND_SPELL_SCHOOLS,
  castingTimeLabel,
  createEmptySpellDraft,
  formatSpellComponents,
  spellLevelLabel,
  spellSchoolInfo,
  spellToDraft,
  validateSpellDraft,
} from "@/types/dnd/spells";

const STEPS = [
  { num: 1, label: "Identité" },
  { num: 2, label: "Incantation" },
  { num: 3, label: "Effets" },
  { num: 4, label: "Récapitulatif" },
];

const ABILITIES = Object.keys(DND_ABILITY_LABELS) as DndAbility[];

interface DndSpellWizardProps {
  onClose: () => void;
  /** Appelé avec l'id du sort enregistré et son niveau (0 = sort mineur). */
  onSuccess?: (spellId: string, level: number) => void;
  campaignId?: string;
  classOptions: DndSpellClassRef[];
  /** Sort à modifier ; absent pour une création. */
  initialData?: DndSpell;
  /** Classes cochées d'office pour un nouveau sort (ex. classe du PJ qui l'ajoute à son grimoire). */
  defaultClassIds?: string[];
}

// --- Briques de formulaire (mêmes styles que les wizards COF) ---

function Field({ label, hint, className = "", children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-white/40 italic">{hint}</p>}
    </div>
  );
}

function Pill({ active, onClick, className = "", children }: { active: boolean; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
        active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15 text-[#E3CCCD]" : `border-white/15 text-white/50 hover:border-white/30 hover:text-white/70 ${className}`
      }`}
    >
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex items-start gap-3 text-left px-4 py-3 rounded-xl border transition-all ${
        checked ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/10" : "border-white/15 bg-white/3 hover:border-white/30"
      }`}
    >
      <span className={`mt-0.5 w-8 h-4.5 rounded-full p-0.5 shrink-0 transition-colors ${checked ? "bg-[#E3CCCD]/70" : "bg-white/15"}`}>
        <span className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${checked ? "translate-x-3.5" : ""}`} />
      </span>
      <span>
        <span className={`block text-[13px] ${checked ? "text-[#E3CCCD]" : "text-white/80"}`}>{label}</span>
        <span className="block text-[11px] text-white/40 italic">{hint}</span>
      </span>
    </button>
  );
}

const lineInput =
  "w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm outline-none transition-colors placeholder:text-white/25";
const areaInput =
  "w-full bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35";

// --- Wizard ---

export function DndSpellWizard({ onClose, onSuccess, campaignId, classOptions, initialData, defaultClassIds }: DndSpellWizardProps) {
  const isEditing = !!initialData;
  const saveSpell = useSaveDndSpell(campaignId);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<DndSpellDraft>(() => (initialData ? spellToDraft(initialData) : { ...createEmptySpellDraft(), class_ids: defaultClassIds ?? [] }));

  const update = <K extends keyof DndSpellDraft>(key: K, value: DndSpellDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const toggleComponent = (c: DndSpellComponent) =>
    update("components", draft.components.includes(c) ? draft.components.filter((x) => x !== c) : [...draft.components, c]);
  const toggleClass = (id: string) =>
    update("class_ids", draft.class_ids.includes(id) ? draft.class_ids.filter((x) => x !== id) : [...draft.class_ids, id]);

  // Les classes déjà liées au sort restent affichées même si elles ne sont plus proposées.
  const allClassOptions = [...classOptions];
  for (const c of initialData?.classes ?? []) if (!allClassOptions.some((o) => o.id === c.id)) allClassOptions.push(c);
  allClassOptions.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const selectedClassNames = allClassOptions.filter((c) => draft.class_ids.includes(c.id)).map((c) => c.name);

  const canLeaveStep1 = !!draft.name.trim();
  const goNext = () => {
    if (!canLeaveStep1) return alert("Le titre du sort est obligatoire.");
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    const error = validateSpellDraft(draft);
    if (error) return alert(error);
    try {
      const spellId = await saveSpell.mutateAsync(draft);
      onSuccess?.(spellId, draft.level);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const school = spellSchoolInfo(draft.school);
  const components = formatSpellComponents(draft.components, draft.material);

  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{isEditing ? "Modifier le Sort" : "Nouveau Sort"}</p>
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
                  if (s.num < step || canLeaveStep1) setStep(s.num);
                }}
                className={`flex items-center gap-2.5 transition-colors ${step === s.num ? "text-[#E3CCCD]" : step > s.num ? "text-white/60 hover:text-white/80" : "text-white/20 hover:text-white/40"}`}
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
        {/* STEP 1 – Identité */}
        {step === 1 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
              <Field label="Titre du sort *">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                  autoFocus
                  placeholder="ex: Boule de feu, Bouclier, Soins..."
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

            <Field label="Niveau *">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_SPELL_LEVELS.map((level) => (
                  <Pill key={level} active={draft.level === level} onClick={() => update("level", level)}>
                    {level === 0 ? "Sort mineur" : `Niv. ${level}`}
                  </Pill>
                ))}
              </div>
            </Field>

            <Field label="École de magie *">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_SPELL_SCHOOLS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => update("school", s.value)}
                    aria-pressed={draft.school === s.value}
                    className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
                      draft.school === s.value ? `${s.color} bg-white/10` : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Classe(s)" hint={allClassOptions.length === 0 ? "Aucune classe dans le compendium pour l'instant." : "Classes pouvant apprendre ce sort."}>
              {allClassOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {allClassOptions.map((c) => (
                    <Pill key={c.id} active={draft.class_ids.includes(c.id)} onClick={() => toggleClass(c.id)}>
                      {c.name}
                    </Pill>
                  ))}
                </div>
              )}
            </Field>
          </div>
        )}

        {/* STEP 2 – Incantation */}
        {step === 2 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <Field label="Temps d'incantation *">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_CASTING_TIMES.map((c) => (
                  <Pill key={c.value} active={draft.casting_time === c.value} onClick={() => update("casting_time", c.value)}>
                    {c.label}
                  </Pill>
                ))}
              </div>
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <Field label="Portée">
                <input type="text" value={draft.range} onChange={(e) => update("range", e.target.value)} placeholder="ex: 45 mètres, Contact, Personnelle" className={lineInput} />
              </Field>
              <Field label="Durée">
                <input type="text" value={draft.duration} onChange={(e) => update("duration", e.target.value)} placeholder="ex: Instantanée, 1 minute, 8 heures" className={lineInput} />
              </Field>
            </div>

            <Field label="Composantes">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_SPELL_COMPONENTS.map((c) => (
                  <Pill key={c.value} active={draft.components.includes(c.value)} onClick={() => toggleComponent(c.value)}>
                    <span className="font-mono font-semibold mr-1">{c.value}</span>
                    {c.label}
                  </Pill>
                ))}
              </div>
            </Field>

            {draft.components.includes("M") && (
              <Field label="Composante matérielle" className="animate-in fade-in">
                <input type="text" value={draft.material} onChange={(e) => update("material", e.target.value)} placeholder="ex: une petite bille de guano de chauve-souris et du soufre" className={lineInput} />
              </Field>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Toggle checked={draft.concentration} onChange={(v) => update("concentration", v)} label="Concentration" hint="Le lanceur doit maintenir sa concentration." />
              <Toggle checked={draft.ritual} onChange={(v) => update("ritual", v)} label="Rituel" hint="Peut être lancé comme rituel (+10 minutes)." />
            </div>
          </div>
        )}

        {/* STEP 3 – Effets */}
        {step === 3 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <Field label="Jet de sauvegarde">
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Pill active={draft.saving_throw === null} onClick={() => update("saving_throw", null)}>
                    Aucun
                  </Pill>
                  {ABILITIES.map((a) => (
                    <Pill key={a} active={draft.saving_throw === a} onClick={() => update("saving_throw", a)}>
                      <span title={DND_ABILITY_LABELS[a]}>{a}</span>
                    </Pill>
                  ))}
                </div>
              </Field>
              <Field label="Dégâts / effet chiffré">
                <input type="text" value={draft.damage} onChange={(e) => update("damage", e.target.value)} placeholder="ex: 8d6 feu, 1d8 + mod. soins" className={lineInput} />
              </Field>
            </div>

            <Field label="Description">
              <textarea
                value={draft.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Effet du sort, zone, conditions..."
                className={`${areaInput} h-44`}
              />
            </Field>

            <Field label="Aux niveaux supérieurs">
              <textarea
                value={draft.higher_levels}
                onChange={(e) => update("higher_levels", e.target.value)}
                placeholder="ex: Lorsque vous lancez ce sort en utilisant un emplacement de niveau 4 ou supérieur, les dégâts augmentent de 1d6 par niveau au-delà du 3e."
                className={`${areaInput} h-24`}
              />
            </Field>
          </div>
        )}

        {/* STEP 4 – Récapitulatif */}
        {step === 4 && (
          <WizardRecap isEditing={isEditing}>
            <RecapSection title="Identité" onEdit={() => setStep(1)}>
              <RecapGrid>
                <RecapField label="Titre" value={draft.name.trim()} wide />
                <RecapField label="Niveau" value={spellLevelLabel(draft.level)} />
                <RecapField
                  label="École"
                  value={<span className={`text-[11px] tracking-wider px-2 py-0.5 rounded-full border ${school.color}`}>{school.label}</span>}
                />
                <RecapField label="Classe(s)" value={selectedClassNames.join(", ")} />
                <RecapField label="Source" value={draft.source_book.trim()} />
                <RecapField label="Visibilité" value={(isEditing ? initialData?.campaign_id : campaignId) ? "Cette campagne" : "Compendium général"} />
              </RecapGrid>
            </RecapSection>

            <RecapSection title="Incantation" onEdit={() => setStep(2)}>
              <RecapGrid>
                <RecapField label="Temps d'incantation" value={castingTimeLabel(draft.casting_time) + (draft.ritual ? " ou rituel" : "")} />
                <RecapField label="Portée" value={draft.range.trim()} />
                <RecapField label="Composantes" value={components} />
                <RecapField label="Durée" value={(draft.concentration ? "Concentration, " : "") + draft.duration.trim()} />
              </RecapGrid>
            </RecapSection>

            <RecapSection title="Effets" onEdit={() => setStep(3)}>
              <RecapGrid>
                <RecapField label="Jet de sauvegarde" value={draft.saving_throw ? DND_ABILITY_LABELS[draft.saving_throw] : "Aucun"} />
                <RecapField label="Dégâts / effet chiffré" value={draft.damage.trim()} />
                <RecapField label="Description" value={draft.description.trim()} multiline wide />
                <RecapField label="Aux niveaux supérieurs" value={draft.higher_levels.trim()} multiline wide />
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
            onClick={goNext}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#29206A]/60 hover:bg-[#29206A]/80 border border-[#E3CCCD]/25 hover:border-[#E3CCCD]/50 rounded-xl text-white text-[13px] transition-all active:scale-95"
          >
            Suivant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={saveSpell.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saveSpell.isPending ? "Sauvegarde..." : isEditing ? "Confirmer les modifications" : "Confirmer et créer le Sort"}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
