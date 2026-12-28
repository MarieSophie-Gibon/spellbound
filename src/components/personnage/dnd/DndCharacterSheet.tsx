import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import {
  ArrowUpCircle,
  Backpack,
  BookOpen,
  Brain,
  Check,
  Dices,
  Eye,
  Footprints,
  Heart,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Moon,
  MoreHorizontal,
  Pencil,
  Scale,
  ScrollText,
  UserRound,
  Shield,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import { AppSelect } from "@/components/ui/AppSelect";
import { isInsideSelectPopup } from "@/lib/selectPopup";
import { DndFeatureCard } from "@/components/compendium/dnd/DndFeatureViews";
import { lineInput, textArea, titleInput } from "@/components/compendium/dnd/DndWizardKit";
import { DndSpellCard } from "@/components/compendium/dnd/sorts/DndSpellCard";
import { ManageSpellsModal, ResourcesPanel, SpellSlotsTracker } from "@/components/personnage/dnd/DndCharacterSheetPanels";
import { DndInventoryTab } from "@/components/personnage/dnd/DndInventoryTab";
import { CommitInput, StatBonuses, StatPopover } from "@/components/personnage/dnd/DndStatPopover";
import { useUpdateDndCharacterTracking, type DndCharacterSheetPatch } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { DND_ABILITIES, formatBackgroundEquipment, skillLabel } from "@/types/dnd/backgrounds";
import type {
  DndCharacter,
  DndCharacterContext,
  DndCharacterSheet as Sheet,
  DndFeatureSource,
  DndPcAlignment,
  DndSheetEditForm,
  DndSkillLine,
  DndSkillProficiencyLevel,
  DndStatKey,
} from "@/types/dnd/characters";
import {
  DND_PC_ALIGNMENTS,
  DND_APPEARANCE_LABEL,
  DND_APPEARANCE_PLACEHOLDER,
  DND_BACKSTORY_LABEL,
  DND_BACKSTORY_PLACEHOLDER,
  FEATURE_SOURCE_LABELS,
  baseAbilityPatch,
  classSpellList,
  deriveCharacter,
  finalAbilities,
  formatCharacterSubtitle,
  longRestPatch,
  setSkillProficiency,
  sheetEditForm,
  sheetEditPatch,
  toggleSaveProficiency,
} from "@/types/dnd/characters";
import { classUsesColumns, spellListClassId, withSubclassMagic } from "@/types/dnd/classes";
import type { DndFeat } from "@/types/dnd/feats";
import { formatBonus } from "@/types/dnd/monsters";
import { formatSpeed, sizeLabel } from "@/types/dnd/species";
import type { DndSpell } from "@/types/dnd/spells";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

interface DndCharacterSheetProps {
  character: DndCharacter;
  ctx: DndCharacterContext;
  spells: DndSpell[];
  feats: DndFeat[];
  playerName: string | null;
  /** MJ, ou joueur propriétaire du PJ. */
  canEdit: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Rouvre l'assistant de création (classe, origines, équipement…). */
  onEdit?: () => void;
  onDelete?: () => void;
  onLevelUp?: () => void;
  /** Mise en page mobile, même design que la fiche PJ COF mobile. */
  mobile?: boolean;
}

const SKILL_SOURCE_LABELS: Record<NonNullable<DndSkillLine["source"]>, string> = {
  historique: "Maîtrise de l'historique",
  classe: "Maîtrise de la classe",
  ajout: "Maîtrise ajoutée",
};

const SKILL_LEVELS: { value: DndSkillProficiencyLevel; label: string }[] = [
  { value: "aucune", label: "Aucune" },
  { value: "maitrise", label: "Maîtrise" },
  { value: "expertise", label: "Expertise" },
];

type SheetTab = "general" | "capacites" | "grimoire" | "inventaire" | "histoire";

const sourcesHint = (sources: string[]) => (sources.length ? `Inclut : ${sources.join(", ")}` : undefined);
const clickHint = (label: string, sources: string[] = []) => [`Cliquer pour modifier ${label} ou ajouter un bonus`, sourcesHint(sources)].filter(Boolean).join("\n");

/**
 * Fiche d'un PJ D&D : toutes les valeurs sont calculées à partir de ses choix et du compendium.
 * Un clic sur une valeur (caractéristique, compétence, CA…) ouvre une bulle pour la modifier ou lui ajouter un bonus.
 * Le crayon (ou un clic sur un texte) passe les textes en édition ; un clic hors de la fiche ou Entrée enregistre.
 */
export function DndCharacterSheetView({ character, ctx, spells, feats, playerName, canEdit, isFullscreen, onToggleFullscreen, onEdit, onDelete, onLevelUp, mobile = false }: DndCharacterSheetProps) {
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showMobileHp, setShowMobileHp] = useState(false);
  const [form, setForm] = useState<DndSheetEditForm | null>(null);
  const [focusField, setFocusField] = useState<string | null>(null);
  const [openStat, setOpenStat] = useState<{ key: DndStatKey; rect: DOMRect } | null>(null);
  const editing = form !== null;
  const sheet = deriveCharacter(character, ctx);
  const { background } = ctx;
  const cls = withSubclassMagic(ctx.cls, ctx.subclass);
  const alignment = DND_PC_ALIGNMENTS.find((a) => a.value === character.alignment) ?? null;
  const tracking = useUpdateDndCharacterTracking();
  const patch = (p: DndCharacterSheetPatch) => tracking.mutate({ id: character.id, patch: p }, { onError: (err) => alert("Erreur : " + err.message) });
  const [managingSpells, setManagingSpells] = useState(false);
  const [tab, setTab] = useState<SheetTab>("general");
  const tabs: { key: SheetTab; label: string; short: string; icon: LucideIcon }[] = [
    { key: "general", label: "Général", short: "Général", icon: Shield },
    { key: "capacites", label: "Capacités & dons", short: "Capacités", icon: Sparkles },
    ...(sheet.spellcasting ? [{ key: "grimoire" as const, label: "Grimoire", short: "Grimoire", icon: Brain }] : []),
    { key: "inventaire", label: "Inventaire", short: "Inventaire", icon: Backpack },
    { key: "histoire", label: "Histoire", short: "Histoire", icon: BookOpen },
  ];
  const containerRef = useRef<HTMLDivElement>(null);
  const spellsById = new Map(spells.map((s) => [s.id, s]));
  const featsById = new Map(feats.map((f) => [f.id, f]));
  const characterFeats = [
    ...(background?.feat ? [{ label: `Don d'origine (${background.name})`, feat: featsById.get(background.feat.id) ?? null, name: background.feat.name }] : []),
    ...character.level_choices
      .filter((c) => c.feat_id)
      .map((c) => ({ label: `Niveau ${c.level}`, feat: featsById.get(c.feat_id as string) ?? null, name: featsById.get(c.feat_id as string)?.name ?? "Don introuvable" })),
  ];
  const meta = [
    playerName ? `Joueur : ${playerName}` : "Sans joueur",
    `${character.xp.toLocaleString("fr-FR")} PX${sheet.nextLevelXp !== null ? ` / ${sheet.nextLevelXp.toLocaleString("fr-FR")}` : ""}`,
  ].filter(Boolean);

  // ── Textes (mode édition) ──
  const startEdit = (field?: string) => {
    if (!canEdit || form) return;
    setFocusField(field ?? null);
    setForm(sheetEditForm(character));
  };
  const editableText = (field: string, label: string) =>
    canEdit && !editing ? { onClick: () => startEdit(field), title: `Cliquer pour modifier ${label}`, cursor: "cursor-text hover:bg-white/5 rounded-lg transition-colors" } : { cursor: "" };
  const set = <K extends keyof DndSheetEditForm>(key: K, value: DndSheetEditForm[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async () => {
    if (!form || tracking.isPending) return;
    const result = sheetEditPatch(character, form);
    if ("error" in result) return alert(result.error);
    try {
      await tracking.mutateAsync({ id: character.id, patch: result.patch });
      setForm(null);
    } catch (err) {
      alert("Erreur : " + (err as Error).message);
    }
  };
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  // Un clic hors de la fiche enregistre, comme sur la fiche COF.
  useEffect(() => {
    if (!editing) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && !containerRef.current?.contains(target) && !isInsideSelectPopup(target)) void saveRef.current();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [editing]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!editing) return;
    const tag = (e.target as HTMLElement).tagName;
    if (e.key === "Escape") setForm(null);
    else if (e.key === "Enter" && tag !== "TEXTAREA" && tag !== "BUTTON") {
      e.preventDefault();
      void save();
    }
  };

  // ── Valeurs chiffrées (bulles) ──
  const closeStat = useCallback(() => setOpenStat(null), []);
  /** Props d'un élément qui ouvre la bulle de cette valeur. */
  const statTrigger = (key: DndStatKey) =>
    canEdit ? { onClick: (e: ReactMouseEvent<HTMLElement>) => setOpenStat({ key, rect: e.currentTarget.getBoundingClientRect() }) } : {};
  const commit = (result: { error: string } | { patch: DndCharacterSheetPatch }) => {
    if ("error" in result) return result.error;
    patch(result.patch);
    return null;
  };
  const goToInventory = () => {
    setOpenStat(null);
    setTab("inventaire");
  };
  const bonusesSection = (key: DndStatKey) => (
    <StatBonuses
      key={`${key.kind}-${"ability" in key ? key.ability : "skill" in key ? key.skill : ""}`}
      statKey={key}
      bonuses={character.bonuses}
      inventory={sheet.inventory}
      isPending={tracking.isPending}
      onChange={(bonuses) => patch({ bonuses })}
      onGoToInventory={goToInventory}
    />
  );
  const baseScores = finalAbilities(character);

  const renderPopover = () => {
    if (!openStat) return null;
    const { key, rect } = openStat;
    const common = { anchor: rect, onClose: closeStat };
    switch (key.kind) {
      case "ability": {
        const a = key.ability;
        const s = sheet.saves[a];
        const fromOrigins = baseScores[a] - character.base_abilities[a];
        return (
          <StatPopover {...common} title={`${DND_ABILITY_LABELS[a]} (${a})`} subtitle={`Valeur ${sheet.abilities[a]} · modificateur ${formatBonus(sheet.modifiers[a])} · sauvegarde ${formatBonus(s.bonus)}`}>
            <CommitInput
              key={`base-${a}-${character.base_abilities[a]}`}
              autoFocus
              label="Valeur de base"
              initial={String(character.base_abilities[a])}
              hint={[fromOrigins ? `Historique et niveaux : ${formatBonus(fromOrigins)}` : null, sourcesHint(sheet.abilitySources[a])].filter(Boolean).join(" · ") || undefined}
              onCommit={(v) => commit(baseAbilityPatch(character, a, v))}
            />
            <label className={`flex items-center gap-2.5 ${s.fromClass ? "opacity-60" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                checked={s.proficient}
                disabled={s.fromClass || tracking.isPending}
                onChange={() => patch({ extra_proficiencies: toggleSaveProficiency(character.extra_proficiencies, a) })}
                className="w-4 h-4 accent-[#e9c46a]"
              />
              <span>Maîtrise du jet de sauvegarde{s.fromClass && <span className="text-white/50"> (classe)</span>}</span>
            </label>
            {bonusesSection(key)}
          </StatPopover>
        );
      }
      case "skill": {
        const line = sheet.skills.find((s) => s.skill === key.skill);
        if (!line) return null;
        const granted = line.source === "historique" || line.source === "classe";
        const level: DndSkillProficiencyLevel = line.expertise ? "expertise" : line.proficient ? "maitrise" : "aucune";
        return (
          <StatPopover {...common} title={line.label} subtitle={`${DND_ABILITY_LABELS[line.ability]} · bonus ${formatBonus(line.bonus)}`}>
            <div className="space-y-1.5">
              <div role="radiogroup" aria-label="Maîtrise" className="grid grid-cols-3 rounded-lg border border-white/15 overflow-hidden">
                {SKILL_LEVELS.map((l) => {
                  const disabled = tracking.isPending || (granted && l.value === "aucune");
                  return (
                    <button
                      key={l.value}
                      type="button"
                      role="radio"
                      aria-checked={level === l.value}
                      disabled={disabled}
                      onClick={() => patch({ extra_proficiencies: setSkillProficiency(character.extra_proficiencies, key.skill, l.value, granted) })}
                      className={`py-1.5 text-[12px] transition-colors disabled:cursor-not-allowed ${
                        level === l.value ? "bg-[#e9c46a]/20 text-[#f5dc9a] font-semibold" : disabled ? "text-white/25" : "text-white/70 hover:bg-white/10"
                      }`}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
              {granted && <p className="text-[10px] text-white/45">{SKILL_SOURCE_LABELS[line.source as "historique" | "classe"]} : seule l'expertise peut s'ajouter.</p>}
            </div>
            {bonusesSection(key)}
          </StatPopover>
        );
      }
      case "ac":
        return (
          <StatPopover {...common} title="Classe d'armure" subtitle={`${sheet.armorClass.value} · ${sheet.armorClass.detail}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/75">
                Armure équipée : <span className="text-white">{sheet.armorClass.detail}</span>
              </span>
              <button type="button" onClick={goToInventory} className="shrink-0 flex items-center gap-1 text-[11px] text-[#E3CCCD] hover:underline">
                <Backpack className="w-3.5 h-3.5" /> Inventaire
              </button>
            </div>
            {bonusesSection(key)}
          </StatPopover>
        );
      case "hp":
        return (
          <StatPopover {...common} title="Points de vie maximum" subtitle={`${sheet.hpMax} PV · ${sheet.hitDice.count}${sheet.hitDice.die}`}>
            {bonusesSection(key)}
          </StatPopover>
        );
      default: {
        const info = {
          initiative: { title: "Initiative", value: formatBonus(sheet.initiative.value) },
          speed: { title: "Vitesse", value: sheet.speedM !== null ? formatSpeed(sheet.speedM) : "—" },
          passive_perception: { title: "Perception passive", value: String(sheet.passivePerception.value) },
          spell_dc: { title: "DD des sorts", value: String(sheet.spellcasting?.saveDc ?? "—") },
          spell_attack: { title: "Attaque avec un sort", value: sheet.spellcasting ? formatBonus(sheet.spellcasting.attackBonus) : "—" },
        }[key.kind];
        return (
          <StatPopover {...common} title={info.title} subtitle={info.value}>
            {bonusesSection(key)}
          </StatPopover>
        );
      }
    }
  };

  // ── Mobile : même design que la fiche PJ COF mobile ──
  const mobileMenuItem = "w-full flex items-center gap-3 px-4 py-3 text-[13px] transition-colors text-left";
  const mobileMenuActions = [
    canEdit && { key: "edit", label: "Modifier la fiche", icon: Pencil, style: "text-white/85 hover:bg-white/10", run: () => startEdit() },
    canEdit && onLevelUp && character.level < 20 && {
      key: "level",
      label: sheet.canLevelUp ? `Niveau ${character.level + 1} (PX atteints)` : `Niveau ${character.level + 1}`,
      icon: ArrowUpCircle,
      style: "text-emerald-300/90 hover:bg-emerald-400/10",
      run: onLevelUp,
    },
    canEdit && { key: "rest", label: "Repos long", icon: Moon, style: "text-emerald-300/90 hover:bg-emerald-400/10", run: () => patch(longRestPatch(character)) },
    canEdit && onEdit && { key: "wizard", label: "Assistant de création", icon: Wand2, style: "text-white/85 hover:bg-white/10", run: onEdit },
    canEdit && onDelete && { key: "delete", label: "Supprimer", icon: Trash2, style: "text-red-400/85 hover:bg-red-400/10", run: onDelete },
  ].filter((a): a is { key: string; label: string; icon: LucideIcon; style: string; run: () => void } => !!a);

  const mobileTop = () => (
    <>
      {/* NAV MOBILE */}
      <div className="sticky top-0 z-50 mb-3">
        <div
          role="tablist"
          aria-label="Sections de la fiche"
          className={`grid gap-1 rounded-xl border border-[#E3CCCD]/35 bg-white/14 backdrop-blur-xl p-1.5 shadow-[0_10px_26px_rgba(0,0,0,0.25)] ${tabs.length >= 5 ? "grid-cols-5" : "grid-cols-4"}`}
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`h-10 rounded-lg text-[9px] font-bold uppercase tracking-wide transition-all flex flex-col items-center justify-center gap-0.5 ${
                tab === t.key ? "bg-white/24 text-white border border-[#E3CCCD]/55" : "text-white/82 bg-white/8 border border-transparent"
              }`}
            >
              <t.icon className="w-3 h-3" />
              <span className="truncate max-w-full px-0.5">{t.short}</span>
            </button>
          ))}
        </div>
      </div>

      {/* HEADER */}
      <div className="relative z-40 flex flex-col mb-1 shrink-0 gap-0.5 rounded-lg border border-[#E3CCCD]/28 bg-linear-to-r from-[#E3CCCD]/20 via-[#CDB7E3]/16 to-[#E3CCCD]/14 backdrop-blur-md p-1.5">
        <div className="flex justify-between px-0.5 gap-1 items-center">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {form ? (
              <input
                type="text"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                autoFocus={focusField === "name" || focusField === null}
                aria-label="Nom"
                className="font-serif text-lg text-white tracking-wide bg-transparent border-b border-[#E3CCCD]/60 outline-none focus:border-[#E3CCCD] w-full"
              />
            ) : (
              <>
                <h1 className="font-serif text-lg text-white tracking-wide truncate">{character.name}</h1>
                <span
                  className={`text-[8px] uppercase tracking-wider rounded-full px-1.5 py-0 shrink-0 border ${
                    sheet.canLevelUp && canEdit ? "text-amber-100 border-amber-300/60 bg-amber-300/15 animate-pulse" : "text-[#E3CCCD]/70 border-[#E3CCCD]/30"
                  }`}
                >
                  Niv. {character.level}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {editing ? (
              <>
                <button type="button" onClick={() => setForm(null)} aria-label="Annuler" className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={tracking.isPending}
                  aria-label="Enregistrer"
                  className="p-1.5 text-emerald-400/80 hover:text-emerald-300 hover:bg-white/10 rounded-full transition-colors disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              mobileMenuActions.length > 0 && (
                <div className="relative z-50">
                  <button
                    type="button"
                    onClick={() => setShowMobileMenu((v) => !v)}
                    className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                    aria-label="Options"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {showMobileMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowMobileMenu(false)} />
                      <div className="absolute right-0 top-full mt-1 z-50 w-56 rounded-xl border border-[#E3CCCD]/25 bg-[#1E1941]/95 backdrop-blur-xl shadow-2xl overflow-hidden">
                        {mobileMenuActions.map((a, i) => (
                          <button
                            key={a.key}
                            type="button"
                            onClick={() => {
                              setShowMobileMenu(false);
                              a.run();
                            }}
                            className={`${mobileMenuItem} ${a.style} ${i > 0 ? "border-t border-white/8" : ""}`}
                          >
                            <a.icon className="w-4 h-4 shrink-0" />
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )
            )}
          </div>
        </div>

        <p className="px-0.5 text-[10px] italic text-[#E3CCCD]/75 truncate">{formatCharacterSubtitle(ctx, character.level)}</p>
        {form ? (
          <label className="px-0.5 flex items-end gap-1.5 text-[10px] text-white/55">
            <input
              type="text"
              inputMode="numeric"
              value={form.xp}
              onChange={(e) => set("xp", e.target.value)}
              autoFocus={focusField === "xp"}
              aria-label="Points d'expérience"
              className={`${lineInput} w-20! text-center text-[11px]`}
            />
            PX{sheet.nextLevelXp !== null ? ` / ${sheet.nextLevelXp.toLocaleString("fr-FR")}` : ""}
          </label>
        ) : (
          <p className="px-0.5 text-[10px] text-white/45 truncate">{meta.join(" · ")}</p>
        )}
      </div>
    </>
  );

  /** Petite case chiffrée de l'encart combat (comme Init. / Déf. en COF). */
  const miniStat = (icon: LucideIcon, iconColor: string, label: string, value: string, key?: DndStatKey, marked?: boolean) => {
    const Icon = icon;
    const trigger = key ? statTrigger(key) : {};
    return (
      <button
        type="button"
        disabled={!("onClick" in trigger)}
        {...trigger}
        title={label}
        className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0 rounded-lg border bg-white/4 py-1 disabled:cursor-default ${marked ? "border-amber-300/30" : "border-[#E3CCCD]/20"}`}
      >
        <Icon className={`w-3 h-3 absolute top-1 left-1.5 ${iconColor}`} />
        <span className="font-mono text-[13px] font-bold text-white leading-none truncate max-w-full px-1">
          {value}
          {marked && <BonusMark />}
        </span>
        <span className="text-[8px] uppercase tracking-widest text-white/50">{label}</span>
      </button>
    );
  };


  const hpRatio = sheet.hpMax > 0 ? Math.max(0, Math.min(1, sheet.hpCurrent / sheet.hpMax)) : 0;

  const mobileGeneral = () => (
    <>
      {/* Card gauche + infos droite */}
      <div className="flex gap-2 items-stretch animate-in fade-in duration-200">
        <div className="relative shrink-0 self-start w-35 h-55 rounded-lg overflow-hidden">
          {character.image_url ? (
            <MagicCard imageUrl={character.image_url} imageFrame={character.card_frame} title={character.name} size="fluid" className="w-full! h-full!" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 border border-white/10 rounded-lg">
              <ImageIcon className="w-10 h-10 text-white/10" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 self-stretch">
          <div
            className="h-full border border-emerald-400/20 rounded-lg p-2.5 flex flex-col gap-2 shadow-inner"
            style={{ background: "linear-gradient(to right, rgba(16,185,129,0.05) 0%, rgba(6,78,59,0.2) 100%)" }}
          >
            {/* PV avec barre de progression : un appui ouvre le suivi (dégâts, soins…) */}
            <button
              type="button"
              onClick={() => setShowMobileHp(true)}
              disabled={!canEdit}
              className="flex flex-col gap-1 text-left disabled:cursor-default"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] uppercase tracking-wider text-white/70 flex items-center gap-1">
                  <Heart className="w-4 h-4 text-emerald-400" /> PV
                </span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[9px] font-bold text-emerald-300 bg-emerald-400/15 border border-emerald-400/30 rounded-full px-1.5 py-0.5 shrink-0">
                    {sheet.hitDice.count}
                    {sheet.hitDice.die}
                  </span>
                  <span className="font-mono text-[12px] font-bold text-white">
                    {sheet.hpCurrent}
                    <span className="text-white/50 font-normal text-[10px]">/{sheet.hpMax}</span>
                  </span>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${hpRatio * 100}%` }} />
              </div>
              {character.hp_temp > 0 && <span className="text-[10px] text-sky-200 tabular-nums">+{character.hp_temp} PV temp.</span>}
            </button>

            <div className="flex items-stretch gap-1.5">
              {miniStat(Shield, "text-sky-400/80", "CA", String(sheet.armorClass.value), { kind: "ac" }, sheet.armorClass.sources.length > 0)}
              {miniStat(Zap, "text-yellow-400/80", "Init.", formatBonus(sheet.initiative.value), { kind: "initiative" }, sheet.initiative.sources.length > 0)}
            </div>
            <div className="flex items-stretch gap-1.5">
              {miniStat(Footprints, "text-orange-400/80", "Vit.", sheet.speedM !== null ? formatSpeed(sheet.speedM) : "—", { kind: "speed" }, sheet.speedSources.length > 0)}
              {miniStat(Sparkles, "text-violet-400/80", "Maît.", formatBonus(sheet.proficiencyBonus))}
            </div>
            <div className="flex items-stretch gap-1.5">
              {miniStat(Eye, "text-emerald-400/80", "Perc. passive", String(sheet.passivePerception.value), { kind: "passive_perception" }, sheet.passivePerception.sources.length > 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Caractéristiques — pleine largeur (modificateur, sauvegarde en dessous) */}
      <div
        className="w-full rounded-lg shadow-inner grid grid-cols-6 py-2 px-1"
        style={{ background: "linear-gradient(to bottom, rgba(227,204,205,0.2) 0%, rgba(36,27,89,0.82) 100%)" }}
      >
        {DND_ABILITIES.map((a) => {
          const mod = sheet.modifiers[a];
          const save = sheet.saves[a];
          const trigger = statTrigger({ kind: "ability", ability: a });
          return (
            <button
              key={a}
              type="button"
              disabled={!canEdit}
              {...trigger}
              title={`${DND_ABILITY_LABELS[a]} ${sheet.abilities[a]} · sauvegarde ${formatBonus(save.bonus)}`}
              className="flex flex-col items-center gap-0.5 min-w-0 disabled:cursor-default"
            >
              <span className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/78">{a}</span>
              <span className={`font-mono text-sm font-bold leading-none ${mod > 0 ? "text-emerald-400" : mod < 0 ? "text-red-400" : "text-white/75"}`}>
                {formatBonus(mod)}
                {sheet.abilitySources[a].length > 0 && <BonusMark />}
              </span>
              <span className="text-[9px] text-white/45 tabular-nums">{sheet.abilities[a]}</span>
              <span className={`text-[8px] tabular-nums ${save.proficient ? "text-[#e9c46a] font-semibold" : "text-white/40"}`}>
                JdS {formatBonus(save.bonus)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Description */}
      {form ? (
        <textarea
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          autoFocus={focusField === "description"}
          placeholder="Description du personnage…"
          aria-label="Description"
          className={`${textArea} min-h-24`}
        />
      ) : (
        <div
          onClick={editableText("description", "").onClick}
          className={`max-h-40 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-lg p-2.5 flex gap-2 text-[12px] font-light text-white/90 leading-relaxed shadow-inner ${canEdit ? "cursor-text" : ""}`}
        >
          <span className="shrink-0 mt-0.5 text-[#E3CCCD]">✧</span>
          <div className="whitespace-pre-wrap">{character.description || "Aucune description renseignée."}</div>
        </div>
      )}

      {/* Suivi des PV (dégâts, soins, PV temporaires, repos long) */}
      {showMobileHp && canEdit && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setShowMobileHp(false)}>
          <div className="w-full max-w-sm rounded-2xl border border-emerald-400/30 bg-[#1E1941] p-4 shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-white">Points de vie</h3>
              <button type="button" onClick={() => setShowMobileHp(false)} aria-label="Fermer" className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
            <HitPointsTracker character={character} sheet={sheet} canEdit={canEdit} onPatch={patch} isPending={tracking.isPending} />
          </div>
        </div>
      )}
    </>
  );

  return (
    <div
      ref={containerRef}
      onKeyDown={onKeyDown}
      className={`flex-1 flex flex-col h-full min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 ${mobile ? "relative px-2 pb-5 pt-2 [scrollbar-gutter:stable]" : "p-3 md:p-5"}`}
    >
      {mobile && mobileTop()}
      {/* HEADER */}
      <div className={`${mobile ? "hidden" : "flex"} items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0`}>
        <div className="min-w-0 flex-1">
          {form ? (
            <div className="space-y-2 max-w-xl">
              <input
                type="text"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                autoFocus={focusField === "name" || focusField === null}
                aria-label="Nom"
                className={`${titleInput} font-serif`}
              />
              <p className="text-[12px] italic text-[#E3CCCD]/70">{formatCharacterSubtitle(ctx, character.level)}</p>
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex items-end gap-1.5 text-[11px] text-white/55">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.xp}
                    onChange={(e) => set("xp", e.target.value)}
                    autoFocus={focusField === "xp"}
                    aria-label="Points d'expérience"
                    className={`${lineInput} w-20! text-center text-[12px]`}
                  />
                  PX{sheet.nextLevelXp !== null ? ` / ${sheet.nextLevelXp.toLocaleString("fr-FR")}` : ""}
                </label>
              </div>
            </div>
          ) : (
            <>
              {(() => {
                const t = editableText("name", "le nom");
                return (
                  <h1 onClick={t.onClick} title={t.title} className={`font-serif text-2xl md:text-3xl text-white tracking-wider wrap-break-word ${t.cursor}`}>
                    {character.name}
                  </h1>
                );
              })()}
              <p className="text-[12px] italic text-[#E3CCCD]/70 mt-0.5">{formatCharacterSubtitle(ctx, character.level)}</p>
              {(() => {
                const t = editableText("xp", "les PX");
                return (
                  <p onClick={t.onClick} title={t.title} className={`text-[11px] text-white/40 mt-0.5 ${t.cursor}`}>
                    {meta.join(" · ")}
                  </p>
                );
              })()}
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canEdit && onLevelUp && character.level < 20 && !editing && (
            <button
              type="button"
              onClick={onLevelUp}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] transition-all ${
                sheet.canLevelUp
                  ? "border-amber-300/60 bg-amber-300/15 text-amber-100 shadow-[0_0_14px_rgba(252,211,77,0.35)] animate-pulse"
                  : "border-[#E3CCCD]/30 bg-[#29206A]/40 text-white/80 hover:bg-white/10"
              }`}
              title={sheet.canLevelUp ? "Les PX du niveau suivant sont atteints" : undefined}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" /> Niveau {character.level + 1}
            </button>
          )}
          {editing ? (
            <div className="flex items-center gap-1 bg-[#1E1941]/80 border border-amber-300/40 rounded-full px-2 py-1.5 backdrop-blur-md shadow-xl">
              <span className="hidden sm:inline text-[10px] uppercase tracking-widest text-amber-100/80 px-1.5">Édition</span>
              <button
                type="button"
                onClick={() => void save()}
                disabled={tracking.isPending}
                aria-label="Enregistrer"
                title="Enregistrer (Entrée)"
                className="p-1.5 text-emerald-200 hover:bg-emerald-300/10 rounded-full transition-colors disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setForm(null)}
                aria-label="Annuler"
                title="Annuler (Échap)"
                className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            (onToggleFullscreen || canEdit) && (
              <div className="flex items-center gap-1 bg-[#1E1941]/80 border border-[#E3CCCD]/20 rounded-full px-2 py-1.5 backdrop-blur-md shadow-xl">
                {onToggleFullscreen && (
                  <button
                    onClick={onToggleFullscreen}
                    aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
                    className="hidden md:block p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  >
                    {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                )}
                {canEdit && (
                  <button
                    onClick={() => startEdit()}
                    aria-label={`Modifier ${character.name}`}
                    title="Modifier les textes de la fiche (les valeurs se modifient d'un clic)"
                    className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
                {canEdit && onEdit && (
                  <button
                    onClick={onEdit}
                    aria-label={`Assistant de création de ${character.name}`}
                    title="Reprendre l'assistant de création (classe, origines, équipement…)"
                    className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  >
                    <Wand2 className="w-4 h-4" />
                  </button>
                )}
                {canEdit && onDelete && (
                  <button
                    onClick={onDelete}
                    aria-label={`Supprimer ${character.name}`}
                    className="p-1.5 text-white/60 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      {/* ONGLETS */}
      <div role="tablist" aria-label="Sections de la fiche" className={`${mobile ? "hidden" : "flex"} gap-1 border-b border-[#E3CCCD]/20 px-1 mb-3 overflow-x-auto scrollbar-thin scrollbar-thumb-white/10 shrink-0`}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-t-xl text-[10px] sm:text-[11px] font-bold uppercase tracking-widest transition-all border border-b-0 ${
              tab === t.key
                ? "bg-[#1E1941]/60 border-[#E3CCCD]/30 text-[#E3CCCD] relative z-10 -mb-px shadow-[0_-5px_15px_rgba(0,0,0,0.2)]"
                : "bg-black/10 border-transparent text-white/40 hover:text-white/80 hover:bg-white/5"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>
      <div className="space-y-3 flex-1">
        {tab === "general" && (
          <>
        {mobile && mobileGeneral()}
        {/* ILLUSTRATION + DESCRIPTION + COMBAT */}
        <div className={`${mobile ? "hidden" : "flex"} flex-col sm:flex-row gap-3 items-stretch`}>
          <div className="w-44 h-66 shrink-0 self-center sm:self-start rounded-2xl relative border border-white/10 overflow-hidden">
            {character.image_url ? (
              <MagicCard imageUrl={character.image_url} imageFrame={character.card_frame} title={character.name} size="fluid" className="w-full! h-full!" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <ImageIcon className="w-10 h-10 text-white/10" />
              </div>
            )}
          </div>

          <div className="w-full flex-1 min-w-0 flex flex-col gap-3 sm:min-h-66">
            {form ? (
              <textarea
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                autoFocus={focusField === "description"}
                placeholder="Description du personnage…"
                aria-label="Description"
                className={`${textArea} flex-1 min-h-24`}
              />
            ) : (
              <div
                onClick={editableText("description", "").onClick}
                title={editableText("description", "la description").title}
                className={`flex-1 min-h-16 max-h-40 sm:max-h-none overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-3 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner ${canEdit ? "cursor-text hover:border-[#E3CCCD]/40" : ""}`}
              >
                <span className="shrink-0 mt-0.5 text-[#E3CCCD]">✧</span>
                <div className="whitespace-pre-wrap">{character.description || "Aucune description renseignée."}</div>
              </div>
            )}

            <div className="shrink-0 bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl p-3 space-y-3 shadow-inner">
              <HitPointsTracker character={character} sheet={sheet} canEdit={canEdit} onPatch={patch} isPending={tracking.isPending} onOpenMax={statTrigger({ kind: "hp" }).onClick} />
              <div className="grid grid-cols-3 gap-2">
                <Chip
                  icon={Shield}
                  label="Classe d'armure"
                  value={String(sheet.armorClass.value)}
                  hint={[sheet.armorClass.detail, sourcesHint(sheet.armorClass.sources)].filter(Boolean).join(" — ")}
                  marked={sheet.armorClass.sources.length > 0}
                  {...statTrigger({ kind: "ac" })}
                />
                <Chip icon={Zap} label="Initiative" value={formatBonus(sheet.initiative.value)} hint={sourcesHint(sheet.initiative.sources)} marked={sheet.initiative.sources.length > 0} {...statTrigger({ kind: "initiative" })} />
                <Chip
                  icon={Footprints}
                  label="Vitesse"
                  value={sheet.speedM !== null ? formatSpeed(sheet.speedM) : "—"}
                  hint={sourcesHint(sheet.speedSources)}
                  marked={sheet.speedSources.length > 0}
                  {...statTrigger({ kind: "speed" })}
                />
                <Chip icon={Sparkles} label="Maîtrise" value={formatBonus(sheet.proficiencyBonus)} />
                <Chip
                  icon={Eye}
                  label="Perception passive"
                  value={String(sheet.passivePerception.value)}
                  hint={sourcesHint(sheet.passivePerception.sources)}
                  marked={sheet.passivePerception.sources.length > 0}
                  {...statTrigger({ kind: "passive_perception" })}
                />
                <Chip icon={Dices} label="Dés de vie" value={`${sheet.hitDice.count}${sheet.hitDice.die}`} />
              </div>
            </div>
          </div>
        </div>


        {/* CARACTÉRISTIQUES + COMPÉTENCES */}
        <div className={`border border-dashed border-[#E3CCCD]/25 rounded-2xl text-[13px] text-white/90 ${mobile ? "p-3 space-y-4" : "p-5 space-y-5"}`}>
          {/* Mobile : les caractéristiques sont dans la barre au-dessus. */}
          <div className={`${mobile ? "hidden" : "grid"} grid-cols-1 sm:grid-cols-2 gap-x-6`}>
            {[DND_ABILITIES.slice(0, 3), DND_ABILITIES.slice(3)].map((group, g) => (
              <table key={g} className="w-full text-center text-[13px] border-separate border-spacing-y-1">
                <thead className={g === 1 ? "sm:table-header-group hidden" : undefined}>
                  <tr className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">
                    <th className="text-left font-normal pl-3">Caract.</th>
                    <th className="font-normal">Score</th>
                    <th className="font-normal">Mod</th>
                    <th className="font-normal">JdS</th>
                  </tr>
                </thead>
                <tbody>
                  {group.map((a) => {
                    const save = sheet.saves[a];
                    const trigger = statTrigger({ kind: "ability", ability: a });
                    const hint = canEdit
                      ? clickHint(`${DND_ABILITY_LABELS[a]} et son jet de sauvegarde`, [...sheet.abilitySources[a], ...save.sources])
                      : sourcesHint([...sheet.abilitySources[a], ...save.sources]);
                    return (
                      <tr
                        key={a}
                        onClick={trigger.onClick}
                        title={hint}
                        className={`bg-[#29206A]/25 transition-colors ${canEdit ? "cursor-pointer hover:bg-[#29206A]/55" : ""} ${
                          openStat?.key.kind === "ability" && openStat.key.ability === a ? "bg-[#29206A]/70! outline outline-[#E3CCCD]/40 rounded-lg" : ""
                        }`}
                      >
                        <th scope="row" className="text-left pl-3 py-1.5 rounded-l-lg font-bold tracking-widest text-[#E3CCCD]">
                          {a}
                        </th>
                        <td className="font-serif text-white">
                          {sheet.abilities[a]}
                          {sheet.abilitySources[a].length > 0 && <BonusMark />}
                        </td>
                        <td className="text-white/75">{formatBonus(sheet.modifiers[a])}</td>
                        <td className={`rounded-r-lg ${save.proficient ? "text-[#e9c46a] font-semibold" : "text-white/75"}`}>
                          {save.proficient && <span className="mr-1 text-[8px] align-middle">●</span>}
                          {formatBonus(save.bonus)}
                          {save.sources.length > 0 && <BonusMark />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ))}
          </div>

          <div>
            <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60 mb-2">Compétences</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
              {sheet.skills.map((s) => {
                const label = [s.source ? SKILL_SOURCE_LABELS[s.source] : null, s.expertise ? "Expertise (maîtrise doublée)" : null].filter(Boolean).join(" · ");
                const hint = canEdit ? [label || null, clickHint(s.label, s.bonusSources)].filter(Boolean).join("\n") : [label, sourcesHint(s.bonusSources)].filter(Boolean).join("\n");
                const isOpen = openStat?.key.kind === "skill" && openStat.key.skill === s.skill;
                return (
                  <li key={s.skill}>
                    <button
                      type="button"
                      disabled={!canEdit}
                      {...statTrigger({ kind: "skill", skill: s.skill })}
                      title={hint || undefined}
                      className={`w-full flex items-center gap-2 text-left px-1.5 py-0.5 rounded transition-colors disabled:cursor-default ${canEdit ? "hover:bg-white/8" : ""} ${isOpen ? "bg-white/10" : ""}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          s.expertise ? "bg-[#e9c46a] ring-2 ring-[#e9c46a]/40 ring-offset-1 ring-offset-[#1E1941]" : s.proficient ? "bg-[#e9c46a]" : "border border-white/25"
                        }`}
                      />
                      <span className={s.proficient ? "text-white" : "text-white/60"}>{s.label}</span>
                      <span className="text-[10px] text-white/30">{s.ability}</span>
                      {s.expertise && <span className="text-[9px] uppercase tracking-wider text-[#e9c46a]/80">Exp.</span>}
                      <span className={`ml-auto tabular-nums ${s.proficient ? "text-[#e9c46a] font-semibold" : "text-white/70"}`}>
                        {formatBonus(s.bonus)}
                        {s.bonusSources.length > 0 && <BonusMark />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
            <StatRow label="Armes" value={sheet.weaponTrainings.join(", ")} />
            <StatRow label="Armures" value={sheet.armorTrainings.join(", ") || "Aucune"} />
            <StatRow label="Outils" value={background?.tool_proficiency} />
            {form ? (
              <EditRow label="Langues" hint="Le commun est toujours connu.">
                <input
                  type="text"
                  value={form.languages}
                  onChange={(e) => set("languages", e.target.value)}
                  autoFocus={focusField === "languages"}
                  placeholder="Elfique, Nain…"
                  aria-label="Langues"
                  className={lineInput}
                />
              </EditRow>
            ) : (
              <StatRow label="Langues" value={sheet.languages.join(", ")} onClick={canEdit ? () => startEdit("languages") : undefined} />
            )}
            {form ? (
              <EditRow label="Autres maîtrises" hint="Outils, armes, armures… séparés par des virgules.">
                <input
                  type="text"
                  value={form.other_proficiencies}
                  onChange={(e) => set("other_proficiencies", e.target.value)}
                  autoFocus={focusField === "other"}
                  placeholder="Outils de voleur, arcs longs…"
                  aria-label="Autres maîtrises"
                  className={lineInput}
                />
              </EditRow>
            ) : (
              (sheet.otherProficiencies.length > 0 || canEdit) && (
                <StatRow label="Autres maîtrises" value={sheet.otherProficiencies.join(", ")} onClick={canEdit ? () => startEdit("other") : undefined} />
              )
            )}
            <StatRow label="Taille" value={sizeLabel(character.size)} />
            {sheet.extras.map((e) => (
              <StatRow key={e.label} label={e.label} value={e.value} />
            ))}
          </div>
        </div>


          </>
        )}

        {/* INCANTATION */}
        {tab === "grimoire" && sheet.spellcasting && (
          <Panel
            title="Incantation"
            icon={Brain}
            action={
              canEdit && !editing ? (
                <button
                  type="button"
                  onClick={() => setManagingSpells(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-violet-300/40 text-[11px] text-violet-100 hover:bg-violet-300/10 transition-colors"
                >
                  <Pencil className="w-3 h-3" /> Gérer les sorts
                </button>
              ) : undefined
            }
          >
            <div className="flex flex-wrap gap-2 mb-3">
              <Badge>{DND_ABILITY_LABELS[sheet.spellcasting.ability]}</Badge>
              <Badge hint={canEdit ? clickHint("le DD des sorts", sheet.spellcasting.dcSources) : sourcesHint(sheet.spellcasting.dcSources)} {...statTrigger({ kind: "spell_dc" })}>
                DD {sheet.spellcasting.saveDc}
                {sheet.spellcasting.dcSources.length > 0 && <BonusMark />}
              </Badge>
              <Badge hint={canEdit ? clickHint("l'attaque avec un sort", sheet.spellcasting.attackSources) : sourcesHint(sheet.spellcasting.attackSources)} {...statTrigger({ kind: "spell_attack" })}>
                Attaque {formatBonus(sheet.spellcasting.attackBonus)}
                {sheet.spellcasting.attackSources.length > 0 && <BonusMark />}
              </Badge>
            </div>
            <SpellSlotsTracker character={character} cls={cls} slots={sheet.spellcasting.slots} canEdit={canEdit} onPatch={patch} isPending={tracking.isPending} />
            <SpellList title={`Sorts mineurs (${character.cantrip_ids.length}/${sheet.spellcasting.cantrips})`} ids={character.cantrip_ids} spellsById={spellsById} />
            <SpellList title={`Sorts préparés (${character.spell_ids.length}/${sheet.spellcasting.prepared})`} ids={character.spell_ids} spellsById={spellsById} />
          </Panel>
        )}

        {renderPopover()}

        {tab === "capacites" && (
          <>
            {/* RESSOURCES */}
            {(canEdit || sheet.resources.length > 0) && (
              <ResourcesPanel character={character} cls={cls} lines={sheet.resources} canEdit={canEdit} onPatch={patch} isPending={tracking.isPending} />
            )}
            {sheet.features.length === 0 && characterFeats.length === 0 && sheet.resources.length === 0 && !canEdit && <p className="text-[12px] text-white/40 italic px-1">Aucune capacité ni don.</p>}
        {/* APTITUDES */}
        {(["espece", "classe", "sous-classe"] as DndFeatureSource[]).map((source) => {
          const features = sheet.features.filter((g) => g.source === source);
          if (features.length === 0) return null;
          return (
            <Panel key={source} title={`${FEATURE_SOURCE_LABELS[source]} · ${features[0].sourceName}`} icon={Sparkles}>
              <div className="space-y-2">
                {features.map((g, i) => (
                  <div key={g.key} className="space-y-1">
                    {g.choice && (
                      <p className="text-[11px] text-[#E3CCCD]">
                        Choix retenu : <span className="font-semibold">{g.choice}</span>
                      </p>
                    )}
                    {g.feature.options.length > 0 && !g.choice && <p className="text-[11px] text-amber-200/80 italic">Option à choisir (modifier le personnage).</p>}
                    <DndFeatureCard
                      feature={g.feature}
                      num={i + 1}
                      spellsById={spellsById}
                      characterLevel={character.level}
                      spellsLoaded={spells.length > 0}
                      resourceName={source === "espece" ? null : cls?.resource_name}
                      usesColumns={cls && source !== "espece" ? classUsesColumns(cls) : undefined}
                      noun={source === "espece" ? "trait" : "aptitude"}
                    />
                  </div>
                ))}
              </div>
            </Panel>
          );
        })}

        {/* DONS */}
        {characterFeats.length > 0 && (
          <Panel title="Dons" icon={Sparkles}>
            <div className="space-y-2.5">
              {characterFeats.map((f, i) => (
                <div key={i} className="rounded-lg border border-white/8 bg-black/10 px-3 py-2 space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[12px] font-semibold text-white">{f.feat?.name ?? f.name}</p>
                    <span className="text-[10px] text-white/40">{f.label}</span>
                  </div>
                  {f.feat?.benefits.map((b, j) => (
                    <p key={j} className="text-[12px] text-white/70 leading-relaxed">
                      <span className="text-[#E3CCCD]">{b.title}.</span> {b.description}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </Panel>
        )}
          </>
        )}

        {/* INVENTAIRE */}
        {tab === "inventaire" && (
          <DndInventoryTab
            character={character}
            lines={sheet.inventory}
            purseCp={sheet.goldCp}
            equipment={ctx.equipment}
            canEdit={canEdit}
            isPending={tracking.isPending}
            onPatch={patch}
          />
        )}

        {/* HISTOIRE */}
        {tab === "histoire" && (
          <>
            <div className="flex flex-col gap-3">
              {/* HISTORIQUE */}
              <Panel title={background ? `Historique · ${background.name}` : "Historique"} icon={ScrollText}>
                {background ? (
                  <div className="space-y-2 text-[13px] text-white/85">
                    {background.description && <p className="whitespace-pre-wrap leading-relaxed text-white/75">{background.description}</p>}
                    <StatRow
                      label="Caractéristiques"
                      value={background.ability_scores
                        .map((a) => {
                          const bonus = character.background_bonuses[a];
                          return `${DND_ABILITY_LABELS[a]}${bonus ? ` (+${bonus})` : ""}`;
                        })
                        .join(", ")}
                    />
                    <StatRow label="Don d'origine" value={background.feat?.name} />
                    <StatRow label="Compétences" value={background.skill_proficiencies.map(skillLabel).join(", ")} />
                    <StatRow label="Outils" value={background.tool_proficiency} />
                    <StatRow label="Équipement" value={formatBackgroundEquipment(background.equipment)} />
                  </div>
                ) : (
                  <p className="text-[12px] text-white/40 italic">Aucun historique choisi (assistant de création).</p>
                )}
              </Panel>

              {/* ALIGNEMENT */}
              <Panel title={alignment ? `Alignement · ${alignment.label}` : "Alignement"} icon={Scale}>
                {form ? (
                  <div className="space-y-2">
                    <AppSelect
                      variant="box"
                      value={form.alignment ?? ""}
                      onValueChange={(v) => set("alignment", (v || null) as DndPcAlignment | null)}
                      autoFocus={focusField === "alignment"}
                      aria-label="Alignement"
                      options={[{ value: "", label: "Sans alignement", muted: true }, ...DND_PC_ALIGNMENTS.map((a) => ({ value: a.value, label: a.label }))]}
                    />
                    <p className="text-[13px] text-white/75 leading-relaxed">{DND_PC_ALIGNMENTS.find((a) => a.value === form.alignment)?.description ?? "—"}</p>
                  </div>
                ) : (
                  <div
                    onClick={canEdit ? () => startEdit("alignment") : undefined}
                    title={canEdit ? "Cliquer pour modifier l'alignement" : undefined}
                    className={`rounded-lg ${canEdit ? "cursor-text hover:bg-white/5 transition-colors" : ""}`}
                  >
                    {alignment ? (
                      <p className={`text-[13px] leading-relaxed ${alignment.evil ? "text-red-200/85" : "text-white/80"}`}>{alignment.description}</p>
                    ) : (
                      <p className="text-[12px] text-white/40 italic">Aucun alignement choisi.</p>
                    )}
                  </div>
                )}
              </Panel>
            </div>

            {/* APPARENCE */}
            <Panel title={DND_APPEARANCE_LABEL} icon={UserRound}>
              {form ? (
                <textarea
                  value={form.appearance}
                  onChange={(e) => set("appearance", e.target.value)}
                  autoFocus={focusField === "appearance"}
                  placeholder={DND_APPEARANCE_PLACEHOLDER}
                  aria-label={DND_APPEARANCE_LABEL}
                  className={`${textArea} min-h-24`}
                />
              ) : (
                <div
                  onClick={canEdit ? () => startEdit("appearance") : undefined}
                  title={canEdit ? "Cliquer pour modifier l'apparence" : undefined}
                  className={`text-[13px] font-light text-white/90 leading-relaxed whitespace-pre-wrap rounded-lg ${canEdit ? "cursor-text hover:bg-white/5 transition-colors" : ""}`}
                >
                  {character.appearance || <span className="italic text-white/40">Non renseignée.</span>}
                </div>
              )}
            </Panel>

            {/* PASSÉ ET PERSONNALITÉ */}
            <Panel title={DND_BACKSTORY_LABEL} icon={BookOpen}>
              {form ? (
                <textarea
                  value={form.backstory}
                  onChange={(e) => set("backstory", e.target.value)}
                  autoFocus={focusField === "backstory"}
                  placeholder={DND_BACKSTORY_PLACEHOLDER}
                  aria-label={DND_BACKSTORY_LABEL}
                  className={`${textArea} min-h-72`}
                />
              ) : (
                <div
                  onClick={canEdit ? () => startEdit("backstory") : undefined}
                  title={canEdit ? "Cliquer pour modifier le passé et la personnalité" : undefined}
                  className={`text-[14px] font-light text-white/90 leading-relaxed whitespace-pre-wrap min-h-32 rounded-lg ${canEdit ? "cursor-text hover:bg-white/5 transition-colors" : ""}`}
                >
                  {character.backstory || <span className="italic text-white/40">Aucune histoire renseignée.</span>}
                </div>
              )}
            </Panel>
          </>
        )}

        {managingSpells && sheet.spellcasting && (
          <ManageSpellsModal
            character={character}
            classId={spellListClassId(ctx.cls, ctx.subclass)}
            classSpells={classSpellList(spells, spellListClassId(ctx.cls, ctx.subclass))}
            limits={sheet.spellcasting}
            isPending={tracking.isPending}
            onSave={(next) => tracking.mutateAsync({ id: character.id, patch: next })}
            onClose={() => setManagingSpells(false)}
          />
        )}
      </div>
    </div>
  );
}

/** Repère d'une valeur modifiée par un bonus (le détail est dans l'infobulle). */
function BonusMark() {
  return (
    <sup className="ml-0.5 text-[9px] text-amber-300" aria-label="modifié par un bonus">
      ✦
    </sup>
  );
}

type ClickHandler = (e: ReactMouseEvent<HTMLElement>) => void;

function Chip({ icon: Icon, label, value, hint, marked, onClick }: { icon: LucideIcon; label: string; value: string; hint?: string; marked?: boolean; onClick?: ClickHandler }) {
  const content = (
    <>
      <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">
        <Icon className="w-3 h-3 shrink-0" /> <span className="truncate">{label}</span>
      </p>
      <p className="font-serif text-lg text-white leading-tight mt-0.5 wrap-break-word">
        {value}
        {marked && <BonusMark />}
      </p>
    </>
  );
  const style = `rounded-xl border bg-[#1E1941]/50 px-2.5 py-2 min-w-0 text-left ${marked ? "border-amber-300/30" : "border-white/10"}`;
  return onClick ? (
    <button type="button" onClick={onClick} title={[hint, `Cliquer pour modifier ${label.toLowerCase()} ou ajouter un bonus`].filter(Boolean).join("\n")} className={`${style} cursor-pointer hover:border-[#E3CCCD]/45 hover:bg-[#29206A]/50 transition-colors`}>
      {content}
    </button>
  ) : (
    <div className={style} title={hint || label}>
      {content}
    </div>
  );
}

function StatRow({ label, value, onClick }: { label: string; value?: string | null; onClick?: () => void }) {
  return (
    <div onClick={onClick} title={onClick ? `Cliquer pour modifier ${label.toLowerCase()}` : undefined} className={`flex gap-2 ${onClick ? "cursor-text hover:bg-white/5 rounded" : ""}`}>
      <span className="font-bold shrink-0">• {label} :</span>
      <span className="font-light">{value || "—"}</span>
    </div>
  );
}

function EditRow({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex gap-2 items-end" title={hint}>
      <span className="font-bold shrink-0 pb-1.5">• {label} :</span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

function Badge({ children, tone = "rose", hint, onClick }: { children: ReactNode; tone?: "rose" | "violet"; hint?: string; onClick?: ClickHandler }) {
  const style = `text-[11px] px-2 py-0.5 rounded-full border ${tone === "violet" ? "border-violet-300/40 text-violet-100 bg-violet-300/10" : "border-[#E3CCCD]/35 text-[#E3CCCD] bg-[#E3CCCD]/8"}`;
  return onClick ? (
    <button type="button" onClick={onClick} title={hint} className={`${style} cursor-pointer hover:bg-[#E3CCCD]/20 transition-colors`}>
      {children}
    </button>
  ) : (
    <span title={hint} className={style}>
      {children}
    </span>
  );
}

function Panel({ title, icon: Icon, action, children }: { title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-4 py-3 shadow-inner">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="font-serif text-xl text-white flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#E3CCCD]/70" /> {title}
        </h3>
        {action}
      </div>
      {children}
    </div>
  );
}

function SpellList({ title, ids, spellsById }: { title: string; ids: string[]; spellsById: Map<string, DndSpell> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="mb-3 last:mb-0">
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60 mb-1.5">{title}</p>
      {ids.length === 0 ? (
        <p className="text-[12px] text-white/40 italic">Aucun.</p>
      ) : (
        <div className="space-y-1.5">
          {ids.map((id) => {
            const spell = spellsById.get(id);
            return spell ? (
              <DndSpellCard key={id} spell={spell} isOpen={openId === id} onToggle={() => setOpenId((o) => (o === id ? null : id))} readOnly />
            ) : (
              <p key={id} className="text-[12px] text-white/35 italic">
                Sort introuvable.
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** PV actuels / max avec jauge ; dégâts (sur les PV temporaires d'abord) et soins pour le MJ ou le joueur. */
function HitPointsTracker({
  character,
  sheet,
  canEdit,
  onPatch,
  isPending,
  onOpenMax,
}: {
  character: DndCharacter;
  sheet: Sheet;
  canEdit: boolean;
  onPatch: (patch: DndCharacterSheetPatch) => void;
  isPending: boolean;
  /** Ouvre la bulle des PV max (bonus). */
  onOpenMax?: ClickHandler;
}) {
  const [amount, setAmount] = useState("");
  const value = Number(amount);
  const valid = Number.isInteger(value) && value > 0;
  const ratio = sheet.hpMax > 0 ? sheet.hpCurrent / sheet.hpMax : 0;
  const color = ratio > 0.5 ? "bg-emerald-400/50" : ratio > 0.25 ? "bg-amber-400/60" : "bg-red-400/60";

  const apply = (kind: "degats" | "soins" | "temp") => {
    if (!valid) return;
    let patch: Partial<Pick<DndCharacter, "hp_current" | "hp_temp">>;
    if (kind === "temp") patch = { hp_temp: value };
    else if (kind === "soins") patch = { hp_current: Math.min(sheet.hpMax, sheet.hpCurrent + value) };
    else {
      const absorbed = Math.min(character.hp_temp, value);
      patch = { hp_temp: character.hp_temp - absorbed, hp_current: Math.max(0, sheet.hpCurrent - (value - absorbed)) };
    }
    onPatch(patch);
    setAmount("");
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-[12px]">
        <span className="flex items-center gap-1.5 shrink-0 text-white/80">
          <Heart className="w-3.5 h-3.5 text-emerald-300/60" />
          <span className="font-medium tabular-nums">
            {sheet.hpCurrent} /{" "}
            {onOpenMax ? (
              <button
                type="button"
                onClick={onOpenMax}
                title={clickHint("les PV max", sheet.hpMaxSources)}
                className="tabular-nums rounded px-0.5 hover:bg-white/10 transition-colors"
              >
                {sheet.hpMax}
                {sheet.hpMaxSources.length > 0 && <BonusMark />}
              </button>
            ) : (
              <span title={sourcesHint(sheet.hpMaxSources)}>
                {sheet.hpMax}
                {sheet.hpMaxSources.length > 0 && <BonusMark />}
              </span>
            )}
          </span>
          <span className="text-[10px] uppercase tracking-widest text-white/40">PV</span>
          {character.hp_temp > 0 && <span className="text-sky-200 tabular-nums">+{character.hp_temp} temp.</span>}
        </span>
        <div role="meter" aria-label="Points de vie" aria-valuemin={0} aria-valuemax={sheet.hpMax} aria-valuenow={sheet.hpCurrent} className="flex-1 h-1.5 rounded-full bg-white/8 overflow-hidden">
          <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }} />
        </div>
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="PV"
            aria-label="Nombre de points de vie"
            className="w-16 bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-0.5 text-white text-[12px] text-center outline-none"
          />
          {[
            { kind: "degats" as const, label: "Dégâts", style: "text-red-200 border-red-300/30 hover:bg-red-300/10" },
            { kind: "soins" as const, label: "Soins", style: "text-emerald-200 border-emerald-300/30 hover:bg-emerald-300/10" },
            { kind: "temp" as const, label: "PV temp.", style: "text-sky-200 border-sky-300/30 hover:bg-sky-300/10" },
          ].map((b) => (
            <button
              key={b.kind}
              type="button"
              disabled={!valid || isPending}
              onClick={() => apply(b.kind)}
              className={`px-2 py-0.5 rounded-full border text-[11px] transition-colors disabled:opacity-30 ${b.style}`}
            >
              {b.label}
            </button>
          ))}
          <button
            type="button"
            disabled={isPending}
            onClick={() => onPatch(longRestPatch(character))}
            className="ml-auto flex items-center gap-1.5 text-[11px] text-white/45 hover:text-white transition-colors disabled:opacity-40"
            title="PV au maximum, PV temporaires retirés, toutes les ressources récupérées"
          >
            <Moon className="w-3.5 h-3.5" /> Repos long
          </button>
        </div>
      )}
    </div>
  );
}
