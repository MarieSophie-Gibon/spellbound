import { AppSelect } from "@/components/ui/AppSelect";
import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { MagicCard } from "@/components/ui/MagicCard";
import { DndFeatureCardList } from "@/components/compendium/dnd/DndFeatureViews";
import { Dices, Minus, Plus, Sparkles, TriangleAlert } from "lucide-react";
import { RecapField, RecapGrid, RecapImage, RecapSection, WizardRecap } from "@/components/compendium/cof/WizardRecap";
import { DndImageFramer } from "@/components/compendium/dnd/DndImageFramer";
import { DndImagePicker } from "@/components/compendium/dnd/DndImagePicker";
import { DndWizardShell, Field, Pill, lineInput, textArea, titleInput } from "@/components/compendium/dnd/DndWizardKit";
import { resolveStep, type WizardStep } from "@/components/compendium/dnd/wizardSteps";
import { CharacterSpellPicker, FeatureChoicePicker, FeatureSourceBadge, StatPill } from "@/components/personnage/dnd/characterParts";
import { useDndSubclasses } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { useDndImageDraft } from "@/hooks/systems/dnd5e/compendium/useDndImageDraft";
import type { SaveDndCharacterInput } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import type { DndAbility } from "@/types/dnd/compendium";
import type { DndBackground } from "@/types/dnd/backgrounds";
import { DND_ABILITIES, skillLabel } from "@/types/dnd/backgrounds";
import type { DndCharacter, DndCharacterDraft, DndCharacterValidationContext } from "@/types/dnd/characters";
import {
  CHARACTER_LANGUAGE_CHOICES,
  DND_ABILITY_METHODS,
  DND_PC_ALIGNMENTS,
  DND_APPEARANCE_LABEL,
  DND_APPEARANCE_PLACEHOLDER,
  DND_BACKSTORY_LABEL,
  DND_RARE_LANGUAGES,
  DND_STANDARD_LANGUAGES,
  POINT_BUY_BUDGET,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  STANDARD_ARRAY,
  abilityPool,
  availableSubclasses,
  characterToDraft,
  classSkillChoices,
  classSkillCount,
  classSpellList,
  createEmptyCharacterDraft,
  deriveCharacter,
  draftAsCharacter,
  grantedFeatures,
  pcAlignmentLabel,
  pointBuyCost,
  pointBuySpent,
  requiresSubclass,
  rollAbilityPool,
  spellLimits,
  suggestAbilityAssignment,
  validateBackgroundBonuses,
  validateCharacterAbilities,
  validateCharacterAlignment,
  validateCharacterCapacities,
  validateCharacterClass,
  validateCharacterDetails,
  validateCharacterDraft,
  validateCharacterOrigins,
} from "@/types/dnd/characters";
import type { DndClass } from "@/types/dnd/classes";
import { classUsesColumns, formatArmorTrainings, formatPrimaryAbilities, formatSavingThrows, formatStartingEquipment, formatWeaponTrainings, startingOptionLetter, spellListClassId, withSubclassMagic } from "@/types/dnd/classes";
import type { DndEquipment } from "@/types/dnd/equipment";
import { formatPrice } from "@/types/dnd/equipment";
import { DND_MAX_CHARACTER_LEVEL } from "@/types/dnd/features";
import { abilityModifier, formatBonus } from "@/types/dnd/monsters";
import type { DndSpecies } from "@/types/dnd/species";
import { creatureTypeLabel, formatSizes, formatSpeed, sizeLabel } from "@/types/dnd/species";
import type { DndSpell } from "@/types/dnd/spells";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

export interface DndCharacterCompendium {
  classes: DndClass[];
  species: DndSpecies[];
  backgrounds: DndBackground[];
  spells: DndSpell[];
  equipment: DndEquipment[];
}

interface DndCharacterWizardProps {
  campaignId: string;
  /** MJ / co-MJ : choisit le joueur et peut faire débuter le personnage au-delà du niveau 1. */
  isMJ: boolean;
  currentUserId: string | null;
  /** Joueurs de la campagne, pour l'attribution du PJ (MJ uniquement). */
  players: { user_id: string; pseudo: string }[];
  compendium: DndCharacterCompendium;
  save: { mutateAsync: (input: SaveDndCharacterInput) => Promise<string>; isPending: boolean };
  initialData?: DndCharacter;
  onClose: () => void;
  onSuccess?: (id: string) => void;
}

type V = DndCharacterValidationContext;

const BACKSTORY_QUESTIONS = [
  "Qui a fait votre éducation ?",
  "Parmi vos amis d'enfance, qui était le plus proche ?",
  "Avez-vous grandi avec un animal de compagnie ?",
  "Le sentiment amoureux vous est-il familier ?",
  "Avez-vous été membre d'une organisation (guilde, culte…) ?",
  "Quels aspects de votre passé vous inspirent dans vos aventures ?",
  "Quels traits de caractère, idéaux, liens et défauts le définissent ?",
];

const numberInput = "w-16 bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1 text-white text-sm text-center outline-none transition-colors";

