import { useState } from "react";
import { ChevronDown, Eye, EyeOff, Footprints, Heart, Image as ImageIcon, Maximize2, Minimize2, Pencil, ScrollText, Shield, Trash2, Zap, type LucideIcon } from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import type { DndTextBlock } from "@/types/dnd/features";
import type { DndMonster } from "@/types/dnd/monsters";
import {
  DND_ABILITIES,
  abilityModifier,
  formatBonus,
  formatChallengeRating,
  formatInitiative,
  formatMonsterSubtitle,
  formatSkills,
  savingThrowBonus,
} from "@/types/dnd/monsters";

interface DndMonsterDetailProps {
  monster: DndMonster;
  isFullscreen?: boolean;
  readOnly?: boolean;
  onToggleFullscreen?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  /** PNJ : nom de son espèce, affiché avec le type de créature. */
  speciesName?: string | null;
  /** PNJ : historique, affiché sous l'illustration et la description. `undefined` = pas de section (monstre). */
  backstory?: string | null;
  /** MJ : révéler la créature aux joueurs (rencontrée) ou la masquer. */
  reveal?: { isRevealed: boolean; onToggle: () => void };
}

/** Fiche complète d'un monstre ou d'un PNJ D&D : illustration, description et bloc de statistiques. */
export function DndMonsterDetail({ monster, isFullscreen, readOnly, onToggleFullscreen, onEdit, onDelete, speciesName, backstory, reveal }: DndMonsterDetailProps) {
  const canEdit = !readOnly && (onEdit || onDelete);

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="font-serif text-2xl md:text-3xl text-white tracking-wider wrap-break-word">{monster.name}</h1>
            {monster.source_book && (
              <span className="text-[10px] italic text-white/30" title="Source">
                {monster.source_book}
              </span>
            )}
          </div>
          <p className="text-[12px] italic text-[#E3CCCD]/70 mt-0.5">{formatMonsterSubtitle(monster, speciesName)}</p>
        </div>
        {(onToggleFullscreen || canEdit || reveal) && (
          <div className="flex items-center gap-1 shrink-0 bg-[#1E1941]/80 border border-[#E3CCCD]/20 rounded-full px-2 py-1.5 backdrop-blur-md shadow-xl">
            {onToggleFullscreen && (
              <button
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
                className="hidden md:block p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            {reveal && (
              <button
                onClick={reveal.onToggle}
                title={reveal.isRevealed ? "Masquer aux joueurs" : "Révéler aux joueurs"}
                aria-label={reveal.isRevealed ? "Masquer aux joueurs" : "Révéler aux joueurs"}
                className={`p-1.5 rounded-full transition-colors ${
                  reveal.isRevealed ? "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-400/10" : "text-white/40 hover:text-white hover:bg-white/10"
                }`}
              >
                {reveal.isRevealed ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            )}
            {!readOnly && onEdit && (
              <button onClick={onEdit} aria-label={`Modifier ${monster.name}`} className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {!readOnly && onDelete && (
              <button
                onClick={onDelete}
                aria-label={`Supprimer ${monster.name}`}
                className="p-1.5 text-white/60 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3 flex-1">
        {/* ILLUSTRATION + DESCRIPTION + COMBAT (côte à côte, y compris en mobile) */}
        <div className="flex flex-row gap-3 items-stretch">
          <div className="w-32 h-48 sm:w-44 sm:h-66 shrink-0 self-start rounded-2xl relative border border-white/10 overflow-hidden">
            {monster.image_url ? (
              <MagicCard imageUrl={monster.image_url} imageFrame={monster.card_frame} title={monster.name} size="fluid" className="w-full! h-full!" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <ImageIcon className="w-10 h-10 text-white/10" />
              </div>
            )}
          </div>

          {/* Même hauteur que l'illustration : la description occupe l'espace laissé par l'encart de combat. */}
          <div className="flex-1 min-w-0 flex flex-col gap-2 sm:gap-3 sm:h-66">
            {/* DESCRIPTION */}
            <div className="flex-1 min-h-0 max-h-32 sm:max-h-none overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-2.5 sm:p-3 flex gap-2 sm:gap-4 text-[12px] sm:text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
              <div className="shrink-0 mt-0.5">
                <span className="text-[#E3CCCD]">✧</span>
              </div>
              <div className="whitespace-pre-wrap">{monster.description || "Aucune description renseignée."}</div>
            </div>

            {/* COMBAT : CA, initiative, vitesse, PV */}
            <div className="shrink-0 bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl p-2.5 sm:p-3 space-y-2 sm:space-y-3 shadow-inner">
              <HitPointsGauge hitPoints={monster.hit_points} hitDice={monster.hit_dice} />

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                <CombatChip icon={Shield} label="Classe d'armure" value={String(monster.armor_class)} />
                <CombatChip icon={Zap} label="Initiative" value={formatInitiative(monster.initiative)} />
                <CombatChip icon={Footprints} label="Vitesse" value={monster.speed || "—"} />
              </div>
            </div>
          </div>
        </div>

        {/* HISTORIQUE (PNJ) */}
        {backstory !== undefined && <BackstorySection backstory={backstory} />}

        {/* CARACTÉRISTIQUES + AUTRES STATISTIQUES */}
        <div className="border border-dashed border-[#E3CCCD]/25 rounded-2xl p-5 text-[13px] text-white/90 space-y-4">
          {/* Physiques puis mentales, format Caract · Score · Mod · JdS */}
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
                  {group.map((a) => {
                    const score = monster.abilities[a.value];
                    const isProficient = monster.saving_throws[a.value] !== undefined;
                    return (
                      <tr key={a.value} className="bg-[#29206A]/25">
                        <th scope="row" title={a.label} className="text-left pl-3 py-1.5 rounded-l-lg font-bold tracking-widest text-[#E3CCCD]">
                          {a.value}
                        </th>
                        <td className="font-serif text-white">{score}</td>
                        <td className="text-white/75">{formatBonus(abilityModifier(score))}</td>
                        <td
                          className={`rounded-r-lg ${isProficient ? "text-[#e9c46a] font-semibold" : "text-white/75"}`}
                          title={isProficient ? "Jet de sauvegarde maîtrisé" : undefined}
                        >
                          {formatBonus(savingThrowBonus(monster, a.value))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
            <StatRow label="Compétences" value={formatSkills(monster.skills)} />
            <StatRow label="Vulnérabilités" value={monster.vulnerabilities} />
            <StatRow label="Résistances" value={monster.resistances} />
            <StatRow label="Immunités" value={monster.immunities} />
            <StatRow label="Sens" value={monster.senses} />
            <StatRow label="Langues" value={monster.languages} />
            <StatRow label="Facteur de puissance" value={formatChallengeRating(monster.challenge_rating)} />          </div>
        </div>

        <BlockSection title="Traits" blocks={monster.traits} emptyLabel="Aucun trait renseigné." />
        <BlockSection title="Actions" blocks={monster.actions} emptyLabel="Aucune action renseignée." />
      </div>
    </div>
  );
}

function CombatChip({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#1E1941]/50 px-1.5 py-1.5 sm:px-2.5 sm:py-2 min-w-0" title={label}>
      {/* Mobile : colonne étroite à côté de l'illustration, l'icône suffit (libellé en infobulle). */}
      <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">
        <Icon className="w-3 h-3 shrink-0" aria-label={label} /> <span className="hidden sm:inline truncate">{label}</span>
      </p>
      <p className="font-serif text-[13px] sm:text-lg text-white leading-tight mt-0.5 wrap-break-word">{value}</p>    </div>
  );
}

/** Points de vie : ligne discrète avec une jauge fine (pleine : valeur de base du monstre) et les dés de vie. */
function HitPointsGauge({ hitPoints, hitDice }: { hitPoints: number; hitDice: string | null }) {
  return (
    <div className="flex items-center gap-3 text-[12px]">
      <span className="flex items-center gap-1.5 shrink-0 text-white/80">
        <Heart className="w-3.5 h-3.5 text-emerald-300/60" />
        <span className="font-medium tabular-nums">{hitPoints}</span>
        <span className="text-[10px] uppercase tracking-widest text-white/40">PV</span>
      </span>
      <div
        role="meter"
        aria-label="Points de vie"
        aria-valuemin={0}
        aria-valuemax={hitPoints}
        aria-valuenow={hitPoints}
        className="flex-1 h-1.5 rounded-full bg-white/8 overflow-hidden"
      >
        <div className="h-full w-full rounded-full bg-emerald-400/40" />
      </div>
      {hitDice && <span className="shrink-0 text-[11px] text-white/45">DV {hitDice}</span>}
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

function BlockSection({ title, blocks, emptyLabel }: { title: string; blocks: DndTextBlock[]; emptyLabel: string }) {
  return (
    <div className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-4 py-3 shadow-inner">
      <h3 className="font-serif text-xl text-white mb-3">{title}</h3>
      {blocks.length === 0 ? (
        <p className="text-[12px] text-white/40 italic">{emptyLabel}</p>
      ) : (
        <div className="space-y-2.5">
          {blocks.map((block, i) => (
            <p key={i} className="text-[13px] text-white/85 leading-relaxed whitespace-pre-wrap">
              <span className="font-semibold italic text-[#E3CCCD]">{block.title}.</span> {block.description}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** Historique d'un PNJ (ou passé d'un PJ) : chronique repliable, façon page de journal (lettrine, texte serif, filet latéral). */
export function BackstorySection({ backstory, title = "Historique" }: { backstory: string | null; title?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <section>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group w-full flex items-center gap-3 py-1 text-left cursor-pointer"
      >
        <span className="shrink-0 w-7 h-7 rounded-full border border-[#E3CCCD]/40 bg-[#E3CCCD]/10 flex items-center justify-center text-[#E3CCCD] group-hover:bg-[#E3CCCD]/20 transition-colors">
          <ScrollText className="w-3.5 h-3.5" />
        </span>
        <span className="font-serif italic text-lg text-[#E3CCCD] tracking-wide">{title}</span>
        <span className="flex-1 h-px bg-linear-to-r from-[#E3CCCD]/40 to-transparent" />
        <ChevronDown className={`w-4 h-4 text-[#E3CCCD]/70 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>

      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">
          <div className="ml-3.5 mt-2 mb-1 border-l border-dashed border-[#E3CCCD]/30 pl-6 pr-2 py-1">
            {backstory ? (
              <p className="font-serif text-[14px] text-white/80 leading-relaxed whitespace-pre-wrap first-letter:float-left first-letter:mr-2 first-letter:mt-0.5 first-letter:font-serif first-letter:text-4xl first-letter:leading-none first-letter:text-[#E3CCCD]">
                {backstory}
              </p>
            ) : (
              <p className="font-serif text-[13px] text-white/40 italic">{title === "Historique" ? "Aucun historique renseigné." : `${title} : rien de renseigné.`}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
