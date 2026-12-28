import { useState, type ReactNode } from "react";
import { DndSpellCard } from "@/components/compendium/dnd/sorts/DndSpellCard";
import type { DndFeature, DndFeatureEffect, DndFeatureUpgrade, DndUsesColumn } from "@/types/dnd/features";
import { formatFeatureUsage, formatFeatureUsageDetail, formatResourceCost } from "@/types/dnd/features";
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

function BlockList<T extends DndFeatureEffect>({
  heading,
  blocks,
  tone,
  resourceName,
  renderExtra,
}: {
  heading: string;
  blocks: T[];
  tone: "option" | "effect";
  /** Nom de la ressource de la classe, pour afficher les coûts. */
  resourceName?: string | null;
  /** Contenu supplémentaire sous un bloc (ex. évolutions d'une option). */
  renderExtra?: (block: T) => ReactNode;
}) {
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
          <div className="min-w-0 flex-1">
            <p className={`text-[12px] font-medium ${accent}`}>
              {block.title}
              {block.resource_cost !== null && (
                <span className={`ml-2 text-[11px] font-normal ${ACTIVATION_STYLES.actif.text}`}>{formatResourceCost(block.resource_cost, resourceName)}</span>
              )}
            </p>
            {block.description && <p className="text-[12px] text-white/65 leading-relaxed whitespace-pre-wrap">{block.description}</p>}
            {renderExtra?.(block)}
          </div>
        </div>
      ))}
    </div>
  );
}

function LinkedSpell({ spell }: { spell: DndSpell }) {
  const [open, setOpen] = useState(false);
  return <DndSpellCard spell={spell} isOpen={open} onToggle={() => setOpen((o) => !o)} readOnly />;
}

/** Sorts accordés par une aptitude ou l'une de ses évolutions, dépliables un par un. */
function LinkedSpells({ ids, spellsById, spellsLoaded }: { ids: string[]; spellsById: Map<string, DndSpell>; spellsLoaded: boolean }) {
  const found = ids.map((id) => spellsById.get(id)).filter((s): s is DndSpell => !!s);
  const missing = ids.length - found.length;
  return (
    <>
      {found.length > 0 && (
        <div className="pt-0.5 space-y-1">
          <p className="text-[9px] uppercase tracking-widest text-violet-200/70">{found.length > 1 ? "Sorts accordés" : "Sort accordé"}</p>
          {found.map((spell) => (
            <LinkedSpell key={spell.id} spell={spell} />
          ))}
        </div>
      )}
      {spellsLoaded && missing > 0 && (
        <p className="text-[11px] text-white/35 italic">
          {missing > 1
            ? `${missing} sorts liés introuvables (supprimés ou non visibles dans cette campagne).`
            : "Sort lié introuvable (supprimé ou non visible dans cette campagne)."}
        </p>
      )}
    </>
  );
}

/** Évolutions aux niveaux supérieurs ; avec `characterLevel`, celles pas encore atteintes sont estompées. */
function UpgradeBlocks({
  upgrades,
  characterLevel,
  spellsById,
  spellsLoaded,
}: {
  upgrades: DndFeatureUpgrade[];
  characterLevel?: number;
  spellsById: Map<string, DndSpell>;
  spellsLoaded: boolean;
}) {
  if (upgrades.length === 0) return null;
  return (
    <div className="space-y-1.5 pt-0.5">
      <p className="text-[9px] uppercase tracking-widest text-emerald-200/70">Niveaux supérieurs</p>
      {upgrades.map((upgrade, j) => {
        const upcoming = characterLevel !== undefined && upgrade.level > characterLevel;
        return (
          <div key={j} className={`rounded-md border border-white/8 bg-white/3 px-2.5 py-1.5 space-y-1 ${upcoming ? "opacity-50" : ""}`}>
            <p className="text-[12px] font-medium text-emerald-200">
              Niveau {upgrade.level}
              {upgrade.title && ` · ${upgrade.title}`}
              {upcoming && <span className="font-normal italic text-white/60"> (à venir)</span>}
            </p>
            {upgrade.description && <p className="text-[12px] text-white/65 leading-relaxed whitespace-pre-wrap">{upgrade.description}</p>}
            <LinkedSpells ids={upgrade.spell_ids} spellsById={spellsById} spellsLoaded={spellsLoaded} />
          </div>
        );
      })}
    </div>
  );
}

interface DndFeatureCardProps {
  feature: DndFeature;
  num: number;
  /** Sorts du compendium, pour afficher les sorts liés. */
  spellsById: Map<string, DndSpell>;
  /** Faux pendant le chargement des sorts : évite d'annoncer un sort introuvable trop tôt. */
  spellsLoaded: boolean;
  /** Nom de la ressource de la classe, pour afficher un coût en points. */
  resourceName?: string | null;
  /** Colonnes du tableau d'évolution, pour nommer celle qui donne les utilisations. */
  usesColumns?: DndUsesColumn[];
  /** « trait », « aptitude » : pour l'infobulle du niveau. */
  noun?: string;
  /** Niveau du personnage : distingue les évolutions acquises de celles à venir. */
  characterLevel?: number;
}

