import { useState, type ReactNode } from "react";
import { CopyPlus, Eye, Footprints, Maximize2, Minimize2, Shield, Skull, Sparkles, X, Zap } from "lucide-react";
import { AttackItem, CapacityItem, CombatantPortrait } from "../CombatantCard";
import type { Combatant, ConditionKey } from "../types";
import type { DndCombatantSource } from "./dndCombat";
import { DND_ABILITIES } from "@/types/dnd/backgrounds";
import { FEATURE_SOURCE_LABELS, formatCharacterSubtitle } from "@/types/dnd/characters";
import { abilityModifier, formatBonus, formatChallengeRating, formatMonsterSubtitle, formatSkills, savingThrowBonus } from "@/types/dnd/monsters";
import { formatDamage, formatProperties } from "@/types/dnd/equipment";
import { formatSpeed } from "@/types/dnd/species";
import { spellLevelLabel, type DndSpell } from "@/types/dnd/spells";
import type { DndAbility } from "@/types/dnd/compendium";

type PjSection = "armes" | "sorts" | "aptitudes" | "ressources";

const PJ_FILTERS: { key: PjSection; label: string; activeClass: string }[] = [
  { key: "armes", label: "Armes", activeClass: "text-[#f4a261] border-[#f4a261]/50 bg-[#f4a261]/10" },
  { key: "sorts", label: "Sorts", activeClass: "text-[#c4b5fd] border-[#c4b5fd]/50 bg-[#c4b5fd]/10" },
  { key: "aptitudes", label: "Aptitudes", activeClass: "text-[#90e0ef] border-[#90e0ef]/50 bg-[#90e0ef]/10" },
  { key: "ressources", label: "Ressources", activeClass: "text-[#e9c46a] border-[#e9c46a]/50 bg-[#e9c46a]/10" },
];

interface DndCombatantCardProps {
  combatant: Combatant;
  /** Fiche D&D du combattant ; null si elle est introuvable (supprimée) ou en cours de chargement. */
  source: DndCombatantSource | null;
  spells: DndSpell[];
  onUpdatePv: (newPv: number) => void;
  onToggleCondition: (cond: ConditionKey) => void;
  /** Initiative obtenue au dé (null : revenir au bonus de la fiche). */
  onSetInitiative: (value: number | null) => void;
  onClose?: () => void;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
  onDuplicate?: () => void;
}

interface AbilityLine {
  key: DndAbility;
  mod: number;
  save: number;
  saveProficient: boolean;
}

