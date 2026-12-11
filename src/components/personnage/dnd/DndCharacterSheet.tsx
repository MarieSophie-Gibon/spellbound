import { useState, type ReactNode } from "react";
import {
  ArrowUpCircle,
  Backpack,
  Brain,
  Dices,
  Eye,
  Footprints,
  Heart,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Moon,
  Pencil,
  Shield,
  Sparkles,
  Trash2,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import { BackstorySection } from "@/components/bestiaire/dnd/DndMonsterDetail";
import { DndFeatureCard } from "@/components/compendium/dnd/DndFeatureViews";
import { DndSpellCard } from "@/components/compendium/dnd/sorts/DndSpellCard";
import { ManageSpellsModal, ResourcesPanel } from "@/components/personnage/dnd/DndCharacterSheetPanels";
import { useUpdateDndCharacterTracking, type DndCharacterSheetPatch } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { DND_ABILITIES } from "@/types/dnd/backgrounds";
import type { DndCharacter, DndCharacterContext, DndCharacterSheet as Sheet, DndFeatureSource } from "@/types/dnd/characters";
import { FEATURE_SOURCE_LABELS, classSpellList, deriveCharacter, formatCharacterSubtitle, longRestPatch, pcAlignmentLabel } from "@/types/dnd/characters";
import { classUsesColumns } from "@/types/dnd/classes";
import { formatPrice } from "@/types/dnd/equipment";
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
  onEdit?: () => void;
  onDelete?: () => void;
  onLevelUp?: () => void;
}

