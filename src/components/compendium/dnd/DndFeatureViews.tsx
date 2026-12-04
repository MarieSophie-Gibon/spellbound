import { useState } from "react";
import { DndSpellCard } from "@/components/compendium/dnd/sorts/DndSpellCard";
import type { DndFeature, DndTextBlock, DndUsesColumn } from "@/types/dnd/features";
import { formatFeatureUsage, formatFeatureUsageDetail } from "@/types/dnd/features";
import type { DndSpell } from "@/types/dnd/spells";

// Mêmes badges néon que les cartes de rang des voies COF.
const ACTIVATION_STYLES = {
  passif: {
    label: "Passif",
    badge: "text-[#90e0ef] border-[#90e0ef]/50 bg-[#90e0ef]/10",
    glow: "0 0 6px rgba(144,224,239,0.45), 0 0 14px rgba(144,224,239,0.2)",
    border: "border-[#90e0ef]/50",
    text: "text-[#90e0ef]",
  },
  actif: {
    label: "Actif",
    badge: "text-[#f4a261] border-[#f4a261]/50 bg-[#f4a261]/10",
    glow: "0 0 6px rgba(244,162,97,0.45), 0 0 14px rgba(244,162,97,0.2)",
    border: "border-[#f4a261]/50",
    text: "text-[#f4a261]",
  },
} as const;

