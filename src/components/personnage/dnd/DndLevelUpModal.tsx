import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpCircle, Check, ChevronDown, Dices, Heart, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { DndFeatureCard } from "@/components/compendium/dnd/DndFeatureViews";
import { DndSearchPicker } from "@/components/compendium/dnd/DndSearchPicker";
import { Pill } from "@/components/compendium/dnd/DndWizardKit";
import { CharacterSpellPicker, FeatureChoicePicker, FeatureSourceBadge, StatPill } from "@/components/personnage/dnd/characterParts";
import { useLevelUpDndCharacter } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { DND_ABILITIES } from "@/types/dnd/backgrounds";
import type { DndAbilityBonuses, DndCharacter, DndCharacterContext } from "@/types/dnd/characters";
import {
  availableSubclasses,
  averageHitPointGain,
  classSpellList,
  featuresUnlockedAt,
  featuresUpgradedAt,
  finalAbilities,
  hitDieSize,
  isFeatFeature,
  pendingFeatureChoices,
  proficiencyBonusAt,
  progressionRow,
  requiresSubclass,
  spellLimits,
  validateLevelUpBonuses,
} from "@/types/dnd/characters";
import type { DndSubclass } from "@/types/dnd/classes";
import { classUsesColumns, spellListClassId, withSubclassMagic } from "@/types/dnd/classes";
import type { DndFeat } from "@/types/dnd/feats";
import { featCategoryInfo } from "@/types/dnd/feats";
import { abilityModifier, formatBonus } from "@/types/dnd/monsters";
import type { DndSpell } from "@/types/dnd/spells";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

interface DndLevelUpModalProps {
  character: DndCharacter;
  ctx: DndCharacterContext;
  /** Sous-classes de la classe du personnage. */
  subclasses: DndSubclass[];
  spells: DndSpell[];
  feats: DndFeat[];
  onClose: () => void;
}