/** Fiche d'un PJ D&D : toutes les valeurs sont calculées à partir de ses choix et du compendium. */
export function DndCharacterSheetView({ character, ctx, spells, feats, playerName, canEdit, isFullscreen, onToggleFullscreen, onEdit, onDelete, onLevelUp }: DndCharacterSheetProps) {
  const sheet = deriveCharacter(character, ctx);
  const { cls, background } = ctx;
  const tracking = useUpdateDndCharacterTracking();
  const patch = (p: DndCharacterSheetPatch) => tracking.mutate({ id: character.id, patch: p }, { onError: (err) => alert("Erreur : " + err.message) });
  const [managingSpells, setManagingSpells] = useState(false);
  const spellsById = new Map(spells.map((s) => [s.id, s]));
  const featsById = new Map(feats.map((f) => [f.id, f]));
  const characterFeats = [
    ...(background?.feat ? [{ label: `Don d'origine (${background.name})`, feat: featsById.get(background.feat.id) ?? null, name: background.feat.name }] : []),
    ...character.level_choices
      .filter((c) => c.feat_id)
      .map((c) => ({ label: `Niveau ${c.level}`, feat: featsById.get(c.feat_id as string) ?? null, name: featsById.get(c.feat_id as string)?.name ?? "Don introuvable" })),
  ];
  const meta = [
    background && `Historique ${background.name}`,
    pcAlignmentLabel(character.alignment),
    playerName ? `Joueur : ${playerName}` : "Sans joueur",
    `${character.xp.toLocaleString("fr-FR")} PX${sheet.nextLevelXp !== null ? ` / ${sheet.nextLevelXp.toLocaleString("fr-FR")}` : ""}`,
  ].filter(Boolean);

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl md:text-3xl text-white tracking-wider wrap-break-word">{character.name}</h1>
          <p className="text-[12px] italic text-[#E3CCCD]/70 mt-0.5">{formatCharacterSubtitle(ctx, character.level)}</p>
          <p className="text-[11px] text-white/40 mt-0.5">{meta.join(" · ")}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canEdit && onLevelUp && character.level < 20 && (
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
          {(onToggleFullscreen || canEdit) && (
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
              {canEdit && onEdit && (
                <button onClick={onEdit} aria-label={`Modifier ${character.name}`} className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                  <Pencil className="w-4 h-4" />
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
          )}
        </div>
      </div>

      <div className="space-y-3 flex-1">
        {/* ILLUSTRATION + DESCRIPTION + COMBAT */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch">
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
            <div className="flex-1 min-h-16 max-h-40 sm:max-h-none overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-3 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
              <span className="shrink-0 mt-0.5 text-[#E3CCCD]">✧</span>
              <div className="whitespace-pre-wrap">{character.description || "Aucune description renseignée."}</div>
            </div>

            <div className="shrink-0 bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl p-3 space-y-3 shadow-inner">
              <HitPointsTracker character={character} sheet={sheet} canEdit={canEdit} onPatch={patch} isPending={tracking.isPending} />
              <div className="grid grid-cols-3 gap-2">
                <Chip icon={Shield} label="Classe d'armure" value={String(sheet.armorClass.value)} hint={sheet.armorClass.detail} />
                <Chip icon={Zap} label="Initiative" value={formatBonus(sheet.initiative)} />
                <Chip icon={Footprints} label="Vitesse" value={sheet.speedM !== null ? formatSpeed(sheet.speedM) : "—"} />
                <Chip icon={Sparkles} label="Maîtrise" value={formatBonus(sheet.proficiencyBonus)} />
                <Chip icon={Eye} label="Perception passive" value={String(sheet.passivePerception)} />
                <Chip icon={Dices} label="Dés de vie" value={`${sheet.hitDice.count}${sheet.hitDice.die}`} />
              </div>
            </div>
          </div>
        </div>

        <BackstorySection backstory={character.backstory} title="Passé" />

        {/* CARACTÉRISTIQUES + COMPÉTENCES */}
        <div className="border border-dashed border-[#E3CCCD]/25 rounded-2xl p-5 text-[13px] text-white/90 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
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
                  {group.map((a) => (
                    <tr key={a} className="bg-[#29206A]/25">
                      <th scope="row" title={DND_ABILITY_LABELS[a]} className="text-left pl-3 py-1.5 rounded-l-lg font-bold tracking-widest text-[#E3CCCD]">
                        {a}
                      </th>
                      <td className="font-serif text-white">{sheet.abilities[a]}</td>
                      <td className="text-white/75">{formatBonus(sheet.modifiers[a])}</td>
                      <td className={`rounded-r-lg ${sheet.saves[a].proficient ? "text-[#e9c46a] font-semibold" : "text-white/75"}`} title={sheet.saves[a].proficient ? "Jet de sauvegarde maîtrisé" : undefined}>
                        {formatBonus(sheet.saves[a].bonus)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>

          <div>
            <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60 mb-2">Compétences</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
              {sheet.skills.map((s) => (
                <li key={s.skill} className="flex items-center gap-2" title={s.proficient ? (s.fromBackground ? "Maîtrise de l'historique" : "Maîtrise de la classe") : undefined}>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${s.proficient ? "bg-[#e9c46a]" : "border border-white/25"}`} />
                  <span className={s.proficient ? "text-white" : "text-white/60"}>{s.label}</span>
                  <span className="text-[10px] text-white/30">{s.ability}</span>
                  <span className={`ml-auto tabular-nums ${s.proficient ? "text-[#e9c46a] font-semibold" : "text-white/70"}`}>{formatBonus(s.bonus)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
            <StatRow label="Armes" value={sheet.weaponTrainings.join(", ")} />
            <StatRow label="Armures" value={sheet.armorTrainings.join(", ") || "Aucune"} />
            <StatRow label="Outils" value={background?.tool_proficiency} />
            <StatRow label="Langues" value={sheet.languages.join(", ")} />
            <StatRow label="Taille" value={sizeLabel(character.size)} />
            {sheet.extras.map((e) => (
              <StatRow key={e.label} label={e.label} value={e.value} />
            ))}
          </div>
        </div>

        {/* RESSOURCES */}
        {(canEdit || sheet.resources.length > 0) && (
          <ResourcesPanel character={character} cls={cls} lines={sheet.resources} canEdit={canEdit} onPatch={patch} isPending={tracking.isPending} />
        )}

        {/* INCANTATION */}
        {sheet.spellcasting && (
          <Panel
            title="Incantation"
            icon={Brain}
            action={
              canEdit ? (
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
              <Badge>DD {sheet.spellcasting.saveDc}</Badge>
              <Badge>Attaque {formatBonus(sheet.spellcasting.attackBonus)}</Badge>
              {sheet.spellcasting.slots.map((count, i) =>
                count > 0 ? (
                  <Badge key={i} tone="violet">
                    Niv. {i + 1} : {count} empl.
                  </Badge>
                ) : null,
              )}
            </div>
            <SpellList title={`Sorts mineurs (${character.cantrip_ids.length}/${sheet.spellcasting.cantrips})`} ids={character.cantrip_ids} spellsById={spellsById} />
            <SpellList title={`Sorts préparés (${character.spell_ids.length}/${sheet.spellcasting.prepared})`} ids={character.spell_ids} spellsById={spellsById} />
          </Panel>
        )}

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
                      spell={g.feature.spell_id ? (spellsById.get(g.feature.spell_id) ?? null) : null}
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

        {/* ÉQUIPEMENT */}
        <Panel title="Équipement" icon={Backpack}>
          {sheet.inventory.length === 0 ? (
            <p className="text-[12px] text-white/40 italic">Aucun équipement.</p>
          ) : (
            <ul className="space-y-1 text-[13px] text-white/85">
              {sheet.inventory.map((item, i) => (
                <li key={i}>
                  • {item.quantity > 1 ? `${item.quantity} × ` : ""}
                  {item.name}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[12px] text-[#e9c46a] mt-2">Bourse : {formatPrice(sheet.goldCp)}</p>
        </Panel>

        {managingSpells && sheet.spellcasting && (
          <ManageSpellsModal
            character={character}
            classSpells={classSpellList(spells, character.class_id)}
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

function Chip({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#1E1941]/50 px-2.5 py-2 min-w-0" title={hint ?? label}>
      <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">
        <Icon className="w-3 h-3 shrink-0" /> <span className="truncate">{label}</span>
      </p>
      <p className="font-serif text-lg text-white leading-tight mt-0.5 wrap-break-word">{value}</p>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex gap-2">
      <span className="font-bold shrink-0">• {label} :</span>
      <span className="font-light">{value || "—"}</span>
    </div>
  );
}

function Badge({ children, tone = "rose" }: { children: ReactNode; tone?: "rose" | "violet" }) {
  return (
    <span
      className={`text-[11px] px-2 py-0.5 rounded-full border ${tone === "violet" ? "border-violet-300/40 text-violet-100 bg-violet-300/10" : "border-[#E3CCCD]/35 text-[#E3CCCD] bg-[#E3CCCD]/8"}`}
    >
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
}: {
  character: DndCharacter;
  sheet: Sheet;
  canEdit: boolean;
  onPatch: (patch: DndCharacterSheetPatch) => void;
  isPending: boolean;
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
            {sheet.hpCurrent} / {sheet.hpMax}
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
