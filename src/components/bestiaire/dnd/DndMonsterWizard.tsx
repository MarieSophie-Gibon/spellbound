import { useState } from "react";
import { RecapField, RecapGrid, RecapImage, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndImagePicker } from "@/components/compendium/dnd/DndImagePicker";
import { TextBlockList } from "@/components/compendium/dnd/DndFeatureEditor";
import { DndWizardShell, Field, Pill, lineInput, textArea, titleInput } from "@/components/compendium/dnd/DndWizardKit";
import { resolveStep, type WizardStep } from "@/components/compendium/dnd/wizardSteps";
import { useDndImageDraft } from "@/hooks/systems/dnd5e/compendium/useDndImageDraft";
import { useSaveDndMonster } from "@/hooks/systems/dnd5e/compendium/useDndMonsters";
import type { DndAbility } from "@/types/dnd/compendium";
import type { DndMonster, DndMonsterDraft, DndSkill } from "@/types/dnd/monsters";
import {
  DND_ABILITIES,
  DND_ALIGNMENTS,
  DND_CHALLENGE_RATINGS,
  DND_SKILLS,
  createEmptyMonsterDraft,
  draftAbilityModifier,
  formatArmorClass,
  formatBonus,
  formatChallengeRating,
  formatHitPoints,
  abilityModifier,
  formatInitiative,
  formatMonsterSubtitle,
  formatSkills,
  savingThrowBonus,
  monsterDraftToPayload,
  monsterToDraft,
  suggestedSaveBonus,
  suggestedSkillBonus,
  validateMonsterDraft,
  validateMonsterIdentity,
  validateMonsterProfile,
  validateMonsterStats,
  validateMonsterTraitsAndActions,
} from "@/types/dnd/monsters";
import { DND_CREATURE_TYPES, DND_SIZES } from "@/types/dnd/species";

const STEPS: WizardStep<DndMonsterDraft>[] = [
  { label: "Créature", validate: validateMonsterIdentity },
  { label: "Profil", validate: validateMonsterProfile },
  { label: "Caractéristiques", validate: validateMonsterStats },
  { label: "Traits & actions", validate: validateMonsterTraitsAndActions },
  { label: "Récapitulatif" },
];

interface DndMonsterWizardProps {
  onClose: () => void;
  onSuccess?: (monsterId: string) => void;
  /** Campagne ouverte : un nouveau monstre lui est réservé. */
  campaignId?: string;
  /** Monstre à modifier ; absent pour une création. */
  initialData?: DndMonster;
}

const numberInput = "w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm text-center outline-none transition-colors";

