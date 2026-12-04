import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Image as ImageIcon, Save, Trash2, UploadCloud, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { RecapField, RecapGrid, RecapImage, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { useSaveDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import type { DndEquipment, DndEquipmentDraft, DndEquipmentKind } from "@/types/dnd/equipment";
import {
  ARMOR_STEALTH_RULE,
  ARMOR_STRENGTH_RULE,
  DND_ARMOR_CATEGORIES,
  DND_COIN_UNITS,
  DND_DAMAGE_TYPES,
  DND_EQUIPMENT_KINDS,
  DND_WEAPON_CATEGORIES,
  DND_WEAPON_MASTERIES,
  DND_WEAPON_PROPERTIES,
  DND_WEAPON_RANGES,
  WEAPON_MASTERY_RULE,
  armorCategoryLabel,
  changeDraftKind,
  createEmptyEquipmentDraft,
  equipmentDraftToPayload,
  equipmentKindLabel,
  equipmentToDraft,
  formatArmorClass,
  formatDamage,
  formatPrice,
  formatProperties,
  formatWeight,
  priceToCopper,
  resalePriceCp,
  validateEquipmentDraft,
  validateEquipmentIdentity,
  validateEquipmentStats,
  weaponCategoryLabel,
  weaponMasteryDescription,
  weaponMasteryLabel,
  weaponRangeLabel,
} from "@/types/dnd/equipment";

interface DndEquipmentWizardProps {
  onClose: () => void;
  onSuccess?: (id: string, kind: DndEquipmentKind) => void;
  campaignId?: string;
  /** Type proposé à la création (onglet ouvert dans la liste). */
  defaultKind?: DndEquipmentKind;
  /** Élément à modifier ; absent pour une création. */
  initialData?: DndEquipment;
}

type StepId = "identite" | "caracteristiques" | "recap";

function stepsFor(kind: DndEquipmentKind): { id: StepId; label: string }[] {
  if (kind === "aventurier") return [
    { id: "identite", label: "Équipement" },
    { id: "recap", label: "Récapitulatif" },
  ];
  return [
    { id: "identite", label: "Identité" },
    { id: "caracteristiques", label: kind === "arme" ? "Caractéristiques de l'arme" : "Caractéristiques de l'armure" },
    { id: "recap", label: "Récapitulatif" },
  ];
}

const STEP_VALIDATORS: Partial<Record<StepId, (draft: DndEquipmentDraft) => string | null>> = {
  identite: validateEquipmentIdentity,
  caracteristiques: validateEquipmentStats,
};

// --- Briques de formulaire (mêmes styles que les wizards COF) ---

function Field({ label, hint, className = "", children }: { label: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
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

function Pills<T extends string>({ options, value, onChange, allowNone }: { options: { value: T; label: string }[]; value: T | null; onChange: (v: T | null) => void; allowNone?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      {allowNone && (
        <Pill active={value === null} onClick={() => onChange(null)}>
          {allowNone}
        </Pill>
      )}
      {options.map((o) => (
        <Pill key={o.value} active={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </Pill>
      ))}
    </div>
  );
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Même présentation que l'uploader des équipements COF, avec un bouton pour retirer l'image. */
function ImagePicker({ previewUrl, onPick, onRemove }: { previewUrl: string | null; onPick: (file: File) => void; onRemove?: () => void }) {
  return (
    <div className="flex items-center gap-4 pt-1">
      <div className="w-14 h-14 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center overflow-hidden shrink-0">
        {previewUrl ? <img src={previewUrl} alt="Aperçu de l'illustration" className="w-full h-full object-cover" /> : <ImageIcon className="w-5 h-5 text-white/15" />}
      </div>
      <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-white/20 text-[11px] text-white/40 hover:border-white/40 hover:text-white/60 cursor-pointer transition-colors">
        <UploadCloud className="w-3.5 h-3.5" />
        {previewUrl ? "Changer l'image..." : "Choisir une image..."}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
            e.target.value = "";
          }}
        />
      </label>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] text-white/40 hover:text-red-300 hover:bg-red-400/10 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" /> Retirer
        </button>
      )}
    </div>
  );
}

const lineInput =
  "w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm outline-none transition-colors placeholder:text-white/25";
const areaInput =
  "w-full bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35";

// --- Wizard ---

export function DndEquipmentWizard({ onClose, onSuccess, campaignId, defaultKind = "arme", initialData }: DndEquipmentWizardProps) {
  const isEditing = !!initialData;
  const saveEquipment = useSaveDndEquipment(campaignId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndEquipmentDraft>(() => (initialData ? equipmentToDraft(initialData) : createEmptyEquipmentDraft(defaultKind)));
  const update = <K extends keyof DndEquipmentDraft>(key: K, value: DndEquipmentDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  // Illustration : nouveau fichier choisi (téléversé à l'enregistrement) et son aperçu local.
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  useEffect(() => () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
  }, [localPreview]);
  const imagePreview = localPreview ?? draft.image_url;

  const pickImage = (file: File) => {
    if (!file.type.startsWith("image/")) return alert("Choisissez un fichier image.");
    if (file.size > MAX_IMAGE_BYTES) return alert("L'image ne doit pas dépasser 5 Mo.");
    setImageFile(file);
    setLocalPreview(URL.createObjectURL(file));
  };
  const removeImage = () => {
    setImageFile(null);
    setLocalPreview(null);
    update("image_url", null);
  };

  const steps = stepsFor(draft.kind);
  const step = steps[stepIndex]?.id ?? "identite";
  const isLast = stepIndex === steps.length - 1;

  /** Première étape invalide avant `target`, pour y ramener avec son message. */
  const goTo = (target: number) => {
    if (target <= stepIndex) return setStepIndex(target);
    for (let i = 0; i < target; i++) {
      const error = STEP_VALIDATORS[steps[i].id]?.(draft);
      if (error) {
        setStepIndex(i);
        return alert(error);
      }
    }
    setStepIndex(target);
  };

  const handleSubmit = async () => {
    const error = validateEquipmentDraft(draft);
    if (error) return alert(error);
    try {
      const id = await saveEquipment.mutateAsync({ draft, imageFile });
      onSuccess?.(id, draft.kind);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const toggleProperty = (value: DndEquipmentDraft["properties"][number]) =>
    update("properties", draft.properties.includes(value) ? draft.properties.filter((p) => p !== value) : [...draft.properties, value]);
  const needsRange = DND_WEAPON_PROPERTIES.some((p) => p.detail === "range" && draft.properties.includes(p.value));
  const needsVersatile = draft.properties.includes("polyvalente");

  // Aperçu du prix saisi (et de la revente) sous le champ.
  const priceCp = priceToCopper(draft.price_amount, draft.price_unit);
  const pricePreview = priceCp !== null && !Number.isNaN(priceCp) ? `Revente estimée : ${formatPrice(resalePriceCp(priceCp))} (moitié du prix d'achat).` : "La revente est estimée à la moitié du prix d'achat.";

  // Valeurs telles qu'elles seront enregistrées, pour le récapitulatif.
  const preview = { ...equipmentDraftToPayload(draft) } as unknown as DndEquipment;
  const previewProperties = formatProperties({ properties: preview.properties, range: preview.range, versatile_damage: preview.versatile_damage });

  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">
            {isEditing ? "Modifier" : "Nouvel équipement"} — {equipmentKindLabel(draft.kind)}
          </p>
          <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-0">
          {steps.map((s, i) => (
            <div key={s.id} className="flex items-center">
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
              {i < steps.length - 1 && <div className={`w-12 h-px mx-3 transition-colors ${stepIndex > i ? "bg-white/30" : "bg-white/10"}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-7 scrollbar-thin scrollbar-thumb-white/8">
        {/* ÉTAPE – Identité */}
        {step === "identite" && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            {!isEditing && (
              <Field label="Type d'équipement *">
                <Pills
                  options={DND_EQUIPMENT_KINDS}
                  value={draft.kind}
                  onChange={(kind) => kind && kind !== draft.kind && setDraft((d) => changeDraftKind(d, kind))}
                />
              </Field>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
              <Field label="Nom *">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => update("name", e.target.value)}
                  autoFocus
                  placeholder={draft.kind === "arme" ? "ex: Épée longue, Arc court..." : draft.kind === "armure" ? "ex: Cotte de mailles, Armure de cuir..." : "ex: Corde de chanvre, Torche..."}
                  className="w-full bg-transparent border-b border-white/30 focus:border-[#E3CCCD]/80 py-2.5 text-white text-lg outline-none transition-colors placeholder:text-white/35"
                />
              </Field>
              <Field label="Source">
                <input type="text" value={draft.source_book} onChange={(e) => update("source_book", e.target.value)} placeholder="ex: Manuel des Joueurs" className={`${lineInput} py-3`} />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <Field label="Prix" hint={pricePreview}>
                <div className="flex items-end gap-3">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.price_amount}
                    onChange={(e) => update("price_amount", e.target.value)}
                    placeholder="ex: 15"
                    className={`${lineInput} w-28`}
                  />
                  <div className="flex gap-1.5">
                    {DND_COIN_UNITS.map((u) => (
                      <Pill key={u.value} active={draft.price_unit === u.value} onClick={() => update("price_unit", u.value)}>
                        {u.label}
                      </Pill>
                    ))}
                  </div>
                </div>
              </Field>
              {draft.kind !== "aventurier" && (
                <Field label="Poids (kg)">
                  <input type="text" inputMode="decimal" value={draft.weight_kg} onChange={(e) => update("weight_kg", e.target.value)} placeholder="ex: 1,5" className={`${lineInput} w-28`} />
                </Field>
              )}
            </div>

            <Field label="Description">
              <textarea
                value={draft.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder={draft.kind === "aventurier" ? "À quoi sert ce matériel, comment l'utiliser..." : "Apparence, particularités, règles spéciales..."}
                className={`${areaInput} ${draft.kind === "aventurier" ? "h-44" : "h-28"}`}
              />
            </Field>

            <Field label="Illustration" hint="Facultative. Formats image courants, 5 Mo maximum.">
              <ImagePicker
                previewUrl={imagePreview}
                onPick={pickImage}
                onRemove={imagePreview ? removeImage : undefined}
              />
            </Field>
          </div>
        )}

        {/* ÉTAPE – Caractéristiques (armes) */}
        {step === "caracteristiques" && draft.kind === "arme" && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <Field label="Catégorie *">
                <Pills options={DND_WEAPON_CATEGORIES} value={draft.weapon_category} onChange={(v) => update("weapon_category", v)} />
              </Field>
              <Field label="Type *">
                <Pills options={DND_WEAPON_RANGES} value={draft.weapon_range} onChange={(v) => update("weapon_range", v)} />
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-x-8 gap-y-6">
              <Field label="Dégâts">
                <input type="text" value={draft.damage} onChange={(e) => update("damage", e.target.value)} placeholder="ex: 1d8" className={`${lineInput} font-mono`} />
              </Field>
              <Field label="Type de dégâts">
                <Pills options={DND_DAMAGE_TYPES} value={draft.damage_type} onChange={(v) => update("damage_type", v)} allowNone="—" />
              </Field>
            </div>

            <Field label="Propriétés">
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DND_WEAPON_PROPERTIES.map((p) => (
                  <Pill key={p.value} active={draft.properties.includes(p.value)} onClick={() => toggleProperty(p.value)}>
                    {p.label}
                  </Pill>
                ))}
              </div>
            </Field>

            {(needsRange || needsVersatile) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6 animate-in fade-in">
                {needsRange && (
                  <Field label="Portée" hint="Portée normale / longue (Lancer, Munitions, Portée).">
                    <input type="text" value={draft.range} onChange={(e) => update("range", e.target.value)} placeholder="ex: 24/96 m" className={lineInput} />
                  </Field>
                )}
                {needsVersatile && (
                  <Field label="Dégâts à deux mains" hint="Propriété Polyvalente.">
                    <input type="text" value={draft.versatile_damage} onChange={(e) => update("versatile_damage", e.target.value)} placeholder="ex: 1d10" className={`${lineInput} font-mono`} />
                  </Field>
                )}
              </div>
            )}

            <Field label="Botte d'arme" hint={WEAPON_MASTERY_RULE}>
              <Pills options={DND_WEAPON_MASTERIES} value={draft.mastery} onChange={(v) => update("mastery", v)} allowNone="Aucune" />
              {draft.mastery && (
                <div className="mt-2 border border-amber-300/20 bg-amber-300/5 rounded-xl px-4 py-3 animate-in fade-in">
                  <p className="text-[10px] uppercase tracking-[0.15em] text-amber-200/70 mb-1">{weaponMasteryLabel(draft.mastery)}</p>
                  <p className="text-[13px] text-white/85 font-light leading-relaxed">{weaponMasteryDescription(draft.mastery)}</p>
                </div>
              )}
            </Field>
          </div>
        )}

        {/* ÉTAPE – Caractéristiques (armures) */}
        {step === "caracteristiques" && draft.kind === "armure" && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <Field label="Catégorie *">
              <Pills options={DND_ARMOR_CATEGORIES} value={draft.armor_category} onChange={(v) => update("armor_category", v)} />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
              <Field
                label="Classe d'armure (CA) *"
                hint={
                  draft.armor_class.trim() && draft.armor_category
                    ? `Affichée : ${formatArmorClass({ armor_class: Number(draft.armor_class) || 0, armor_category: draft.armor_category })}`
                    : "CA de base. Le modificateur de Dex s'ajoute selon la catégorie (légère : complet, intermédiaire : max 2, lourde : aucun)."
                }
              >
                <input type="text" inputMode="numeric" value={draft.armor_class} onChange={(e) => update("armor_class", e.target.value)} placeholder="ex: 11" className={`${lineInput} w-28`} />
              </Field>
              <Field label="Force minimale" hint={ARMOR_STRENGTH_RULE}>
                <input
                  type="text"
                  inputMode="numeric"
                  value={draft.strength_requirement}
                  onChange={(e) => update("strength_requirement", e.target.value)}
                  placeholder="ex: 13 (vide si aucune)"
                  className={`${lineInput} w-44`}
                />
              </Field>
            </div>

            <Field label="Discrétion">
              <button
                type="button"
                role="switch"
                aria-checked={draft.stealth_disadvantage}
                onClick={() => update("stealth_disadvantage", !draft.stealth_disadvantage)}
                className={`flex items-start gap-3 text-left px-4 py-3 rounded-xl border transition-all ${
                  draft.stealth_disadvantage ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/10" : "border-white/15 bg-white/3 hover:border-white/30"
                }`}
              >
                <span className={`mt-0.5 w-8 h-4.5 rounded-full p-0.5 shrink-0 transition-colors ${draft.stealth_disadvantage ? "bg-[#E3CCCD]/70" : "bg-white/15"}`}>
                  <span className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${draft.stealth_disadvantage ? "translate-x-3.5" : ""}`} />
                </span>
                <span>
                  <span className={`block text-[13px] ${draft.stealth_disadvantage ? "text-[#E3CCCD]" : "text-white/80"}`}>Désavantage</span>
                  <span className="block text-[11px] text-white/40 italic">{ARMOR_STEALTH_RULE}</span>
                </span>
              </button>
            </Field>
          </div>
        )}

        {/* ÉTAPE – Récapitulatif */}
        {step === "recap" && (
          <WizardRecap isEditing={isEditing}>
            <RecapSection title={draft.kind === "aventurier" ? "Équipement" : "Identité"} onEdit={() => setStepIndex(0)}>
              <RecapGrid>
                <RecapField label="Nom" value={preview.name} />
                <RecapField label="Type" value={equipmentKindLabel(draft.kind)} />
                <RecapField label="Prix" value={formatPrice(preview.price_cp)} />
                <RecapField label="Revente estimée" value={formatPrice(resalePriceCp(preview.price_cp))} />
                {draft.kind !== "aventurier" && <RecapField label="Poids" value={formatWeight(preview.weight_kg)} />}
                <RecapField label="Source" value={preview.source_book} />
                <RecapField label="Visibilité" value={(isEditing ? initialData?.campaign_id : campaignId) ? "Cette campagne" : "Compendium général"} />
                <RecapField label="Description" value={preview.description} multiline wide />
                <RecapImage src={imagePreview} />
              </RecapGrid>
            </RecapSection>

            {draft.kind === "arme" && (
              <RecapSection title="Caractéristiques de l'arme" onEdit={() => setStepIndex(1)}>
                <RecapGrid>
                  <RecapField label="Catégorie" value={weaponCategoryLabel(preview.weapon_category)} />
                  <RecapField label="Type" value={weaponRangeLabel(preview.weapon_range)} />
                  <RecapField label="Dégâts" value={formatDamage(preview)} />
                  <RecapField label="Propriétés" value={previewProperties.join(", ")} />
                  <RecapField
                    label="Botte d'arme"
                    value={
                      preview.mastery && (
                        <>
                          {weaponMasteryLabel(preview.mastery)}
                          <span className="block text-[11px] text-white/50 font-light leading-relaxed">{weaponMasteryDescription(preview.mastery)}</span>
                        </>
                      )
                    }
                    wide
                  />
                </RecapGrid>
              </RecapSection>
            )}

            {draft.kind === "armure" && (
              <RecapSection title="Caractéristiques de l'armure" onEdit={() => setStepIndex(1)}>
                <RecapGrid>
                  <RecapField label="Catégorie" value={armorCategoryLabel(preview.armor_category)} />
                  <RecapField label="Classe d'armure" value={formatArmorClass(preview)} />
                  <RecapField label="Force minimale" value={preview.strength_requirement !== null ? `For ${preview.strength_requirement}` : "Aucune"} />
                  <RecapField label="Discrétion" value={preview.stealth_disadvantage ? "Désavantage" : "Normale"} />
                </RecapGrid>
              </RecapSection>
            )}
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
            disabled={saveEquipment.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {saveEquipment.isPending ? "Sauvegarde..." : isEditing ? "Confirmer les modifications" : "Confirmer et créer"}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