function BlockList({ heading, blocks, tone }: { heading: string; blocks: DndTextBlock[]; tone: "option" | "effect" }) {
  if (blocks.length === 0) return null;
  const accent = tone === "effect" ? "text-[#e9c46a]" : "text-[#E3CCCD]";
  return (
    <div className="space-y-1.5 pt-0.5">
      <p className={`text-[9px] uppercase tracking-widest ${tone === "effect" ? "text-[#e9c46a]/70" : "text-[#E3CCCD]/60"}`}>{heading}</p>
      {blocks.map((block, j) => (
        <div key={j} className="flex gap-2 rounded-md border border-white/8 bg-white/3 px-2.5 py-1.5">
          <span className="w-4 h-4 mt-0.5 rounded-full border border-[#E3CCCD]/25 flex items-center justify-center text-[9px] text-[#E3CCCD]/60 font-medium shrink-0">
            {j + 1}
          </span>
          <div className="min-w-0">
            <p className={`text-[12px] font-medium ${accent}`}>{block.title}</p>
            {block.description && <p className="text-[12px] text-white/65 leading-relaxed whitespace-pre-wrap">{block.description}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

interface DndFeatureCardProps {
  feature: DndFeature;
  num: number;
  /** Sort lié, résolu par l'appelant ; null s'il est introuvable. */
  spell: DndSpell | null;
  /** Faux pendant le chargement des sorts : évite d'annoncer un sort introuvable trop tôt. */
  spellsLoaded: boolean;
  /** Nom de la ressource de la classe, pour afficher un coût en points. */
  resourceName?: string | null;
  /** Colonnes du tableau d'évolution, pour nommer celle qui donne les utilisations. */
  usesColumns?: DndUsesColumn[];
  /** « trait », « aptitude » : pour l'infobulle du niveau. */
  noun?: string;
}

/** Carte d'une aptitude dans une fiche (trait d'espèce, aptitude de classe ou de sous-classe). */
export function DndFeatureCard({ feature, num, spell, spellsLoaded, resourceName, usesColumns, noun = "aptitude" }: DndFeatureCardProps) {
  const [spellOpen, setSpellOpen] = useState(false);
  const style = ACTIVATION_STYLES[feature.activation];
  const usage = formatFeatureUsageDetail(feature, { resourceName, usesColumns });

  return (
    <div className="rounded-lg border border-white/8 bg-black/10 px-3 py-2 space-y-1.5">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="w-5 h-5 rounded-full border border-[#E3CCCD]/25 flex items-center justify-center text-[10px] text-[#E3CCCD]/55 font-medium shrink-0">{num}</span>
        <p className="text-[12px] font-semibold text-white">{feature.title}</p>
        <span
          title={`Niveau de personnage à partir duquel ${noun === "trait" ? "le trait" : "l'aptitude"} s'applique`}
          className="text-[10px] tracking-wider px-1.5 py-0.5 rounded-full border border-[#E3CCCD]/30 text-[#E3CCCD]/85 leading-none"
        >
          Niveau {feature.level}
        </span>
        <span
          className={`inline-flex items-center leading-none text-[7px] uppercase tracking-widest font-semibold rounded-full px-1.5 py-0.5 border ${style.badge}`}
          style={{ boxShadow: style.glow }}
        >
          {style.label}
        </span>
        {usage && <span className={`text-[11px] ${style.text}`}>{usage}</span>}
      </div>
      {feature.description && (
        <p className={`border-l-2 ${style.border} pl-2 text-[12px] text-white/70 leading-relaxed whitespace-pre-wrap`}>{feature.description}</p>
      )}
      <BlockList heading="Effets" blocks={feature.effects} tone="effect" />
      <BlockList heading="Options au choix" blocks={feature.options} tone="option" />
      {feature.spell_id &&
        (spell ? (
          <div className="pt-0.5">
            <p className="text-[9px] uppercase tracking-widest text-violet-200/70 mb-1">Sort accordé</p>
            <DndSpellCard spell={spell} isOpen={spellOpen} onToggle={() => setSpellOpen((o) => !o)} readOnly />
          </div>
        ) : (
          spellsLoaded && <p className="text-[11px] text-white/35 italic">Sort lié introuvable (supprimé ou non visible dans cette campagne).</p>
        ))}
    </div>
  );
}

/** Liste d'aptitudes dans une fiche, avec résolution des sorts liés. */
export function DndFeatureCardList({
  features,
  spells,
  resourceName,
  usesColumns,
  noun,
  emptyLabel,
}: {
  features: DndFeature[];
  /** undefined pendant le chargement des sorts. */
  spells?: DndSpell[];
  resourceName?: string | null;
  /** Colonnes du tableau d'évolution, pour nommer celle qui donne les utilisations. */
  usesColumns?: DndUsesColumn[];
  noun?: string;
  emptyLabel: string;
}) {
  if (features.length === 0) return <p className="text-sm font-light text-white/40 italic">{emptyLabel}</p>;
  const spellsById = new Map((spells ?? []).map((s) => [s.id, s]));
  return (
    <div className="space-y-2">
      {features.map((feature, i) => (
        <DndFeatureCard
          key={i}
          feature={feature}
          num={i + 1}
          spell={feature.spell_id ? (spellsById.get(feature.spell_id) ?? null) : null}
          spellsLoaded={!!spells}
          resourceName={resourceName}
          usesColumns={usesColumns}
          noun={noun}
        />
      ))}
    </div>
  );
}

function RecapBlocks({ blocks }: { blocks: DndTextBlock[] }) {
  return (
    <ol className="mt-1 ml-4 space-y-1 list-decimal list-outside text-[12px] marker:text-white/35">
      {blocks.map((block, j) => (
        <li key={j}>
          <span className="text-[#E3CCCD]/90">{block.title}</span>
          {block.description && <span className="text-white/65 font-light"> : {block.description}</span>}
        </li>
      ))}
    </ol>
  );
}

/** Aptitudes telles qu'elles seront enregistrées, pour le récapitulatif d'un wizard. */
export function DndFeatureRecapList({
  features,
  spellNames,
  resourceName,
  usesColumns,
  emptyLabel,
}: {
  features: DndFeature[];
  spellNames: Map<string, string>;
  resourceName?: string | null;
  /** Colonnes du tableau d'évolution, pour nommer celle qui donne les utilisations. */
  usesColumns?: DndUsesColumn[];
  emptyLabel: string;
}) {
  if (features.length === 0) return <p className="text-[12px] text-white/30 italic">{emptyLabel}</p>;
  return (
    <ul className="space-y-2.5">
      {features.map((feature, i) => (
        <li key={i} className="text-[13px] leading-relaxed">
          <p className="text-[#E3CCCD] font-medium">
            {feature.title}{" "}
            <span className="text-[11px] font-normal text-white/45">
              — Niveau {feature.level} · {formatFeatureUsage(feature, { resourceName, usesColumns })}
            </span>
          </p>
          {feature.spell_id && <p className="text-[12px] text-violet-200/80">✦ Sort : {spellNames.get(feature.spell_id) ?? "Sort introuvable"}</p>}
          {feature.description ? (
            <p className="text-white/85 font-light whitespace-pre-wrap">{feature.description}</p>
          ) : (
            <p className="text-white/25 italic">Sans description</p>
          )}
          {feature.effects.length > 0 && (
            <>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-[#e9c46a]/70">Effets</p>
              <RecapBlocks blocks={feature.effects} />
            </>
          )}
          {feature.options.length > 0 && (
            <>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-[#E3CCCD]/60">Options</p>
              <RecapBlocks blocks={feature.options} />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
