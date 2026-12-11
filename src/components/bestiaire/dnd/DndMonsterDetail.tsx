import { Image as ImageIcon, Maximize2, Minimize2, Pencil, Trash2 } from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import type { DndTextBlock } from "@/types/dnd/features";
import type { DndMonster } from "@/types/dnd/monsters";
import {
  DND_ABILITIES,
  abilityModifier,
  formatArmorClass,
  formatBonus,
  formatChallengeRating,
  formatHitPoints,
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
}

/** Fiche complète d'un monstre D&D : illustration, description et bloc de statistiques. */
export function DndMonsterDetail({ monster, isFullscreen, readOnly, onToggleFullscreen, onEdit, onDelete }: DndMonsterDetailProps) {
  const canEdit = !readOnly && (onEdit || onDelete);

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3 border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl md:text-3xl text-white tracking-wider wrap-break-word">{monster.name}</h1>
          <p className="text-[12px] italic text-[#E3CCCD]/70 mt-0.5">{formatMonsterSubtitle(monster)}</p>
        </div>
        {(onToggleFullscreen || canEdit) && (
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
        {/* ILLUSTRATION + DESCRIPTION */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch">
          <div className="w-44 h-66 shrink-0 self-center sm:self-start rounded-2xl relative border border-white/10 overflow-hidden">
            {monster.image_url ? (
              <MagicCard imageUrl={monster.image_url} title={monster.name} size="fluid" className="w-full! h-full!" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <ImageIcon className="w-10 h-10 text-white/10" />
              </div>
            )}
          </div>

          <div className="w-full flex-1 sm:max-h-66 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-3 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
            <div className="shrink-0 mt-0.5">
              <span className="text-[#E3CCCD]">✧</span>
            </div>
            <div className="whitespace-pre-wrap">{monster.description || "Aucune description renseignée."}</div>
          </div>
        </div>

        {/* BLOC DE STATISTIQUES */}
        <div className="border border-dashed border-[#E3CCCD]/25 rounded-2xl p-5 text-[13px] text-white/90 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
            <StatRow label="Classe d'armure" value={formatArmorClass(monster)} />
            <StatRow label="Initiative" value={formatInitiative(monster.initiative)} />
            <StatRow label="Points de vie" value={formatHitPoints(monster)} />
            <StatRow label="Vitesse" value={monster.speed} />
          </div>

          {/* Caractéristiques : physiques puis mentales, format Caract · Score · Mod · JdS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[DND_ABILITIES.slice(0, 3), DND_ABILITIES.slice(3)].map((group, g) => (
              <table key={g} className="w-full text-center text-[13px] border-separate border-spacing-y-1">
                <thead>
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
                        <td className={`rounded-r-lg ${isProficient ? "text-[#e9c46a] font-semibold" : "text-white/75"}`} title={isProficient ? "Jet de sauvegarde maîtrisé" : undefined}>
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
            <StatRow label="Résistances" value={monster.resistances} />
            <StatRow label="Immunités" value={monster.immunities} />
            <StatRow label="Sens" value={monster.senses} />
            <StatRow label="Langues" value={monster.languages} />
            <StatRow label="Facteur de puissance" value={formatChallengeRating(monster.challenge_rating)} />
            {monster.source_book && <StatRow label="Source" value={monster.source_book} />}
          </div>
        </div>

        <BlockSection title="Traits" blocks={monster.traits} emptyLabel="Aucun trait renseigné." />
        <BlockSection title="Actions" blocks={monster.actions} emptyLabel="Aucune action renseignée." />
      </div>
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
