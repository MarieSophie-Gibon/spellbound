import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { DndSpellPicker, type DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";
import type { DndFeatureDraft, DndTextBlockDraft, DndUsesColumn } from "@/types/dnd/features";
import { DND_FEATURE_ACTIVATIONS, DND_FEATURE_RECOVERIES, cleanFeatures, createEmptyFeature, createEmptyTextBlock } from "@/types/dnd/features";

/** Vocabulaire de l'éditeur : « trait spécial » pour une espèce, « aptitude » pour une classe. */
export interface DndFeatureEditorLabels {
  /** « trait » / « aptitude » : libellés courts (« Titre du trait 2 »). */
  short: string;
  addLabel: string;
  emptyLabel: string;
  /** « 3 traits spéciaux. » */
  count: (n: number) => string;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
  levelHint: string;
}

interface DndFeatureEditorProps {
  features: DndFeatureDraft[];
  onChange: (features: DndFeatureDraft[]) => void;
  labels: DndFeatureEditorLabels;
  spellOptions: DndSpellOption[];
  /** Nom de la ressource de la classe (ex. « Points de sorcellerie ») : active le coût en points. */
  resourceName?: string | null;
  /** Affiche la liste « Effets » (aptitudes de classe). */
  showEffects?: boolean;
  /** Sans ressource : explique comment en définir une, à la place du coût en points. */
  resourceHint?: string;
  /** Colonnes du tableau d'évolution qui peuvent donner les utilisations (ex. Rages). */
  usesColumns?: DndUsesColumn[];
  /** Contenu affiché sous la barre d'ajout, avant la liste (ex. réglage de la ressource). */
  intro?: ReactNode;
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
        active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15 text-[#E3CCCD]" : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
      }`}
    >
      {children}
    </button>
  );
}

const smallLabel = "text-[10px] uppercase tracking-[0.15em] text-white/50";

function CountInput({ value, active, onChange, onFocus, label }: { value: string; active: boolean; onChange: (v: string) => void; onFocus?: () => void; label: string }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      value={active ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      placeholder="ex: 1"
      aria-label={label}
      className={`w-12 bg-transparent border-b py-0.5 text-center text-sm outline-none transition-colors placeholder:text-white/25 ${
        active ? "border-[#E3CCCD]/50 text-white" : "border-white/15 text-white/40"
      }`}
    />
  );
}

/** Liste de blocs titre + description (effets ou options d'une aptitude, aptitudes et actions d'un monstre). */
export function TextBlockList({
  blocks,
  onChange,
  heading,
  addLabel,
  titlePlaceholder,
  descriptionPlaceholder,
  ariaContext,
  itemNoun,
}: {
  blocks: DndTextBlockDraft[];
  onChange: (blocks: DndTextBlockDraft[]) => void;
  heading: string;
  addLabel: string;
  titlePlaceholder: string;
  descriptionPlaceholder: string;
  ariaContext: string;
  /** « l'effet », « l'option » : pour les libellés accessibles. */
  itemNoun: string;
}) {
  const update = (key: string, patch: Partial<DndTextBlockDraft>) => onChange(blocks.map((b) => (b.key === key ? { ...b, ...patch } : b)));
  return (
    <div className="space-y-2">
      {blocks.length > 0 && (
        <p className={smallLabel}>
          {heading} ({blocks.length})
        </p>
      )}
      {blocks.map((block, j) => (
        <div key={block.key} className="ml-4 border-l-2 border-[#E3CCCD]/25 pl-3 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-white/30 tabular-nums shrink-0">{j + 1}</span>
            <input
              type="text"
              value={block.title}
              onChange={(e) => update(block.key, { title: e.target.value })}
              autoFocus={!block.title && !block.description}
              placeholder={titlePlaceholder}
              aria-label={`Titre de ${itemNoun} ${j + 1} ${ariaContext}`}
              className="flex-1 bg-transparent border-b border-white/15 focus:border-[#E3CCCD]/50 py-1 outline-none text-white text-[13px] font-medium placeholder:text-white/30"
            />
            <button
              type="button"
              onClick={() => onChange(blocks.filter((b) => b.key !== block.key))}
              aria-label={`Supprimer ${itemNoun} ${j + 1} ${ariaContext}`}
              className="p-1 text-white/30 hover:text-red-400 transition-colors shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            value={block.description}
            onChange={(e) => update(block.key, { description: e.target.value })}
            placeholder={descriptionPlaceholder}
            aria-label={`Description de ${itemNoun} ${j + 1} ${ariaContext}`}
            className="w-full h-16 bg-white/5 border border-white/15 focus:border-white/30 rounded-lg p-2.5 text-white text-[13px] outline-none transition-colors resize-y leading-relaxed placeholder:text-white/30"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...blocks, createEmptyTextBlock()])}
        className="flex items-center gap-1.5 px-2.5 py-1 border border-dashed border-white/20 hover:border-[#E3CCCD]/40 text-white/50 hover:text-white text-[11px] rounded-lg transition-all"
      >
        <Plus className="w-3 h-3" /> {addLabel}
      </button>
    </div>
  );
}

/**
 * Éditeur d'une liste d'aptitudes (traits d'espèce, aptitudes de classe ou de sous-classe).
 * À placer dans la zone défilante d'un wizard (padding px-8 py-7) : la barre d'ajout y reste collée en haut.
 */
export function DndFeatureEditor({
  features,
  onChange,
  labels,
  spellOptions,
  resourceName,
  usesColumns = [],
  showEffects,
  resourceHint,
  intro,
}: DndFeatureEditorProps) {
  const savedCount = cleanFeatures(features).length;
  const spellsById = new Map(spellOptions.map((s) => [s.id, s]));
  const update = (key: string, patch: Partial<DndFeatureDraft>) => onChange(features.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  /** Relie un sort ; une aptitude encore sans titre prend le nom du sort. */
  const pickSpell = (feature: DndFeatureDraft, spellId: string | null) =>
    update(feature.key, { spell_id: spellId, ...(spellId && !feature.title.trim() ? { title: spellsById.get(spellId)?.name ?? "" } : {}) });
  const hasResource = !!resourceName?.trim();

  return (
    <div className="space-y-3 animate-in slide-in-from-right-4 fade-in">
      {/* Barre collante : le bouton d'ajout reste visible quand on fait défiler une longue liste. */}
      <div className="sticky -top-7 z-20 -mx-8 -mt-7 px-8 pt-7 pb-3 mb-2 flex items-center justify-between bg-[#2b2a6e]/85 backdrop-blur-md border-b border-white/8">
        <p className="text-[11px] text-white/50 italic">{savedCount === 0 ? labels.emptyLabel : labels.count(savedCount)}</p>
        <button
          type="button"
          onClick={() => onChange([...features, createEmptyFeature()])}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-white/20 hover:border-[#E3CCCD]/40 text-white/60 hover:text-white text-[12px] rounded-lg transition-all"
        >
          <Plus className="w-3.5 h-3.5" /> {labels.addLabel}
        </button>
      </div>

      {intro}

      {features.length === 0 && (
        <div className="text-center py-12 text-white/25 text-[13px] border border-white/10 rounded-xl border-dashed">{labels.emptyLabel}</div>
      )}

      {features.map((feature, i) => {
        const ctx = `du ${labels.short} ${i + 1}`;
        // Sans ressource, un ancien coût en points s'affiche comme un nombre d'utilisations.
        const usesMode =
          (feature.usesMode === "ressource" && !hasResource) || (feature.usesMode === "tableau" && usesColumns.length === 0) ? "nombre" : feature.usesMode;
        return (
          <div key={feature.key} className="border border-white/10 rounded-xl overflow-hidden bg-white/3">
            <div className="flex items-center gap-3 px-4 py-3 bg-black/10">
              <span className="text-[10px] font-bold text-white/30 tabular-nums shrink-0">{i + 1}</span>
              <input
                type="text"
                value={feature.title}
                onChange={(e) => update(feature.key, { title: e.target.value })}
                autoFocus={i === features.length - 1 && !feature.title && !feature.description && i > 0}
                placeholder={labels.titlePlaceholder}
                aria-label={`Titre ${ctx}`}
                className="flex-1 bg-transparent outline-none text-white text-[14px] font-medium placeholder:text-white/30"
              />
              <button
                type="button"
                onClick={() => onChange(features.filter((f) => f.key !== feature.key))}
                aria-label={`Supprimer le ${labels.short} ${i + 1}`}
                className="p-1 text-white/30 hover:text-red-400 transition-colors shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-4 pb-4 pt-3 space-y-3">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <label className="flex items-center gap-2" title={labels.levelHint}>
                  <span className={smallLabel}>Niveau</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={feature.level}
                    onChange={(e) => update(feature.key, { level: e.target.value })}
                    placeholder="1"
                    aria-label={`Niveau de personnage ${ctx}`}
                    className="w-10 bg-transparent border-b border-[#E3CCCD]/50 py-0.5 text-center text-sm text-white outline-none transition-colors placeholder:text-white/25"
                  />
                </label>

                <div className="flex gap-1.5" role="group" aria-label={`Activation ${ctx}`}>
                  {DND_FEATURE_ACTIVATIONS.map((a) => (
                    <Pill key={a.value} active={feature.activation === a.value} onClick={() => update(feature.key, { activation: a.value })}>
                      {a.label}
                    </Pill>
                  ))}
                </div>

                {feature.activation === "actif" && (
                  <>
                    <div className="flex flex-wrap items-center gap-2 animate-in fade-in" role="group" aria-label={`Utilisations ${ctx}`}>
                      <span className={smallLabel}>Utilisations</span>
                      <CountInput
                        value={feature.uses}
                        active={usesMode === "nombre"}
                        onChange={(uses) => update(feature.key, { usesMode: "nombre", uses })}
                        onFocus={() => usesMode !== "nombre" && update(feature.key, { usesMode: "nombre" })}
                        label={`Nombre d'utilisations ${ctx}`}
                      />
                      <span className="text-[11px] text-white/35">ou</span>
                      <Pill active={usesMode === "maitrise"} onClick={() => update(feature.key, { usesMode: "maitrise" })}>
                        Bonus de maîtrise
                      </Pill>
                      {usesColumns.length > 0 && (
                        <>
                          <span className="text-[11px] text-white/35">ou</span>
                          <label className="flex items-center gap-1.5">
                            <span className={`text-[11px] ${usesMode === "tableau" ? "text-[#E3CCCD]" : "text-white/40"}`}>selon la colonne</span>
                            <select
                              value={usesMode === "tableau" ? (feature.usesColumn ?? "") : ""}
                              onChange={(e) => update(feature.key, { usesMode: e.target.value ? "tableau" : "nombre", usesColumn: e.target.value || null })}
                              aria-label={`Colonne du tableau qui donne les utilisations ${ctx}`}
                              className={`rounded-md border bg-[#1E1941] px-1.5 py-0.5 text-[11px] outline-none ${
                                usesMode === "tableau" ? "border-[#E3CCCD]/50 text-white" : "border-white/15 text-white/45"
                              }`}
                            >
                              <option value="">—</option>
                              {usesColumns.map((c) => (
                                <option key={c.key} value={c.key}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                            <span className="text-[11px] text-white/35">du tableau</span>
                          </label>
                        </>
                      )}
                      {hasResource && (
                        <>
                          <span className="text-[11px] text-white/35">ou coûte</span>
                          <span className="flex items-center gap-1.5">
                            <CountInput
                              value={feature.resourceCost}
                              active={usesMode === "ressource"}
                              onChange={(resourceCost) => update(feature.key, { usesMode: "ressource", resourceCost })}
                              onFocus={() => usesMode !== "ressource" && update(feature.key, { usesMode: "ressource" })}
                              label={`Coût en ${resourceName} ${ctx}`}
                            />
                            <span className={`text-[11px] ${usesMode === "ressource" ? "text-[#E3CCCD]" : "text-white/40"}`}>{resourceName}</span>
                          </span>
                        </>
                      )}
                      {!hasResource && resourceHint && <span className="basis-full text-[11px] text-white/35 italic">{resourceHint}</span>}
                    </div>

                    {usesMode === "ressource" ? (
                      <p className="text-[11px] text-white/40 italic">Récupération : celle de la ressource ({resourceName}).</p>
                    ) : (
                      <div className="flex items-center gap-2 animate-in fade-in" role="group" aria-label={`Récupération ${ctx}`}>
                        <span className={smallLabel}>Récupération</span>
                        {DND_FEATURE_RECOVERIES.map((r) => (
                          <Pill key={r.value} active={feature.recovery === r.value} onClick={() => update(feature.key, { recovery: r.value })}>
                            {r.label}
                          </Pill>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={feature.linkSpell}
                    onChange={(e) => update(feature.key, { linkSpell: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#E3CCCD] cursor-pointer"
                  />
                  <span className={`text-[12px] ${feature.linkSpell ? "text-[#E3CCCD]" : "text-white/60"}`}>Relié à un sort</span>
                </label>
                {feature.linkSpell && (
                  <div className="flex-1 min-w-56 animate-in fade-in">
                    <DndSpellPicker
                      spells={spellOptions}
                      value={feature.spell_id}
                      onChange={(spellId) => pickSpell(feature, spellId)}
                      label={`Sort lié ${ctx}`}
                      autoFocus={!feature.spell_id}
                    />
                  </div>
                )}
              </div>

              <textarea
                value={feature.description}
                onChange={(e) => update(feature.key, { description: e.target.value })}
                placeholder={labels.descriptionPlaceholder}
                aria-label={`Description ${ctx}`}
                className="w-full h-24 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-3 text-white text-sm outline-none transition-colors resize-y leading-relaxed placeholder:text-white/35"
              />

              {showEffects && (
                <TextBlockList
                  blocks={feature.effects}
                  onChange={(effects) => update(feature.key, { effects })}
                  heading="Effets"
                  itemNoun="l'effet"
                  addLabel="Ajouter un effet"
                  titlePlaceholder="Titre de l'effet (ex: Dégâts de rage)"
                  descriptionPlaceholder="Ce que produit cet effet..."
                  ariaContext={ctx}
                />
              )}

              <TextBlockList
                blocks={feature.options}
                onChange={(options) => update(feature.key, { options })}
                heading="Options"
                itemNoun="l'option"
                addLabel="Ajouter une option"
                titlePlaceholder="Titre de l'option (ex: Ailes célestes)"
                descriptionPlaceholder="Effet de cette option..."
                ariaContext={ctx}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