/** Création d'un PJ D&D en suivant les étapes des règles : classe, origines, caractéristiques, alignement, détails. */
export function DndCharacterWizard({ campaignId, isMJ, currentUserId, players, compendium, save, initialData, onClose, onSuccess }: DndCharacterWizardProps) {
  const isEditing = !!initialData;
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<DndCharacterDraft>(() => (initialData ? characterToDraft(initialData) : createEmptyCharacterDraft(isMJ ? null : currentUserId)));
  const update = <K extends keyof DndCharacterDraft>(key: K, value: DndCharacterDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const { imageFile, imagePreview, pickImage, removeImage } = useDndImageDraft(draft.image_url, () => update("image_url", null));

  const subclassesQuery = useDndSubclasses(draft.class_id, campaignId);
  const subclasses = useMemo(() => subclassesQuery.data ?? [], [subclassesQuery.data]);

  const cls = compendium.classes.find((c) => c.id === draft.class_id) ?? null;
  const subclass = subclasses.find((s) => s.id === draft.subclass_id) ?? null;
  const species = compendium.species.find((s) => s.id === draft.species_id) ?? null;
  const background = compendium.backgrounds.find((b) => b.id === draft.background_id) ?? null;
  const vctx: V = { cls, subclasses, subclass, species, background };

  const steps: WizardStep<DndCharacterDraft>[] = [
    { label: "Classe", validate: (d) => validateCharacterClass(d, vctx) },
    { label: "Origines", validate: (d) => validateCharacterOrigins(d, vctx) },
    { label: "Caractéristiques", validate: (d) => validateCharacterAbilities(d, vctx) },
    { label: "Alignement", validate: validateCharacterAlignment },
    { label: "Capacités", validate: (d) => validateCharacterCapacities(d, vctx) },
    { label: "Détails", validate: validateCharacterDetails },
    { label: "Récapitulatif" },
  ];

  const goTo = (target: number) => {
    const { step, error } = resolveStep(steps, stepIndex, target, draft);
    setStepIndex(step);
    if (error) alert(error);
  };

  const handleSubmit = async () => {
    const error = validateCharacterDraft(draft, vctx);
    if (error) return alert(error);
    try {
      const id = await save.mutateAsync({ draft, ctx: vctx, imageFile });
      onSuccess?.(id);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // ── Changements en cascade ──
  const pickClass = (c: DndClass) =>
    setDraft((d) =>
      d.class_id === c.id
        ? d
        : { ...d, class_id: c.id, subclass_id: null, class_skills: [], class_equipment_option: 0, cantrip_ids: [], spell_ids: [] },
    );
  // Classe sans magie : les sorts viennent de la sous-classe, ils partent avec elle.
  const resetSubclassSpells = cls && !cls.is_spellcaster ? { cantrip_ids: [], spell_ids: [] } : {};
  const setLevel = (level: number) =>
    setDraft((d) => (subclass && subclass.entry_level > level ? { ...d, level, subclass_id: null, ...resetSubclassSpells } : { ...d, level }));
  const pickSubclass = (id: string) => setDraft((d) => (d.subclass_id === id ? d : { ...d, subclass_id: id, ...resetSubclassSpells }));
  const pickBackground = (b: DndBackground) =>
    setDraft((d) => (d.background_id === b.id ? d : { ...d, background_id: b.id, background_bonuses: {}, class_skills: d.class_skills.filter((s) => !b.skill_proficiencies.includes(s)) }));
  const pickSpecies = (s: DndSpecies) => setDraft((d) => ({ ...d, species_id: s.id, size: s.sizes.includes(d.size) ? d.size : (s.sizes[0] ?? d.size) }));

  const character = draftAsCharacter(draft, cls);
  const ctx = { cls, subclass, species, background, equipment: compendium.equipment };
  const sheet = deriveCharacter(character, ctx);
  const granted = grantedFeatures(ctx, draft.level, draft.feature_choices);
  const limits = spellLimits(withSubclassMagic(cls, subclass), draft.level);
  const spellClassId = spellListClassId(cls, subclass);
  const classSpells = classSpellList(compendium.spells, spellClassId);
  const equipmentNames = new Map(compendium.equipment.map((e) => [e.id, e.name]));
  const spellNames = new Map(compendium.spells.map((s) => [s.id, s.name]));
  const playerName = (id: string | null) => (id ? (players.find((p) => p.user_id === id)?.pseudo ?? (id === currentUserId ? "Vous" : "Joueur inconnu")) : "Aucun joueur");

  return (
    <DndWizardShell
      title={isEditing ? "Modifier le personnage" : "Nouveau personnage"}
      steps={steps}
      stepIndex={stepIndex}
      onStepClick={goTo}
      onClose={onClose}
      onSubmit={handleSubmit}
      isPending={save.isPending}
      submitLabel={isEditing ? "Confirmer les modifications" : "Créer le personnage"}
    >
      {/* ÉTAPE 1 – Classe */}
      {stepIndex === 0 && (
        <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
          <Field label="Classe *" hint="La classe englobe la vocation du personnage, ses talents et ses tactiques de prédilection.">
            {compendium.classes.length === 0 ? (
              <p className="text-[12px] text-white/40 italic">Aucune classe dans le compendium.</p>
            ) : (
              <ChoiceWithSummary items={compendium.classes} selected={cls} onPick={pickClass} emptyLabel="Sélectionnez une classe">
                {(c) => (
                  <>
                    {c.description && <p className="text-[11px] text-white/50 leading-relaxed whitespace-pre-wrap">{c.description}</p>}
                    <div className="space-y-1 text-[11px] text-white/60">
                      <SummaryRow label="Caract. principale" value={formatPrimaryAbilities(c.primary_abilities)} />
                      <SummaryRow label="Dé de vie" value={c.hit_die} />
                      <SummaryRow label="Jets de sauvegarde" value={formatSavingThrows(c.saving_throws)} />
                      <SummaryRow label="Armes" value={formatWeaponTrainings(c.weapon_trainings, c.weapon_note)} />
                      <SummaryRow label="Armures" value={formatArmorTrainings(c.armor_training) || "Aucune"} />
                      {c.is_spellcaster && c.spellcasting_ability && <SummaryRow label="Incantation" value={DND_ABILITY_LABELS[c.spellcasting_ability]} />}
                      {c.resource_name && <SummaryRow label="Ressource" value={c.resource_name} />}
                    </div>
                    <SummaryFeatures
                      title={`Aptitudes jusqu'au niveau ${draft.level}`}
                      features={c.features.filter((f) => f.level <= draft.level)}
                      spells={compendium.spells}
                      resourceName={c.resource_name}
                      usesColumns={classUsesColumns(c)}
                      characterLevel={draft.level}
                    />
                  </>
                )}
              </ChoiceWithSummary>
            )}
          </Field>

          <Field
            label="Niveau de départ"
            hint={isMJ ? "En général, un personnage débute au niveau 1 avec 0 PX ; le MD peut le faire débuter plus haut." : "Votre personnage débute au niveau 1 ; le MD peut le faire débuter plus haut."}
          >
            <AppSelect
              variant="box"
              value={String(draft.level)}
              onValueChange={(v) => setLevel(Number(v))}
              disabled={!isMJ}
              aria-label="Niveau de départ"
              className="w-40!"
              options={Array.from({ length: DND_MAX_CHARACTER_LEVEL }, (_, i) => ({ value: String(i + 1), label: `Niveau ${i + 1}` }))}
            />
          </Field>

          {cls && requiresSubclass(subclasses, draft.level) && (
            <Field label="Sous-classe *" hint="Accessible à ce niveau : ses aptitudes s'ajoutent à celles de la classe.">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableSubclasses(subclasses, draft.level).map((s) => {
                  const active = s.id === draft.subclass_id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => pickSubclass(s.id)}
                      aria-pressed={active}
                      className={`text-left rounded-xl border px-3 py-2.5 transition-all ${active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/12" : "border-white/10 hover:border-white/25 hover:bg-white/5"}`}
                    >
                      <p className={`text-[13px] font-medium ${active ? "text-[#E3CCCD]" : "text-white"}`}>{s.name}</p>
                      {s.description && <p className="text-[11px] text-white/50 line-clamp-2">{s.description}</p>}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
        </div>
      )}

      {/* ÉTAPE 2 – Origines */}
      {stepIndex === 1 && (
        <div className="space-y-8 animate-in slide-in-from-right-4 fade-in">
          <Field label="Historique *" hint="La place et l'occupation les plus formatrices du parcours du personnage.">
            {compendium.backgrounds.length === 0 ? (
              <p className="text-[12px] text-white/40 italic">Aucun historique dans le compendium.</p>
            ) : (
              <ChoiceWithSummary items={compendium.backgrounds} selected={background} onPick={pickBackground} emptyLabel="Sélectionnez un historique" illustrated={false}>
                {(b) => (
                  <>
                    {b.description && <p className="text-[11px] text-white/50 leading-relaxed whitespace-pre-wrap">{b.description}</p>}
                    <div className="space-y-1 text-[11px] text-white/60">
                      <SummaryRow label="Caractéristiques" value={b.ability_scores.map((a) => DND_ABILITY_LABELS[a]).join(", ")} />
                      <SummaryRow label="Don" value={b.feat?.name} />
                      <SummaryRow label="Compétences" value={b.skill_proficiencies.map(skillLabel).join(", ")} />
                      <SummaryRow label="Outils" value={b.tool_proficiency} />
                      <SummaryRow label="Équipement" value={b.equipment} />
                    </div>
                  </>
                )}
              </ChoiceWithSummary>
            )}
          </Field>

          <Field label="Espèce *" hint="Elle détermine la taille, la vitesse et des traits particuliers.">
            {compendium.species.length === 0 ? (
              <p className="text-[12px] text-white/40 italic">Aucune espèce dans le compendium.</p>
            ) : (
              <ChoiceWithSummary items={compendium.species} selected={species} onPick={pickSpecies} emptyLabel="Sélectionnez une espèce">
                {(s) => (
                  <>
                    {s.description && <p className="text-[11px] text-white/50 leading-relaxed whitespace-pre-wrap">{s.description}</p>}
                    <div className="space-y-1 text-[11px] text-white/60">
                      <SummaryRow label="Type de créature" value={creatureTypeLabel(s.creature_type)} />
                      <SummaryRow label="Taille" value={formatSizes(s.sizes)} />
                      <SummaryRow label="Vitesse" value={formatSpeed(s.speed_m)} />
                    </div>
                    {s.sizes.length > 1 && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="text-white/35">Taille du personnage ·</span>
                        {s.sizes.map((size) => (
                          <Pill key={size} active={draft.size === size} onClick={() => update("size", size)}>
                            {sizeLabel(size)}
                          </Pill>
                        ))}
                      </div>
                    )}
                    <SummaryFeatures title="Traits spéciaux" features={s.traits} spells={compendium.spells} noun="trait" characterLevel={draft.level} />
                  </>
                )}
              </ChoiceWithSummary>
            )}
          </Field>

          {cls && (
            <Field
              label={`Compétences de classe (${classSkillCount(cls, background)})`}
              hint={background ? "Les compétences déjà acquises par l'historique ne sont pas proposées." : "Choisissez d'abord l'historique."}
            >
              <div className="flex flex-wrap gap-1.5">
                {classSkillChoices(cls, background).map((s) => (
                  <Pill
                    key={s}
                    active={draft.class_skills.includes(s)}
                    onClick={() =>
                      setDraft((d) => {
                        if (d.class_skills.includes(s)) return { ...d, class_skills: d.class_skills.filter((x) => x !== s) };
                        const next = [...d.class_skills, s];
                        const max = classSkillCount(cls, background);
                        return { ...d, class_skills: next.length > max ? next.slice(next.length - max) : next };
                      })
                    }
                  >
                    {skillLabel(s)}
                  </Pill>
                ))}
              </div>
            </Field>
          )}

          <Field label={`Langues (${CHARACTER_LANGUAGE_CHOICES} en plus du commun)`} hint="Le personnage sait les parler, les lire et les écrire.">
            <div className="space-y-2">
              {[
                { title: "Courantes", list: DND_STANDARD_LANGUAGES },
                { title: "Rares", list: DND_RARE_LANGUAGES },
              ].map((group) => (
                <div key={group.title} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-white/35 w-20">{group.title}</span>
                  {group.list.map((l) => (
                    <Pill
                      key={l}
                      active={draft.languages.includes(l)}
                      onClick={() =>
                        setDraft((d) => {
                          if (d.languages.includes(l)) return { ...d, languages: d.languages.filter((x) => x !== l) };
                          const next = [...d.languages, l];
                          return { ...d, languages: next.length > CHARACTER_LANGUAGE_CHOICES ? next.slice(1) : next };
                        })
                      }
                    >
                      {l}
                    </Pill>
                  ))}
                </div>
              ))}
              <input
                type="text"
                value={draft.extra_languages}
                onChange={(e) => update("extra_languages", e.target.value)}
                placeholder="Autres langues accordées par une aptitude (séparées par des virgules)"
                aria-label="Autres langues"
                className={lineInput}
              />
            </div>
          </Field>

          <Field label="Équipement de départ" hint="La monnaie restante peut aussitôt se dépenser pour du matériel.">
            <div className="space-y-3">
              {cls && cls.starting_equipment.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-white/45">Classe</p>
                  {cls.starting_equipment.map((option, i) => (
                    <label key={i} className="flex items-start gap-2 text-[12px] text-white/80 cursor-pointer">
                      <input
                        type="radio"
                        name="class-equipment"
                        checked={draft.class_equipment_option === i}
                        onChange={() => update("class_equipment_option", i)}
                        className="accent-[#E3CCCD] mt-0.5"
                      />
                      <span>
                        <span className="text-[#E3CCCD]">({startingOptionLetter(i)})</span> {formatStartingEquipment([option], equipmentNames)}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {background && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-white/45">Historique</p>
                  {background.equipment?.trim() && (
                    <label className="flex items-start gap-2 text-[12px] text-white/80 cursor-pointer">
                      <input type="radio" name="bg-equipment" checked={draft.background_equipment_set} onChange={() => update("background_equipment_set", true)} className="accent-[#E3CCCD] mt-0.5" />
                      <span>{background.equipment}</span>
                    </label>
                  )}
                  <label className="flex items-start gap-2 text-[12px] text-white/80 cursor-pointer">
                    <input
                      type="radio"
                      name="bg-equipment"
                      checked={!draft.background_equipment_set || !background.equipment?.trim()}
                      onChange={() => update("background_equipment_set", false)}
                      className="accent-[#E3CCCD] mt-0.5"
                    />
                    <span>50 po</span>
                  </label>
                </div>
              )}
            </div>
          </Field>
        </div>
      )}

      {/* ÉTAPE 3 – Caractéristiques */}
      {stepIndex === 2 && (
        <AbilitiesStep draft={draft} setDraft={setDraft} cls={cls} background={background} />
      )}

      {/* ÉTAPE 4 – Alignement */}
      {stepIndex === 3 && (
        <div className="space-y-5 animate-in slide-in-from-right-4 fade-in">
          <p className="text-[12px] text-white/55 max-w-2xl">
            L'alignement combine la moralité (bon, mauvais ou neutre) et le rapport à l'ordre (loyal, chaotique ou neutre). Le jeu part du principe que les PJ ne sont pas mauvais : consultez votre MD avant d'en créer un.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-w-4xl">
            {DND_PC_ALIGNMENTS.map((a) => {
              const active = draft.alignment === a.value;
              return (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => update("alignment", a.value)}
                  aria-pressed={active}
                  className={`text-left rounded-xl border px-3 py-2.5 transition-all ${
                    active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/12" : a.evil ? "border-red-300/15 hover:border-red-300/35 hover:bg-red-300/5" : "border-white/10 hover:border-white/25 hover:bg-white/5"
                  }`}
                >
                  <p className={`text-[13px] font-medium flex items-center gap-2 ${active ? "text-[#E3CCCD]" : "text-white"}`}>
                    <span className="text-[10px] font-bold tracking-widest text-white/35 w-6">{a.short}</span>
                    {a.label}
                  </p>
                  <p className="text-[11px] text-white/50 mt-0.5">{a.description}</p>
                </button>
              );
            })}
          </div>
          {DND_PC_ALIGNMENTS.find((a) => a.value === draft.alignment)?.evil && (
            <p className="flex items-center gap-2 text-[12px] text-amber-200/90">
              <TriangleAlert className="w-3.5 h-3.5" /> Alignement mauvais : à valider avec votre MD.
            </p>
          )}
        </div>
      )}

      {/* ÉTAPE 5 – Capacités (aptitudes et sorts) */}
      {stepIndex === 4 && (
        <div className="space-y-8 animate-in slide-in-from-right-4 fade-in">
          <Field label={`Aptitudes acquises au niveau ${draft.level}`}>
            {granted.length === 0 ? (
              <p className="text-[12px] text-white/40 italic">Aucune aptitude.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {granted.map((g) => (
                  <li key={g.key} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/3 px-2 py-1 text-[12px] text-white/80">
                    {g.feature.title}
                    <FeatureSourceBadge granted={{ source: g.source, sourceName: "" }} />
                  </li>
                ))}
              </ul>
            )}
          </Field>

          {granted.some((g) => g.feature.options.length > 0) && (
            <Field label="Options à choisir">
              <FeatureChoicePicker
                resourceName={cls?.resource_name}
                features={granted}
                choices={draft.feature_choices}
                onChoose={(key, option) => update("feature_choices", { ...draft.feature_choices, [key]: option })}
              />
            </Field>
          )}

          {limits && (limits.cantrips > 0 || limits.prepared > 0) ? (
            <Field label="Sorts" hint={sheet.spellcasting ? `DD des sorts ${sheet.spellcasting.saveDc} · attaque ${formatBonus(sheet.spellcasting.attackBonus)}` : undefined}>
              <CharacterSpellPicker
                campaignId={campaignId}
                classId={spellClassId}
                spells={classSpells}
                limits={limits}
                cantripIds={draft.cantrip_ids}
                spellIds={draft.spell_ids}
                onChange={(next) => setDraft((d) => ({ ...d, ...next }))}
              />
            </Field>
          ) : (
            cls && <p className="text-[12px] text-white/40 italic">{cls.name} : pas de sorts à choisir à ce niveau.</p>
          )}
        </div>
      )}

      {/* ÉTAPE 6 – Détails */}
      {stepIndex === 5 && (
        <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_14rem_8rem] gap-x-8 gap-y-6">
            <Field label="Nom du personnage *">
              <input type="text" value={draft.name} onChange={(e) => update("name", e.target.value)} autoFocus placeholder="ex: Aelar Galanodel" className={titleInput} />
            </Field>
            <Field label="Joueur">
              {isMJ ? (
                <AppSelect
                  variant="box"
                  value={draft.user_id ?? ""}
                  onValueChange={(v) => update("user_id", v || null)}
                  aria-label="Joueur"
                  className="py-2.5!"
                  options={[{ value: "", label: "Aucun joueur", muted: true }, ...players.map((p) => ({ value: p.user_id, label: p.pseudo }))]}
                />
              ) : (
                <p className="py-3 text-sm text-white/70">{playerName(draft.user_id)}</p>
              )}
            </Field>
            <Field label="PX">
              <input type="text" inputMode="numeric" value={draft.xp} onChange={(e) => update("xp", e.target.value)} className={`${lineInput} py-3`} />
            </Field>
          </div>

          <Field label="Description" hint="Présentation générale du personnage.">
            <textarea value={draft.description} onChange={(e) => update("description", e.target.value)} placeholder="ex: Grand elfe au regard perçant..." className={`${textArea} h-28`} />
          </Field>

          <Field
            label={DND_BACKSTORY_LABEL}
            hint={
              <span>
                Pour vous guider : {BACKSTORY_QUESTIONS.join(" ")}
              </span>
            }
          >
            <textarea value={draft.backstory} onChange={(e) => update("backstory", e.target.value)} placeholder="ex: Élevé par sa tante, archiviste à... Curieux, loyal envers sa guilde, mais trop orgueilleux." className={textArea} />
          </Field>

          <Field label={DND_APPEARANCE_LABEL}>
            <textarea value={draft.appearance} onChange={(e) => update("appearance", e.target.value)} placeholder={DND_APPEARANCE_PLACEHOLDER} className={`${textArea} h-24`} />
          </Field>

          <Field label="Illustration" hint="Facultative. Formats image courants, 5 Mo maximum.">
            <DndImagePicker previewUrl={imagePreview} onPick={pickImage} onRemove={imagePreview ? removeImage : undefined} />
          </Field>
          {imagePreview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <DndImageFramer imageUrl={imagePreview} shape="card" frame={draft.card_frame} onChange={(frame) => update("card_frame", frame)} />
              <DndImageFramer imageUrl={imagePreview} shape="token" frame={draft.token_frame} onChange={(frame) => update("token_frame", frame)} />
            </div>
          )}

        </div>
      )}

      {/* ÉTAPE 7 – Récapitulatif */}
      {stepIndex === 6 && (
        <WizardRecap isEditing={isEditing}>
          <RecapSection title="Personnage" onEdit={() => goTo(5)}>
            <RecapGrid>
              <RecapField label="Nom" value={draft.name.trim()} />
              <RecapField label="Joueur" value={playerName(draft.user_id)} />
              <RecapField label="Classe" value={cls ? `${cls.name}${subclass ? ` (${subclass.name})` : ""} — niveau ${draft.level}` : null} />
              <RecapField label="Alignement" value={pcAlignmentLabel(draft.alignment)} />
              <RecapField label="Espèce" value={species ? `${species.name} (${sizeLabel(draft.size)})` : null} />
              <RecapField label="Historique" value={background ? `${background.name}${background.feat ? ` — don : ${background.feat.name}` : ""}` : null} />
              <RecapImage src={imagePreview} />
            </RecapGrid>
          </RecapSection>

          <RecapSection title="Valeurs calculées" onEdit={() => goTo(2)}>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
              {DND_ABILITIES.map((a) => (
                <StatPill key={a} label={a} value={`${sheet.abilities[a]} (${formatBonus(sheet.modifiers[a])})`} hint={DND_ABILITY_LABELS[a]} />
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              <StatPill label="PV max" value={String(sheet.hpMax)} />
              <StatPill label="Dés de vie" value={`${sheet.hitDice.count}${sheet.hitDice.die}`} />
              <StatPill label="CA" value={String(sheet.armorClass.value)} hint={sheet.armorClass.detail} />
              <StatPill label="Initiative" value={formatBonus(sheet.initiative.value)} />
              <StatPill label="Vitesse" value={sheet.speedM !== null ? formatSpeed(sheet.speedM) : "—"} />
              <StatPill label="Maîtrise" value={formatBonus(sheet.proficiencyBonus)} />
              <StatPill label="Perc. passive" value={String(sheet.passivePerception.value)} />
            </div>
          </RecapSection>

          <RecapSection title="Maîtrises" onEdit={() => goTo(1)}>
            <RecapGrid>
              <RecapField
                label="Jets de sauvegarde"
                value={DND_ABILITIES.filter((a) => sheet.saves[a].proficient)
                  .map((a) => `${DND_ABILITY_LABELS[a]} ${formatBonus(sheet.saves[a].bonus)}`)
                  .join(", ")}
              />
              <RecapField
                label="Compétences"
                value={sheet.skills
                  .filter((s) => s.proficient)
                  .map((s) => `${s.label} ${formatBonus(s.bonus)}`)
                  .join(", ")}
              />
              <RecapField label="Langues" value={sheet.languages.join(", ")} />
              <RecapField label="Outils" value={background?.tool_proficiency} />
              <RecapField label="Équipement" value={[...sheet.inventory.map((i) => (i.quantity > 1 ? `${i.quantity} × ${i.name}` : i.name)), formatPrice(sheet.goldCp)].filter(Boolean).join(", ")} wide />
            </RecapGrid>
          </RecapSection>

          <RecapSection title="Capacités" onEdit={() => goTo(4)}>
            <RecapGrid>
              <RecapField
                label="Aptitudes"
                value={granted.map((g) => (g.choice ? `${g.feature.title} (${g.choice})` : g.feature.title)).join(", ")}
                wide
              />
              {sheet.spellcasting && (
                <>
                  <RecapField label="Sorts mineurs" value={draft.cantrip_ids.map((id) => spellNames.get(id) ?? "?").join(", ")} />
                  <RecapField label="Sorts préparés" value={draft.spell_ids.map((id) => spellNames.get(id) ?? "?").join(", ")} />
                </>
              )}
            </RecapGrid>
          </RecapSection>

          <RecapSection title="Récit" onEdit={() => goTo(5)}>
            <RecapGrid>
              <RecapField label="Description" value={draft.description.trim()} multiline wide />
              <RecapField label={DND_BACKSTORY_LABEL} value={draft.backstory.trim()} multiline wide />
              <RecapField label={DND_APPEARANCE_LABEL} value={draft.appearance.trim()} multiline wide />
            </RecapGrid>
          </RecapSection>
        </WizardRecap>
      )}
    </DndWizardShell>
  );
}

// ── Choix avec card résumé (même présentation que le wizard PJ COF) ────

/** Liste des choix à gauche ; à droite, la card de l'élément choisi (illustration + résumé). */
function ChoiceWithSummary<T extends { id: string; name: string; image_url?: string | null }>({
  items,
  selected,
  onPick,
  emptyLabel,
  illustrated = true,
  children,
}: {
  items: T[];
  selected: T | null;
  onPick: (item: T) => void;
  emptyLabel: string;
  /** Faux pour les éléments sans illustration (historiques) : ni vignette ni MagicCard. */
  illustrated?: boolean;
  children: (item: T) => ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col gap-1 w-44 shrink-0 max-h-102 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 pr-1">
        {items.map((item) => {
          const active = item.id === selected?.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onPick(item)}
              aria-pressed={active}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all text-left ${active ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/8 text-[#E3CCCD]" : "border-white/10 bg-white/3 hover:border-white/20 hover:bg-white/5 text-white/60"}`}
            >
              {illustrated && (
                <div className="w-6 h-6 rounded-md overflow-hidden shrink-0 bg-white/8 flex items-center justify-center">
                  {item.image_url ? <img src={item.image_url} alt="" className="w-full h-full object-cover opacity-80" /> : <span className="text-white/15 text-xs">◈</span>}
                </div>
              )}
              <span className="text-[12px] font-medium flex-1 min-w-0 truncate">{item.name}</span>
              {active && <span className="text-[#E3CCCD]/60 text-[10px] shrink-0">✓</span>}
            </button>
          );
        })}
      </div>
      <div className="flex-1 min-w-0">
        {selected ? (
          <div className="flex gap-4 p-3 rounded-xl border border-white/12 bg-white/4">
            {illustrated && (
              <div className="pointer-events-none shrink-0 hidden md:block">
                <MagicCard title={selected.name} imageUrl={selected.image_url} />
              </div>
            )}
            <div className="flex-1 min-w-0 space-y-3 py-1 overflow-y-auto max-h-95 scrollbar-thin scrollbar-thumb-white/10 pr-1">
              <p className={`font-serif text-lg text-[#E3CCCD] ${illustrated ? "md:hidden" : ""}`}>{selected.name}</p>
              {children(selected)}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full rounded-xl border border-white/8 bg-white/2 min-h-28">
            <p className="text-[12px] text-white/20 italic">{emptyLabel}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <p>
      <span className="text-white/30">{label} ·</span> {value || "—"}
    </p>
  );
}

function SummaryFeatures({ title, ...props }: { title: string } & Omit<ComponentProps<typeof DndFeatureCardList>, "emptyLabel">) {
  if (props.features.length === 0) return null;
  return (
    <div className="space-y-1.5 pt-2 border-t border-white/8">
      <p className="text-[10px] uppercase tracking-[0.12em] text-[#E3CCCD]/50">{title}</p>
      <DndFeatureCardList {...props} emptyLabel="" />
    </div>
  );
}

// ── Étape « Caractéristiques » ─────────────────────────────────────────

function AbilitiesStep({
  draft,
  setDraft,
  cls,
  background,
}: {
  draft: DndCharacterDraft;
  setDraft: (updater: (d: DndCharacterDraft) => DndCharacterDraft) => void;
  cls: DndClass | null;
  background: DndBackground | null;
}) {
  const pool = abilityPool(draft.ability_method, draft.rolled);
  const values = draft.base_abilities;

  const setMethod = (method: DndCharacterDraft["ability_method"]) =>
    setDraft((d) => {
      if (d.ability_method === method) return d;
      const empty = Object.fromEntries(DND_ABILITIES.map((a) => [a, null])) as DndCharacterDraft["base_abilities"];
      if (method === "achat") return { ...d, ability_method: method, base_abilities: Object.fromEntries(DND_ABILITIES.map((a) => [a, POINT_BUY_MIN])) as DndCharacterDraft["base_abilities"] };
      if (method === "libre") return { ...d, ability_method: method, base_abilities: Object.fromEntries(DND_ABILITIES.map((a) => [a, d.base_abilities[a] ?? 10])) as DndCharacterDraft["base_abilities"] };
      return { ...d, ability_method: method, rolled: method === "aleatoire" ? [] : d.rolled, base_abilities: empty };
    });

  /** Attribue une valeur du lot ; si elle est déjà prise ailleurs, les deux caractéristiques échangent leurs valeurs. */
  const assign = (ability: DndAbility, value: number | null) =>
    setDraft((d) => {
      const next = { ...d.base_abilities, [ability]: value };
      const lot = abilityPool(d.ability_method, d.rolled) ?? [];
      if (value !== null) {
        const used = DND_ABILITIES.filter((a) => next[a] === value).length;
        const available = lot.filter((v) => v === value).length;
        if (used > available) {
          const other = DND_ABILITIES.find((a) => a !== ability && next[a] === value);
          if (other) next[other] = d.base_abilities[ability];
        }
      }
      return { ...d, base_abilities: next };
    });

  // En acquisition par points, la suggestion reprend la répartition des valeurs standard (elle coûte exactement 27 points).
  const suggest = () => setDraft((d) => ({ ...d, base_abilities: suggestAbilityAssignment(pool ?? STANDARD_ARRAY, cls) }));
  const suggestButton = (
    <button type="button" onClick={suggest} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/15 text-[12px] text-white/70 hover:text-white hover:bg-white/5 transition-colors">
      <Sparkles className="w-3.5 h-3.5" /> Répartition suggérée{cls ? ` (${cls.name})` : ""}
    </button>
  );
  const roll = () => setDraft((d) => ({ ...d, rolled: rollAbilityPool(), base_abilities: Object.fromEntries(DND_ABILITIES.map((a) => [a, null])) as DndCharacterDraft["base_abilities"] }));
  const spent = draft.ability_method === "achat" ? pointBuySpent(values) : 0;

  return (
    <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
      <Field label="Méthode" hint={DND_ABILITY_METHODS.find((m) => m.value === draft.ability_method)?.hint}>
        <div className="flex flex-wrap gap-1.5">
          {DND_ABILITY_METHODS.map((m) => (
            <Pill key={m.value} active={draft.ability_method === m.value} onClick={() => setMethod(m.value)}>
              {m.label}
            </Pill>
          ))}
        </div>
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        {draft.ability_method === "aleatoire" && (
          <button type="button" onClick={roll} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors">
            <Dices className="w-3.5 h-3.5" /> {draft.rolled.length ? "Relancer les dés" : "Lancer les dés"}
          </button>
        )}
        {pool && pool.length === 6 && (
          <>
            <span className="text-[12px] text-white/50">
              Valeurs : <span className="text-white/85 tabular-nums">{pool.join(", ")}</span>
            </span>
            {suggestButton}
          </>
        )}
        {draft.ability_method === "achat" && suggestButton}
        {draft.ability_method === "achat" && (
          <span className={`text-[12px] tabular-nums ${spent > POINT_BUY_BUDGET ? "text-red-300" : "text-white/60"}`}>
            Points restants : <span className="font-semibold">{POINT_BUY_BUDGET - spent}</span> / {POINT_BUY_BUDGET}
          </span>
        )}
      </div>

      {background ? (
        <BackgroundBonusPicker
          background={background}
          bonuses={draft.background_bonuses}
          baseValues={values}
          onChange={(background_bonuses) => setDraft((d) => ({ ...d, background_bonuses }))}
        />
      ) : (
        <p className="text-[12px] text-amber-200/80">Choisissez d'abord un historique (étape Origines) : il augmente trois de vos caractéristiques.</p>
      )}

      <table className="w-full max-w-3xl text-[13px] border-separate border-spacing-y-1">
        <thead>
          <tr className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">
            <th className="text-left font-normal pl-3">Caractéristique</th>
            <th className="font-normal">Valeur</th>
            <th className="font-normal">Historique</th>
            <th className="font-normal">Total</th>
            <th className="font-normal">Mod</th>
          </tr>
        </thead>
        <tbody>
          {DND_ABILITIES.map((a) => {
            const base = values[a];
            const bonus = draft.background_bonuses[a] ?? 0;
            const total = base === null ? null : Math.min(base + bonus, Math.max(20, base));
            const isPrimary = cls?.primary_abilities.includes(a);
            const bgAllowed = background?.ability_scores.includes(a);
            return (
              <tr key={a} className="bg-[#29206A]/25">
                <th scope="row" className="text-left pl-3 py-1.5 rounded-l-lg font-normal">
                  <span className="font-bold tracking-widest text-[#E3CCCD] mr-2">{a}</span>
                  <span className="text-white/60">{DND_ABILITY_LABELS[a]}</span>
                  {isPrimary && <span className="ml-2 text-[9px] uppercase tracking-widest text-amber-200/70">principale</span>}
                </th>
                <td className="text-center">
                  {pool ? (
                    <div className="inline-block w-20">
                      <AppSelect
                        variant="box"
                        value={base === null ? "" : String(base)}
                        onValueChange={(v) => assign(a, v ? Number(v) : null)}
                        aria-label={`Valeur de ${DND_ABILITY_LABELS[a]}`}
                        disabled={pool.length !== 6}
                        className="py-1! px-2!"
                        options={[{ value: "", label: "—", muted: true }, ...[...new Set(pool)].sort((x, y) => y - x).map((v) => ({ value: String(v), label: String(v) }))]}
                      />
                    </div>
                  ) : draft.ability_method === "achat" ? (
                    <span className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Diminuer ${DND_ABILITY_LABELS[a]}`}
                        onClick={() => setDraft((d) => ({ ...d, base_abilities: { ...d.base_abilities, [a]: Math.max(POINT_BUY_MIN, (d.base_abilities[a] ?? POINT_BUY_MIN) - 1) } }))}
                        className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center tabular-nums text-white">{base}</span>
                      <button
                        type="button"
                        aria-label={`Augmenter ${DND_ABILITY_LABELS[a]}`}
                        onClick={() => setDraft((d) => ({ ...d, base_abilities: { ...d.base_abilities, [a]: Math.min(POINT_BUY_MAX, (d.base_abilities[a] ?? POINT_BUY_MIN) + 1) } }))}
                        className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <span className="text-[10px] text-white/35 w-10 text-left">{pointBuyCost(base ?? POINT_BUY_MIN)} pt</span>
                    </span>
                  ) : (
                    <input
                      type="number"
                      value={base ?? ""}
                      onChange={(e) => setDraft((d) => ({ ...d, base_abilities: { ...d.base_abilities, [a]: e.target.value === "" ? null : Number(e.target.value) } }))}
                      aria-label={`Valeur de ${DND_ABILITY_LABELS[a]}`}
                      className={numberInput}
                    />
                  )}
                </td>
                <td className={`text-center tabular-nums ${bonus ? "text-emerald-300 font-semibold" : bgAllowed ? "text-white/40" : "text-white/20"}`}>
                  {bonus ? `+${bonus}` : bgAllowed ? "+0" : "—"}
                </td>
                <td className="text-center font-serif text-white text-base">{total ?? "—"}</td>
                <td className="text-center rounded-r-lg text-white/75">{total === null ? "—" : formatBonus(abilityModifier(total))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {draft.ability_method === "standard" && (
        <p className="text-[11px] text-white/40 italic">Valeurs standard : {STANDARD_ARRAY.join(", ")}.</p>
      )}
    </div>
  );
}

type BonusMode = "deux_un" | "trois";

/**
 * Ajustements de l'historique : il cite trois caractéristiques ; +2 à l'une et +1 à une autre,
 * ou +1 aux trois. Aucune valeur ne peut dépasser 20.
 */
function BackgroundBonusPicker({
  background,
  bonuses,
  baseValues,
  onChange,
}: {
  background: DndBackground;
  bonuses: DndCharacterDraft["background_bonuses"];
  baseValues: DndCharacterDraft["base_abilities"];
  onChange: (bonuses: DndCharacterDraft["background_bonuses"]) => void;
}) {
  const abilities = background.ability_scores;
  const [mode, setMode] = useState<BonusMode>(() => (abilities.length > 0 && abilities.every((a) => bonuses[a] === 1) ? "trois" : "deux_un"));
  const plusTwo = abilities.find((a) => bonuses[a] === 2) ?? null;
  const plusOne = mode === "deux_un" ? (abilities.find((a) => bonuses[a] === 1) ?? null) : null;
  const complete = validateBackgroundBonuses(bonuses, abilities) === null;

  const chooseMode = (next: BonusMode) => {
    setMode(next);
    onChange(next === "trois" ? Object.fromEntries(abilities.map((a) => [a, 1])) : {});
  };
  const setTwo = (a: DndAbility) => onChange({ [a]: 2, ...(plusOne && plusOne !== a ? { [plusOne]: 1 } : {}) });
  const setOne = (a: DndAbility) => onChange({ ...(plusTwo && plusTwo !== a ? { [plusTwo]: 2 } : {}), [a]: 1 });
  /** La valeur dépasserait 20 avec ce bonus. */
  const overCap = (a: DndAbility, bonus: number) => (baseValues[a] ?? 0) + bonus > 20;

  const abilityPills = (selected: DndAbility | null, excluded: DndAbility | null, bonus: number, onPick: (a: DndAbility) => void) => (
    <div className="flex flex-wrap gap-1.5">
      {abilities.map((a) =>
        a === excluded ? null : (
          <Pill key={a} active={selected === a} onClick={() => onPick(a)}>
            {DND_ABILITY_LABELS[a]}
            {overCap(a, bonus) ? " (max 20)" : ""}
          </Pill>
        ),
      )}
    </div>
  );

  return (
    <div className={`rounded-xl border px-4 py-3 space-y-3 ${complete ? "border-emerald-300/25 bg-emerald-300/5" : "border-amber-300/40 bg-amber-300/5"}`}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[12px] text-white/75">
          Ajustements de l'historique <span className="text-[#E3CCCD]">{background.name}</span> :{" "}
          <span className="text-white/50">{abilities.map((a) => DND_ABILITY_LABELS[a]).join(", ")}</span>
        </p>
        <span className={`text-[11px] ${complete ? "text-emerald-300" : "text-amber-200/90"}`}>{complete ? "✓ Ajustements choisis" : "À choisir"}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Pill active={mode === "deux_un"} onClick={() => chooseMode("deux_un")}>
          +2 à l'une, +1 à une autre
        </Pill>
        <Pill active={mode === "trois"} onClick={() => chooseMode("trois")}>
          +1 aux trois
        </Pill>
      </div>
      {mode === "deux_un" ? (
        <div className="grid grid-cols-[2.5rem_1fr] gap-x-3 gap-y-2 items-center">
          <span className="text-[13px] font-semibold text-emerald-300">+2</span>
          {abilityPills(plusTwo, null, 2, setTwo)}
          <span className="text-[13px] font-semibold text-emerald-300/80">+1</span>
          {abilityPills(plusOne, plusTwo, 1, setOne)}
        </div>
      ) : (
        <p className="text-[12px] text-white/60">{abilities.map((a) => `${DND_ABILITY_LABELS[a]} +1`).join(" · ")}</p>
      )}
    </div>
  );
}