/** Carte d'un combattant D&D sur la battle map : même présentation que la carte COF. */
export function DndCombatantCard({
  combatant,
  source,
  spells,
  onUpdatePv,
  onToggleCondition,
  onSetInitiative,
  onClose,
  isExpanded = false,
  onToggleExpanded,
  onDuplicate,
}: DndCombatantCardProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Set<PjSection>>(new Set(PJ_FILTERS.map((f) => f.key)));
  const [initDraft, setInitDraft] = useState<string | null>(null);
  const toggleItem = (key: string) =>
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const toggleFilter = (key: PjSection) =>
    setFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const isMonster = combatant.type === "monster";
  const isNPC = combatant.type === "npc";
  const instanceMatch = combatant.name.match(/^(.*?) #(\d+)$/);
  const displayName = instanceMatch ? instanceMatch[1] : combatant.name;
  const hasRolledInit = typeof combatant.statOverrides?.initiative === "number";

  // ── Valeurs affichées ──
  let subtitle = "";
  let speed = "—";
  let extraStat: { icon: ReactNode; value: string; label: string } | null = null;
  let abilities: AbilityLine[] = [];
  if (source?.kind === "pj") {
    const { sheet, character, ctx } = source;
    subtitle = formatCharacterSubtitle(ctx, character.level);
    speed = sheet.speedM !== null ? formatSpeed(sheet.speedM) : "—";
    extraStat = { icon: <Eye className="w-3 h-3" />, value: String(sheet.passivePerception.value), label: "Perception passive" };
    abilities = DND_ABILITIES.map((a) => ({ key: a, mod: sheet.modifiers[a], save: sheet.saves[a].bonus, saveProficient: sheet.saves[a].proficient }));
  } else if (source) {
    const m = source.kind === "monster" ? source.monster : source.npc;
    subtitle = formatMonsterSubtitle(m, source.kind === "npc" ? source.speciesName : undefined);
    speed = m.speed || "—";
    extraStat = { icon: <Skull className="w-3 h-3" />, value: formatChallengeRating(m.challenge_rating), label: "Facteur de puissance" };
    abilities = DND_ABILITIES.map((a) => ({ key: a, mod: abilityModifier(m.abilities[a]), save: savingThrowBonus(m, a), saveProficient: m.saving_throws[a] !== undefined }));
  }

  const commitInit = () => {
    if (initDraft === null) return;
    const trimmed = initDraft.trim();
    if (trimmed === "") onSetInitiative(null);
    else {
      const value = Number(trimmed.replace("−", "-"));
      if (Number.isInteger(value)) onSetInitiative(value);
    }
    setInitDraft(null);
  };

  const initRow = (
    <div className="flex items-center justify-between gap-1 px-0.5" title={hasRolledInit ? "Initiative obtenue au dé (cliquer pour la changer, vide = bonus de la fiche)" : "Bonus d'initiative (cliquer pour saisir le jet de dé)"}>
      <span className={hasRolledInit ? "text-amber-300/80" : "text-white/35"}>
        <Zap className="w-3 h-3" />
      </span>
      {initDraft !== null ? (
        <input
          autoFocus
          value={initDraft}
          onChange={(e) => setInitDraft(e.target.value)}
          onBlur={commitInit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitInit();
            if (e.key === "Escape") setInitDraft(null);
          }}
          onClick={(e) => e.stopPropagation()}
          inputMode="numeric"
          aria-label="Initiative"
          className="w-7 bg-white/15 border border-white/30 rounded text-center text-[10px] text-white font-bold outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInitDraft(String(combatant.initiative));
          }}
          className={`text-[10px] font-bold rounded px-0.5 hover:bg-white/10 ${hasRolledInit ? "text-amber-200" : "text-[#E3CCCD]"}`}
        >
          {hasRolledInit ? combatant.initiative : formatBonus(combatant.initiative)}
        </button>
      )}
    </div>
  );

  const quickStats = [
    { icon: <Shield className="w-3 h-3" />, value: String(combatant.defense ?? 0), label: "Classe d'armure" },
    { icon: <Footprints className="w-3 h-3" />, value: speed, label: "Vitesse" },
    ...(source?.kind === "pj" ? [{ icon: <Sparkles className="w-3 h-3" />, value: formatBonus(source.sheet.proficiencyBonus), label: "Bonus de maîtrise" }] : []),
    ...(extraStat ? [extraStat] : []),
  ];

  const statLine = (stat: { icon: ReactNode; value: string; label: string }, i: number) => (
    <div key={i} className="flex items-center justify-between gap-1 px-0.5" title={stat.label}>
      <span className="text-white/35 shrink-0">{stat.icon}</span>
      <span className="text-[10px] text-[#E3CCCD] font-bold truncate">{stat.value}</span>
    </div>
  );

  const abilityLine = (a: AbilityLine) => (
    <div key={a.key} className="flex items-center justify-between gap-1 px-0.5" title={`Jet de sauvegarde ${formatBonus(a.save)}${a.saveProficient ? " (maîtrisé)" : ""}`}>
      <span className={`text-[8px] font-medium tracking-wider ${a.saveProficient ? "text-[#e9c46a]/80" : "text-white/35"}`}>{a.key}</span>
      <span className="text-[10px] text-[#E3CCCD] font-bold">{formatBonus(a.mod)}</span>
    </div>
  );

  const listClass = `overflow-y-auto ${isExpanded ? "flex-1 min-h-0 pr-1 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-1.5 items-start content-start" : "space-y-1.5 scrollbar-none max-h-72"}`;
  const sectionTitle = (label: string) => (
    <div className="flex items-center gap-1.5 col-span-full mt-1">
      <span className="text-[8px] uppercase tracking-widest text-white/30 shrink-0">{label}</span>
      <div className="flex-1 h-px bg-white/8" />
    </div>
  );

  // ── Contenu de la colonne de droite ──
  let content: ReactNode;
  if (!source) {
    content = <p className="text-[10px] text-white/40 italic">Fiche D&D introuvable (supprimée ou en cours de chargement).</p>;
  } else if (source.kind === "pj") {
    const { sheet, character } = source;
    const weapons = sheet.inventory.filter((l) => l.equipment?.kind === "arme");
    const spellsById = new Map(spells.map((s) => [s.id, s]));
    const knownSpells = [...character.cantrip_ids, ...character.spell_ids].map((id) => spellsById.get(id)).filter((s): s is DndSpell => !!s);
    content = (
      <div className={isExpanded ? "flex flex-col gap-1.5 flex-1 min-h-0" : "space-y-1.5"}>
        <div className="flex gap-1 flex-wrap">
          {PJ_FILTERS.map((opt) => (
            <button
              key={opt.key}
              onClick={(e) => {
                e.stopPropagation();
                toggleFilter(opt.key);
              }}
              className={`text-[8px] uppercase tracking-wider border rounded px-1.5 py-0.5 transition-colors ${filters.has(opt.key) ? opt.activeClass : "text-white/35 border-white/15 hover:text-white/60"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className={listClass}>
          {filters.has("armes") && (
            <>
              {sectionTitle("Armes")}
              {weapons.length === 0 ? (
                <p className="text-[10px] text-white/30 italic col-span-full">Aucune arme.</p>
              ) : (
                weapons.map((w) => (
                  <AttackItem
                    key={w.id}
                    attack={{
                      attaque_base: `${w.name}${w.equipped ? "" : " (non équipée)"}`,
                      dm: w.equipment ? [formatDamage(w.equipment), ...formatProperties(w.equipment)].filter(Boolean).join(" · ") : undefined,
                    }}
                    variant="default"
                    isOpen={expandedItems.has(`arme:${w.id}`)}
                    onToggle={() => toggleItem(`arme:${w.id}`)}
                  />
                ))
              )}
            </>
          )}
          {filters.has("sorts") && sheet.spellcasting && (
            <>
              {sectionTitle(`Sorts · DD ${sheet.spellcasting.saveDc} · attaque ${formatBonus(sheet.spellcasting.attackBonus)}`)}
              {knownSpells.length === 0 ? (
                <p className="text-[10px] text-white/30 italic col-span-full">Aucun sort préparé.</p>
              ) : (
                knownSpells.map((s) => (
                  <CapacityItem
                    key={s.id}
                    capacity={{ nom: s.name, type: spellLevelLabel(s.level), description: [s.damage, s.description].filter(Boolean).join(" — ") || undefined }}
                    isOpen={expandedItems.has(`sort:${s.id}`)}
                    onToggle={() => toggleItem(`sort:${s.id}`)}
                  />
                ))
              )}
            </>
          )}
          {filters.has("aptitudes") && (
            <>
              {sectionTitle("Aptitudes")}
              {sheet.features.length === 0 ? (
                <p className="text-[10px] text-white/30 italic col-span-full">Aucune aptitude.</p>
              ) : (
                sheet.features.map((f) => (
                  <CapacityItem
                    key={f.key}
                    capacity={{
                      nom: f.choice ? `${f.feature.title} · ${f.choice}` : f.feature.title,
                      type: FEATURE_SOURCE_LABELS[f.source],
                      description: f.feature.description,
                    }}
                    isOpen={expandedItems.has(`apt:${f.key}`)}
                    onToggle={() => toggleItem(`apt:${f.key}`)}
                  />
                ))
              )}
            </>
          )}
          {filters.has("ressources") && sheet.resources.length > 0 && (
            <>
              {sectionTitle("Ressources")}
              {sheet.resources.map((r) => (
                <div key={r.key} className="flex items-center justify-between gap-2 bg-white/5 rounded-lg px-2.5 py-1.5 border border-white/10" title={r.recoveryLabel}>
                  <span className="text-xs text-white truncate">{r.name}</span>
                  <span className="text-[11px] font-bold text-[#e9c46a] tabular-nums shrink-0">
                    {r.remaining}/{r.max}
                  </span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    );
  } else {
    const m = source.kind === "monster" ? source.monster : source.npc;
    const infos = [
      { label: "Compétences", value: formatSkills(m.skills) },
      { label: "Vulnérabilités", value: m.vulnerabilities },
      { label: "Résistances", value: m.resistances },
      { label: "Immunités", value: m.immunities },
      { label: "Sens", value: m.senses },
      { label: "Langues", value: m.languages },
    ].filter((i) => i.value && i.value.trim());
    content = (
      <div className={listClass}>
        {infos.length > 0 && (
          <div className="col-span-full rounded-lg bg-black/15 border border-white/8 px-2.5 py-1.5 space-y-0.5">
            {infos.map((i) => (
              <p key={i.label} className="text-[10px] text-white/60 leading-snug">
                <span className="text-white/35">{i.label} :</span> {i.value}
              </p>
            ))}
          </div>
        )}
        {m.actions.length === 0 ? (
          <AttackItem attack={{ attaque_base: "Attaque standard" }} variant="monster" isOpen={false} onToggle={() => {}} />
        ) : (
          m.actions.map((a, idx) => (
            <AttackItem
              key={`a${idx}`}
              attack={{ attaque_base: a.title, dm: a.description }}
              variant="monster"
              isOpen={expandedItems.has(`action:${idx}`)}
              onToggle={() => toggleItem(`action:${idx}`)}
            />
          ))
        )}
        {m.traits.length > 0 && (
          <>
            <div className="h-px bg-red-500/15 my-1 col-span-full" />
            {m.traits.map((t, idx) => (
              <CapacityItem
                key={`t${idx}`}
                capacity={{ nom: t.title, type: "trait", description: t.description }}
                isOpen={expandedItems.has(`trait:${idx}`)}
                onToggle={() => toggleItem(`trait:${idx}`)}
              />
            ))}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-200 relative">
      {/* Actions de la carte : grand format, double */}
      <div className="absolute -top-2 right-5 z-20 flex items-center gap-1">
        {onDuplicate && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate();
            }}
            className="w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/90 transition-all"
            title="Invoquer un double (doppelgänger)"
          >
            <CopyPlus className="w-3 h-3" />
          </button>
        )}
        {onToggleExpanded && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpanded();
            }}
            className="w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/90 transition-all"
            title={isExpanded ? "Réduire la carte" : "Afficher la carte en grand"}
          >
            {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </button>
        )}
      </div>
      {onClose && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute -top-2 -right-2 z-20 w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/90 transition-all"
          title="Fermer"
        >
          <X className="w-3 h-3" />
        </button>
      )}
      {/* Aura colorée */}
      {isMonster && (
        <div className="absolute -inset-2 rounded-3xl pointer-events-none z-0" style={{ background: "radial-gradient(ellipse at center, rgba(220,38,38,0.18) 0%, transparent 70%)" }} />
      )}
      {isNPC && (
        <div className="absolute -inset-2 rounded-3xl pointer-events-none z-0" style={{ background: "radial-gradient(ellipse at center, rgba(130,60,200,0.18) 0%, transparent 70%)" }} />
      )}
      <div
        onClick={() => setEditOpen(true)}
        className={`relative flex rounded-2xl backdrop-blur-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.5)] cursor-pointer ${isExpanded ? "w-[94vw] max-w-[1600px] h-[88vh]" : ""} ${
          isMonster ? "border border-red-500/30" : isNPC ? "border border-purple-500/30" : "border border-white/15"
        }`}
        style={{
          background: isMonster
            ? "linear-gradient(135deg, rgba(220,38,38,0.10) 0%, rgba(255,255,255,0.03) 100%)"
            : isNPC
              ? "linear-gradient(135deg, rgba(120,40,180,0.10) 0%, rgba(255,255,255,0.03) 100%)"
              : "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)",
        }}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-white/30 to-transparent pointer-events-none z-0" />
        <div className="absolute inset-1.5 border border-white/8 pointer-events-none z-0" style={{ borderRadius: "calc(1rem - 4px)" }} />

        {/* COL 1 : MagicCard */}
        <CombatantPortrait
          combatant={combatant}
          onUpdatePv={onUpdatePv}
          onToggleCondition={onToggleCondition}
          editOpen={editOpen}
          setEditOpen={setEditOpen}
          imageFrame={!source ? null : source.kind === "pj" ? source.character.card_frame : source.kind === "monster" ? source.monster.card_frame : source.npc.card_frame}
          expandedStats={
            isExpanded ? (
              <div className="mt-3 w-48 rounded-xl border border-white/10 bg-black/20 px-2.5 py-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {initRow}
                  {quickStats.map(statLine)}
                </div>
                <div className="h-px bg-white/10" />
                <div className="grid grid-cols-3 gap-x-3 gap-y-1">{abilities.map(abilityLine)}</div>
              </div>
            ) : null
          }
        />

        {!isExpanded && (
          <>
            <div className="w-px self-stretch bg-[#E3CCCD]/12 relative z-10" />

            {/* COL 2 : Stats combat */}
            <div className="relative z-10 flex flex-col justify-between py-3 px-2 shrink-0 w-15 self-stretch">
              <div className="flex flex-col justify-around flex-1">
                {initRow}
                {quickStats.map(statLine)}
              </div>
              <div className="h-px bg-white/10 my-1" />
              <div className="flex flex-col justify-around flex-1">{abilities.map(abilityLine)}</div>
            </div>
          </>
        )}

        <div className="w-px self-stretch bg-[#E3CCCD]/12 relative z-10" />

        {/* COL 3 : Nom + contenu */}
        <div className={`relative z-10 flex flex-col p-3 gap-2 ${isExpanded ? "flex-1 min-w-0 min-h-0 self-stretch" : "w-64 self-start"}`}>
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <span className="font-serif text-sm text-[#E3CCCD] font-semibold leading-tight truncate flex-1">{displayName}</span>
              {isNPC && <span className="text-[9px] uppercase tracking-[0.15em] text-purple-300/60 border border-purple-400/25 rounded px-1.5 py-0.5 shrink-0">PNJ</span>}
            </div>
            {subtitle && <p className="text-[10px] italic text-white/45 truncate">{subtitle}</p>}
          </div>
          {content}
        </div>
      </div>
    </div>
  );
}