/** Carte d'une aptitude dans une fiche (trait d'espèce, aptitude de classe ou de sous-classe). */
export function DndFeatureCard({ feature, num, spellsById, spellsLoaded, resourceName, usesColumns, noun = "aptitude", characterLevel }: DndFeatureCardProps) {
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
      <BlockList heading="Effets" blocks={feature.effects} tone="effect" resourceName={resourceName} />
      <BlockList
        heading="Options au choix"
        blocks={feature.options}
        tone="option"
        resourceName={resourceName}
        renderExtra={(option) => (
          <UpgradeBlocks upgrades={option.upgrades} characterLevel={characterLevel} spellsById={spellsById} spellsLoaded={spellsLoaded} />
        )}
      />
      <LinkedSpells ids={feature.spell_ids} spellsById={spellsById} spellsLoaded={spellsLoaded} />
      <UpgradeBlocks upgrades={feature.upgrades} characterLevel={characterLevel} spellsById={spellsById} spellsLoaded={spellsLoaded} />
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
  characterLevel,
  emptyLabel,
}: {
  features: DndFeature[];
  /** undefined pendant le chargement des sorts. */
  spells?: DndSpell[];
  resourceName?: string | null;
  /** Colonnes du tableau d'évolution, pour nommer celle qui donne les utilisations. */
  usesColumns?: DndUsesColumn[];
  noun?: string;
  /** Niveau du personnage : distingue les évolutions acquises de celles à venir. */
  characterLevel?: number;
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
          spellsById={spellsById}
          spellsLoaded={!!spells}
          resourceName={resourceName}
          usesColumns={usesColumns}
          noun={noun}
          characterLevel={characterLevel}
        />
      ))}
    </div>
  );
}

function RecapBlocks<T extends DndFeatureEffect>({ blocks, resourceName, renderExtra }: { blocks: T[]; resourceName?: string | null; renderExtra?: (block: T) => ReactNode }) {
  return (
    <ol className="mt-1 ml-4 space-y-1 list-decimal list-outside text-[12px] marker:text-white/35">
      {blocks.map((block, j) => (
        <li key={j}>
          <span className="text-[#E3CCCD]/90">{block.title}</span>
          {block.resource_cost !== null && <span className="text-white/45"> ({formatResourceCost(block.resource_cost, resourceName)})</span>}
          {block.description && <span className="text-white/65 font-light"> : {block.description}</span>}
          {renderExtra?.(block)}
        </li>
      ))}
    </ol>
  );
}

function RecapSpells({ ids, spellNames }: { ids: string[]; spellNames: Map<string, string> }) {
  if (ids.length === 0) return null;
  return (
    <p className="text-[12px] text-violet-200/80">
      ✦ {ids.length > 1 ? "Sorts" : "Sort"} : {ids.map((id) => spellNames.get(id) ?? "Sort introuvable").join(", ")}
    </p>
  );
}

function RecapUpgrades({ upgrades, spellNames }: { upgrades: DndFeatureUpgrade[]; spellNames: Map<string, string> }) {
  if (upgrades.length === 0) return null;
  return (
    <>
      <p className="mt-1 text-[10px] uppercase tracking-widest text-emerald-200/70">Niveaux supérieurs</p>
      <ul className="mt-1 ml-1 space-y-1 text-[12px]">
        {upgrades.map((upgrade, j) => (
          <li key={j}>
            <span className="text-[#E3CCCD]/90">
              Niveau {upgrade.level}
              {upgrade.title && ` · ${upgrade.title}`}
            </span>
            {upgrade.description && <span className="text-white/65 font-light"> : {upgrade.description}</span>}
            <RecapSpells ids={upgrade.spell_ids} spellNames={spellNames} />
          </li>
        ))}
      </ul>
    </>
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
          <RecapSpells ids={feature.spell_ids} spellNames={spellNames} />
          {feature.description ? (
            <p className="text-white/85 font-light whitespace-pre-wrap">{feature.description}</p>
          ) : (
            <p className="text-white/25 italic">Sans description</p>
          )}
          {feature.effects.length > 0 && (
            <>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-[#e9c46a]/70">Effets</p>
              <RecapBlocks blocks={feature.effects} resourceName={resourceName} />
            </>
          )}
          {feature.options.length > 0 && (
            <>
              <p className="mt-1 text-[10px] uppercase tracking-widest text-[#E3CCCD]/60">Options</p>
              <RecapBlocks
                blocks={feature.options}
                resourceName={resourceName}
                renderExtra={(option) => <RecapUpgrades upgrades={option.upgrades} spellNames={spellNames} />}
              />
            </>
          )}
          <RecapUpgrades upgrades={feature.upgrades} spellNames={spellNames} />
        </li>
      ))}
    </ul>
  );
}