export function DndMonsterWizard({ onClose, onSuccess, campaignId, initialData }: DndMonsterWizardProps) {
  const isEditing = !!initialData;
  const saveMonster = useSaveDndMonster(campaignId);
  const isCampaignScoped = !!(isEditing ? initialData?.campaign_id : campaignId);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndMonsterDraft>(() => (initialData ? monsterToDraft(initialData) : createEmptyMonsterDraft()));
  const update = <K extends keyof DndMonsterDraft>(key: K, value: DndMonsterDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const { imageFile, imagePreview, pickImage, removeImage } = useDndImageDraft(draft.image_url, () => update("image_url", null));

  const goTo = (target: number) => {
    const { step, error } = resolveStep(STEPS, stepIndex, target, draft);
    setStepIndex(step);
    if (error) alert(error);
  };

  const handleSubmit = async () => {
    const error = validateMonsterDraft(draft);
    if (error) return alert(error);
    try {
      const id = await saveMonster.mutateAsync({ draft, imageFile });
      onSuccess?.(id);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const toggleSave = (ability: DndAbility) =>
    setDraft((d) => {
      const saves = { ...d.saving_throws };
      if (saves[ability] !== undefined) delete saves[ability];
      else saves[ability] = suggestedSaveBonus(d, ability);
      return { ...d, saving_throws: saves };
    });

  const toggleSkill = (skill: DndSkill) =>
    setDraft((d) => {
      const skills = { ...d.skills };
      if (skills[skill] !== undefined) delete skills[skill];
      else skills[skill] = suggestedSkillBonus(d, skill);
      return { ...d, skills };
    });

  const saved = stepIndex === STEPS.length - 1 ? monsterDraftToPayload(draft) : null;

  return (
    <DndWizardShell
      title={isEditing ? "Modifier le Monstre" : "Nouveau Monstre"}
      steps={STEPS}
      stepIndex={stepIndex}
      onStepClick={goTo}
      onClose={onClose}
      onSubmit={handleSubmit}
      isPending={saveMonster.isPending}
      submitLabel={isEditing ? "Confirmer les modifications" : "Confirmer et créer le Monstre"}
    >
      {/* ÉTAPE 1 – Créature */}
      {stepIndex === 0 && (
        <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-x-8 gap-y-6">
            <Field label="Nom du monstre *">
              <input
                type="text"
                value={draft.name}
                onChange={(e) => update("name", e.target.value)}
                autoFocus
                placeholder="ex: Loup sanguinaire, Gobelin..."
                className={titleInput}
              />
            </Field>
            <Field label="Source">
              <input type="text" value={draft.source_book} onChange={(e) => update("source_book", e.target.value)} placeholder="ex: Manuel des Monstres" className={`${lineInput} py-3`} />
            </Field>
          </div>

          <Field label="Description">
            <textarea value={draft.description} onChange={(e) => update("description", e.target.value)} placeholder="Apparence, comportement, habitat..." className={textArea} />
          </Field>

          <Field label="Illustration" hint="Facultative. Formats image courants, 5 Mo maximum.">
            <DndImagePicker previewUrl={imagePreview} onPick={pickImage} onRemove={imagePreview ? removeImage : undefined} />
          </Field>
        </div>
      )}

      {/* ÉTAPE 2 – Profil */}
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

          <Field label="Taille *" hint={formatMonsterSubtitle(draft)}>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {DND_SIZES.map((s) => (
                <Pill key={s.value} active={draft.size === s.value} onClick={() => update("size", s.value)}>
                  {s.value} · {s.label}
                </Pill>
              ))}
            </div>
          </Field>

          <Field label="Alignement">
            <div className="flex flex-wrap gap-1.5 pt-1">
              {DND_ALIGNMENTS.map((a) => (
                <Pill key={a.value} active={draft.alignment === a.value} onClick={() => update("alignment", draft.alignment === a.value ? null : a.value)}>
                  {a.label}
                </Pill>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-[6rem_1fr] gap-x-6 gap-y-6">
            <Field label="Classe d'armure *">
              <input type="text" inputMode="numeric" value={draft.armor_class} onChange={(e) => update("armor_class", e.target.value)} placeholder="ex: 13" className={lineInput} />
            </Field>
            <Field label="Précision">
              <input type="text" value={draft.armor_class_note} onChange={(e) => update("armor_class_note", e.target.value)} placeholder="ex: armure naturelle" className={lineInput} />
            </Field>
            <Field label="Points de vie *">
              <input type="text" inputMode="numeric" value={draft.hit_points} onChange={(e) => update("hit_points", e.target.value)} placeholder="ex: 45" className={lineInput} />
            </Field>
            <Field label="Dés de vie">
              <input type="text" value={draft.hit_dice} onChange={(e) => update("hit_dice", e.target.value)} placeholder="ex: 6d10 + 12" className={lineInput} />
            </Field>
          </div>

          <Field label="Vitesse" hint="Toutes les vitesses, en mètres.">
            <input type="text" value={draft.speed} onChange={(e) => update("speed", e.target.value)} placeholder="ex: 9 m, vol 18 m, nage 9 m" className={lineInput} />
          </Field>

          <Field label="Facteur de puissance *" hint={formatChallengeRating(draft.challenge_rating)}>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {DND_CHALLENGE_RATINGS.map((c) => (
                <Pill key={c.value} active={draft.challenge_rating === c.value} onClick={() => update("challenge_rating", c.value)} label={`FP ${c.value}`}>
                  {c.value}
                </Pill>
              ))}
            </div>
          </Field>
        </div>
      )}

      {/* ÉTAPE 3 – Caractéristiques */}
      {stepIndex === 2 && (
        <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
          <Field label="Caractéristiques *">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 pt-1">
              {DND_ABILITIES.map((a) => (
                <div key={a.value} className="rounded-xl border border-white/12 bg-white/3 px-2 py-2 text-center">
                  <p className="text-[11px] font-bold tracking-widest text-[#E3CCCD]" title={a.label}>
                    {a.value}
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={draft.abilities[a.value]}
                    onChange={(e) => update("abilities", { ...draft.abilities, [a.value]: e.target.value })}
                    aria-label={a.label}
                    className={numberInput}
                  />
                  <p className="text-[11px] text-white/45 mt-1">{formatBonus(draftAbilityModifier(draft, a.value))}</p>
                </div>
              ))}
            </div>
          </Field>

          <Field
            label="Initiative"
            hint={`Laissez vide pour reprendre le modificateur de DEX (${formatInitiative(draftAbilityModifier(draft, "DEX"))}).`}
          >
            <input
              type="text"
              value={draft.initiative}
              onChange={(e) => update("initiative", e.target.value)}
              placeholder={formatBonus(draftAbilityModifier(draft, "DEX")).replace("−", "-")}
              aria-label="Bonus d'initiative"
              className={`${lineInput} w-20`}
            />
          </Field>

          <Field label="Jets de sauvegarde" hint="Cochez les jets maîtrisés : le bonus proposé (selon la caractéristique et le FP) reste modifiable.">
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {DND_ABILITIES.map((a) => (
                  <Pill key={a.value} active={draft.saving_throws[a.value] !== undefined} onClick={() => toggleSave(a.value)} label={`Jet de sauvegarde de ${a.label}`}>
                    {a.value}
                  </Pill>
                ))}
              </div>
              <BonusInputs
                entries={DND_ABILITIES.filter((a) => draft.saving_throws[a.value] !== undefined).map((a) => ({ key: a.value, label: a.value, value: draft.saving_throws[a.value]! }))}
                onChange={(key, value) => update("saving_throws", { ...draft.saving_throws, [key]: value })}
                ariaPrefix="Bonus de sauvegarde"
              />
            </div>
          </Field>

          <Field label="Compétences" hint="Cochez les compétences maîtrisées : le bonus proposé reste modifiable.">
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {DND_SKILLS.map((s) => (
                  <Pill key={s.value} active={draft.skills[s.value] !== undefined} onClick={() => toggleSkill(s.value)}>
                    {s.label}
                  </Pill>
                ))}
              </div>
              <BonusInputs
                entries={DND_SKILLS.filter((s) => draft.skills[s.value] !== undefined).map((s) => ({ key: s.value, label: s.label, value: draft.skills[s.value]! }))}
                onChange={(key, value) => update("skills", { ...draft.skills, [key]: value })}
                ariaPrefix="Bonus de"
              />
            </div>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
            <Field label="Sens">
              <input type="text" value={draft.senses} onChange={(e) => update("senses", e.target.value)} placeholder="ex: vision dans le noir 18 m, Perception passive 13" className={lineInput} />
            </Field>
            <Field label="Langues">
              <input type="text" value={draft.languages} onChange={(e) => update("languages", e.target.value)} placeholder="ex: commun, gobelin" className={lineInput} />
            </Field>
            <Field label="Résistances">
              <input type="text" value={draft.resistances} onChange={(e) => update("resistances", e.target.value)} placeholder="ex: froid, feu" className={lineInput} />
            </Field>
            <Field label="Immunités" hint="Dégâts et états.">
              <input type="text" value={draft.immunities} onChange={(e) => update("immunities", e.target.value)} placeholder="ex: poison ; empoisonné, terrorisé" className={lineInput} />
            </Field>
          </div>
        </div>
      )}

      {/* ÉTAPE 4 – Traits & actions */}
      {stepIndex === 3 && (
        <div className="space-y-8 animate-in slide-in-from-right-4 fade-in">
          <div className="space-y-2">
            <h3 className="font-serif text-lg text-white">Traits</h3>
            <p className="text-[11px] text-white/40 italic">Particularités du monstre (ex : Odorat aiguisé, Tactique de meute).</p>
            <TextBlockList
              blocks={draft.traits}
              onChange={(traits) => update("traits", traits)}
              heading="Traits"
              addLabel="Ajouter un trait"
              titlePlaceholder="Titre (ex: Tactique de meute)"
              descriptionPlaceholder="Description du trait..."
              ariaContext="du monstre"
              itemNoun="trait"
            />
          </div>
          <div className="space-y-2">
            <h3 className="font-serif text-lg text-white">Actions</h3>
            <p className="text-[11px] text-white/40 italic">Attaques et autres actions (ex : Morsure, Attaques multiples).</p>
            <TextBlockList
              blocks={draft.actions}
              onChange={(actions) => update("actions", actions)}
              heading="Actions"
              addLabel="Ajouter une action"
              titlePlaceholder="Titre (ex: Morsure)"
              descriptionPlaceholder="ex: Attaque d'arme au corps à corps : +5 au toucher, allonge 1,50 m. Touché : 10 (2d6 + 3) dégâts perforants."
              ariaContext="du monstre"
              itemNoun="l'action"
            />
          </div>
        </div>
      )}

      {/* ÉTAPE 5 – Récapitulatif */}
      {saved && (
        <WizardRecap isEditing={isEditing}>
          <RecapSection title="Créature" onEdit={() => setStepIndex(0)}>
            <RecapGrid>
              <RecapField label="Nom" value={saved.name} />
              <RecapField label="Source" value={saved.source_book ?? ""} />
              <RecapField label="Visibilité" value={isCampaignScoped ? "Cette campagne uniquement" : "Bestiaire général"} />
              <RecapField label="Description" value={saved.description ?? ""} multiline wide />
              <RecapImage src={imagePreview} />
            </RecapGrid>
          </RecapSection>

          <RecapSection title="Profil" onEdit={() => setStepIndex(1)}>
            <RecapGrid>
              <RecapField label="Type et taille" value={formatMonsterSubtitle(saved)} />
              <RecapField label="Classe d'armure" value={formatArmorClass(saved)} />
              <RecapField label="Points de vie" value={formatHitPoints(saved)} />
              <RecapField label="Vitesse" value={saved.speed ?? ""} />
              <RecapField label="Facteur de puissance" value={formatChallengeRating(saved.challenge_rating)} />
            </RecapGrid>
          </RecapSection>

          <RecapSection title="Caractéristiques" onEdit={() => setStepIndex(2)}>
            <RecapGrid>
              <RecapField
                label="Caract. · Score · Mod · JdS"
                value={DND_ABILITIES.map(
                  (a) =>
                    `${a.value} · ${saved.abilities[a.value]} · ${formatBonus(abilityModifier(saved.abilities[a.value]))} · ${formatBonus(savingThrowBonus(saved, a.value))}${
                      saved.saving_throws[a.value] !== undefined ? " (maîtrisé)" : ""
                    }`,
                ).join("\n")}
                multiline
                wide
              />
              <RecapField label="Initiative" value={formatInitiative(saved.initiative)} />
              <RecapField label="Compétences" value={formatSkills(saved.skills)} />
              <RecapField label="Sens" value={saved.senses ?? ""} />
              <RecapField label="Langues" value={saved.languages ?? ""} />
              <RecapField label="Résistances" value={saved.resistances ?? ""} />
              <RecapField label="Immunités" value={saved.immunities ?? ""} />
            </RecapGrid>
          </RecapSection>

          <RecapSection title={`Traits (${saved.traits.length}) & actions (${saved.actions.length})`} onEdit={() => setStepIndex(3)}>
            <RecapGrid>
              <RecapField label="Traits" value={saved.traits.map((t) => t.title).join(", ")} wide />
              <RecapField label="Actions" value={saved.actions.map((a) => a.title).join(", ")} wide />
            </RecapGrid>
          </RecapSection>
        </WizardRecap>
      )}
    </DndWizardShell>
  );
}

/** Champs de bonus des jets de sauvegarde ou compétences cochés. */
function BonusInputs<K extends string>({
  entries,
  onChange,
  ariaPrefix,
}: {
  entries: { key: K; label: string; value: string }[];
  onChange: (key: K, value: string) => void;
  ariaPrefix: string;
}) {
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
      {entries.map((e) => (
        <label key={e.key} className="flex items-center gap-2 text-[12px] text-white/70">
          {e.label}
          <input
            type="text"
            value={e.value}
            onChange={(ev) => onChange(e.key, ev.target.value)}
            aria-label={`${ariaPrefix} ${e.label}`}
            className="w-12 bg-transparent border-b border-[#E3CCCD]/40 focus:border-[#E3CCCD]/80 py-0.5 text-center text-sm text-white outline-none"
          />
        </label>
      ))}
    </div>
  );
}