function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/3 px-5 py-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-lg text-white">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/**
 * Montée de niveau : PV du niveau, sous-classe le cas échéant, aptitudes débloquées
 * (classe, sous-classe et traits d'espèce) avec leurs options, don facultatif et sorts.
 */
export function DndLevelUpModal({ character, ctx, subclasses, spells, feats, onClose }: DndLevelUpModalProps) {
  const levelUp = useLevelUpDndCharacter();
  const { cls } = ctx;
  const target = character.level + 1;
  const dieSize = hitDieSize(cls);
  const needsSubclass = !character.subclass_id && requiresSubclass(subclasses, target);

  const [hpGain, setHpGain] = useState<number>(averageHitPointGain(cls));
  const [subclassId, setSubclassId] = useState<string | null>(character.subclass_id);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [featId, setFeatId] = useState<string | null>(null);
  const [bonuses, setBonuses] = useState<DndAbilityBonuses>({});
  const [cantripIds, setCantripIds] = useState(character.cantrip_ids);
  const [spellIds, setSpellIds] = useState(character.spell_ids);

  const subclass = subclasses.find((s) => s.id === subclassId) ?? ctx.subclass;
  const levelCtx = { ...ctx, subclass: subclass ?? null };
  const allChoices = { ...character.feature_choices, ...choices };
  const unlocked = featuresUnlockedAt(levelCtx, target, allChoices, needsSubclass && !!subclassId);
  const unlockedKeys = new Set(unlocked.map((g) => g.key));
  const upgraded = featuresUpgradedAt(levelCtx, target, allChoices).filter((g) => !unlockedKeys.has(g.key));
  const offersFeat = unlocked.some((g) => isFeatFeature(g.feature));
  const [featOpen, setFeatOpen] = useState(offersFeat);

  // La sous-classe (déjà acquise ou choisie à ce niveau) peut apporter la magie d'une classe qui n'en a pas.
  const caster = withSubclassMagic(cls, levelCtx.subclass);
  const before = progressionRow(withSubclassMagic(cls, ctx.subclass), character.level);
  const after = progressionRow(caster, target);
  const limits = spellLimits(caster, target);
  const spellClassId = spellListClassId(cls, levelCtx.subclass);
  const classSpells = classSpellList(spells, spellClassId);
  const pickSubclass = (id: string) => {
    if (id === subclassId) return;
    setSubclassId(id);
    setCantripIds(character.cantrip_ids);
    setSpellIds(character.spell_ids);
  };
  const spellsById = new Map(spells.map((s) => [s.id, s]));
  const featOptions = useMemo(() => feats.filter((f) => f.category !== "origine"), [feats]);
  const abilitiesAfter = finalAbilities({ ...character, level: target, level_choices: [...character.level_choices, { level: target, hp_gain: hpGain, feat_id: featId, ability_bonuses: bonuses }] });
  const conModAfter = abilityModifier(abilitiesAfter.CON);
  const bonusError = validateLevelUpBonuses(bonuses);

  const changes: { label: string; from: string; to: string }[] = [];
  const pbBefore = proficiencyBonusAt(cls, character.level);
  const pbAfter = proficiencyBonusAt(cls, target);
  if (pbBefore !== pbAfter) changes.push({ label: "Bonus de maîtrise", from: formatBonus(pbBefore), to: formatBonus(pbAfter) });
  if (cls?.resource_name && before?.resources !== after?.resources) changes.push({ label: cls.resource_name, from: String(before?.resources ?? "—"), to: String(after?.resources ?? "—") });
  for (const col of cls?.progression_columns ?? []) {
    const from = before?.extras[col.key] ?? "";
    const to = after?.extras[col.key] ?? "";
    if (from !== to) changes.push({ label: col.label, from: from || "—", to: to || "—" });
  }
  if (caster?.is_spellcaster) {
    if (before?.cantrips !== after?.cantrips) changes.push({ label: "Sorts mineurs", from: String(before?.cantrips ?? 0), to: String(after?.cantrips ?? 0) });
    if (before?.prepared !== after?.prepared) changes.push({ label: "Sorts préparés", from: String(before?.prepared ?? 0), to: String(after?.prepared ?? 0) });
    after?.slots.forEach((count, i) => {
      const prev = before?.slots[i] ?? 0;
      if (count !== prev) changes.push({ label: `Emplacements niv. ${i + 1}`, from: String(prev), to: String(count) });
    });
  }

  const confirm = async () => {
    if (!Number.isInteger(hpGain) || hpGain < 1 || hpGain > dieSize) return alert(`Les PV gagnés doivent être compris entre 1 et ${dieSize}.`);
    if (needsSubclass && !subclassId) return alert("Choisissez une sous-classe.");
    const pending = pendingFeatureChoices(unlocked);
    if (pending.length) return alert(`« ${pending[0].feature.title} » : choisissez une option.`);
    if (bonusError) return alert(bonusError);
    if (limits && cantripIds.length > limits.cantrips) return alert(`Vous ne pouvez connaître que ${limits.cantrips} sorts mineurs.`);
    if (limits && spellIds.length > limits.prepared) return alert(`Vous ne pouvez préparer que ${limits.prepared} sorts.`);
    try {
      await levelUp.mutateAsync({
        character,
        input: { hp_gain: hpGain, subclass_id: subclassId, feature_choices: choices, feat_id: featId, ability_bonuses: bonuses, cantrip_ids: cantripIds, spell_ids: spellIds },
        conModAfter,
      });
      onClose();
    } catch (err) {
      alert("Erreur lors de la montée de niveau : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <ModalLayout>
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-4 border-b border-white/8 bg-black/10 flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{character.name}</p>
          <h2 className="font-serif text-2xl text-white tracking-wider flex items-center gap-2">
            <ArrowUpCircle className="w-5 h-5 text-[#E3CCCD]" /> Passage au niveau {target}
          </h2>
        </div>
        <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-6 space-y-4 scrollbar-thin scrollbar-thumb-white/8">
        {/* POINTS DE VIE */}
        <Section title="Points de vie" aside={<span className="text-[11px] text-white/45">Dé de vie {cls?.hit_die ?? "d8"}</span>}>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setHpGain(1 + Math.floor(Math.random() * dieSize))}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
            >
              <Dices className="w-3.5 h-3.5" /> Lancer 1{cls?.hit_die ?? "d8"}
            </button>
            <Pill active={hpGain === averageHitPointGain(cls)} onClick={() => setHpGain(averageHitPointGain(cls))}>
              Moyenne ({averageHitPointGain(cls)})
            </Pill>
            <label className="flex items-center gap-2 text-[12px] text-white/60">
              Résultat
              <input
                type="number"
                min={1}
                max={dieSize}
                value={hpGain}
                onChange={(e) => setHpGain(Number(e.target.value))}
                className="w-14 bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1 text-white text-sm text-center outline-none"
              />
            </label>
            <span className="flex items-center gap-1.5 text-[13px] text-white/80">
              <Heart className="w-3.5 h-3.5 text-emerald-300/70" />
              {hpGain} {formatBonus(conModAfter)} (Con) = <span className="font-semibold text-emerald-200">+{Math.max(1, hpGain + conModAfter)} PV</span>
            </span>
          </div>
        </Section>

        {/* ÉVOLUTION */}
        {changes.length > 0 && (
          <Section title="Évolution de la classe">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {changes.map((c) => (
                <StatPill key={c.label} label={c.label} value={`${c.from} → ${c.to}`} />
              ))}
            </div>
          </Section>
        )}

        {/* SOUS-CLASSE */}
        {needsSubclass && (
          <Section title="Sous-classe">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {availableSubclasses(subclasses, target).map((s) => {
                const active = s.id === subclassId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => pickSubclass(s.id)}
                    aria-pressed={active}
                    className={`text-left rounded-xl border px-3 py-2.5 transition-all ${active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/12" : "border-white/10 hover:border-white/25 hover:bg-white/5"}`}
                  >
                    <p className={`text-[13px] font-medium flex items-center gap-1.5 ${active ? "text-[#E3CCCD]" : "text-white"}`}>
                      {active && <Check className="w-3 h-3" />}
                      {s.name}
                    </p>
                    {s.description && <p className="text-[11px] text-white/50 line-clamp-3">{s.description}</p>}
                  </button>
                );
              })}
            </div>
          </Section>
        )}

        {/* APTITUDES DÉBLOQUÉES */}
        <Section title="Nouvelles aptitudes">
          {unlocked.length === 0 ? (
            <p className="text-[12px] text-white/40 italic">Aucune nouvelle aptitude à ce niveau.</p>
          ) : (
            <div className="space-y-2">
              {unlocked.map((g, i) => (
                <div key={g.key} className="space-y-1">
                  <FeatureSourceBadge granted={g} />
                  <DndFeatureCard
                    feature={g.feature}
                    num={i + 1}
                    spellsById={spellsById}
                    characterLevel={target}
                    spellsLoaded
                    resourceName={cls?.resource_name}
                    usesColumns={cls ? classUsesColumns(cls) : undefined}
                  />
                </div>
              ))}
            </div>
          )}
          <FeatureChoicePicker resourceName={cls?.resource_name} features={unlocked} choices={allChoices} onChoose={(key, option) => setChoices((c) => ({ ...c, [key]: option }))} />
        </Section>

        {/* APTITUDES QUI ÉVOLUENT */}
        {upgraded.length > 0 && (
          <Section title="Aptitudes améliorées">
            <div className="space-y-2">
              {upgraded.map((g, i) => (
                <div key={g.key} className="space-y-1">
                  <FeatureSourceBadge granted={g} />
                  <DndFeatureCard
                    feature={g.feature}
                    num={i + 1}
                    spellsById={spellsById}
                    characterLevel={target}
                    spellsLoaded
                    resourceName={cls?.resource_name}
                    usesColumns={cls ? classUsesColumns(cls) : undefined}
                  />
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* DON / AMÉLIORATION */}
        <section className="rounded-2xl border border-white/10 bg-white/3 px-5 py-4 space-y-3">
          <button type="button" onClick={() => setFeatOpen((o) => !o)} aria-expanded={featOpen} className="w-full flex items-center justify-between gap-3 text-left">
            <span>
              <span className="font-serif text-lg text-white">Don et amélioration de caractéristique</span>
              <span className="block text-[11px] text-white/45">{offersFeat ? "Une aptitude de ce niveau accorde un don." : "Facultatif : selon les aptitudes de votre classe."}</span>
            </span>
            <ChevronDown className={`w-4 h-4 text-white/50 transition-transform ${featOpen ? "rotate-180" : ""}`} />
          </button>
          {featOpen && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <p className="text-[10px] uppercase tracking-[0.15em] text-white/60">Don</p>
                <DndSearchPicker
                  items={featOptions}
                  value={featId}
                  onChange={setFeatId}
                  label="Don"
                  groupLabel={(f) => featCategoryInfo(f.category).plural}
                  emptyLabel="Aucun don dans le compendium."
                  placeholder="Choisir un don (facultatif)…"
                />
                {featId && (
                  <div className="text-[12px] text-white/65 space-y-1 pt-1">
                    {feats
                      .find((f) => f.id === featId)
                      ?.benefits.map((b, i) => (
                        <p key={i}>
                          <span className="text-[#E3CCCD]">{b.title}.</span> {b.description}
                        </p>
                      ))}
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] uppercase tracking-[0.15em] text-white/60">Augmentation de caractéristiques (+2, ou +1 et +1 ; 20 au plus)</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DND_ABILITIES.map((a) => (
                    <div key={a} className="flex items-center justify-between gap-2 rounded-lg border border-white/8 px-2.5 py-1.5">
                      <span className="text-[12px] text-white/75">
                        <span className="font-bold tracking-widest text-[#E3CCCD] mr-1.5">{a}</span>
                        {abilitiesAfter[a]}
                      </span>
                      <span className="flex gap-1">
                        {[0, 1, 2].map((v) => (
                          <Pill
                            key={v}
                            label={`${DND_ABILITY_LABELS[a]} +${v}`}
                            active={(bonuses[a] ?? 0) === v}
                            onClick={() =>
                              setBonuses((b) => {
                                const next = { ...b };
                                if (v === 0) delete next[a];
                                else next[a] = v;
                                return next;
                              })
                            }
                          >
                            +{v}
                          </Pill>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
                {bonusError && <p className="text-[12px] text-amber-200/90">{bonusError}</p>}
              </div>
            </div>
          )}
        </section>

        {/* SORTS */}
        {limits && (limits.cantrips > 0 || limits.prepared > 0) && (
          <Section title="Sorts">
            <CharacterSpellPicker
              campaignId={character.campaign_id}
              classId={spellClassId}
              spells={classSpells}
              limits={limits}
              cantripIds={cantripIds}
              spellIds={spellIds}
              onChange={(next) => {
                setCantripIds(next.cantrip_ids);
                setSpellIds(next.spell_ids);
              }}
            />
          </Section>
        )}
      </div>

      <div className="relative z-10 shrink-0 px-8 py-4 border-t border-white/8 bg-black/10 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-[13px] text-white/60 hover:text-white hover:bg-white/5 transition-colors">
          Annuler
        </button>
        <button
          onClick={confirm}
          disabled={levelUp.isPending}
          className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
        >
          <ArrowUpCircle className="w-3.5 h-3.5" />
          {levelUp.isPending ? "Enregistrement..." : `Passer au niveau ${target}`}
        </button>
      </div>
    </ModalLayout>
  );
}
