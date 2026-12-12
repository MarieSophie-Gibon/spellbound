import { useState, type ReactNode } from "react";
import { ChevronDown, Loader2, Search, X } from "lucide-react";
import type { DndSection } from "@/components/compendium/dnd/DndCompendiumSidebar";
import { useDndClasses } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { useDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { useDndBackgrounds } from "@/hooks/systems/dnd5e/compendium/useDndBackgrounds";
import { useDndFeats } from "@/hooks/systems/dnd5e/compendium/useDndFeats";
import { useDndSpells } from "@/hooks/systems/dnd5e/compendium/useDndSpells";
import { useDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import { useDndMonsters } from "@/hooks/systems/dnd5e/compendium/useDndMonsters";
import { groupMonstersByType } from "@/types/dnd/monsters";
import { useRevealedDndMonsterIds, visibleDndMonsters } from "@/hooks/systems/dnd5e/personnage/useDndReveals";

interface DndCompendiumMobileProps {
  mode: "compendium" | "bestiaire";
  campaignId?: string;
  /** Joueur dans une campagne : seuls les monstres du bestiaire général sont visibles. */
  hideCampaignMonsters?: boolean;
  /** Vrai : on affiche la liste ; faux : le contenu (fiche, liste de sorts…) plein écran. */
  showListInView: boolean;
  onSectionChange: (section: DndSection | null) => void;
  onSelectClass: (id: string) => void;
  onSelectSpecies: (id: string) => void;
  onSelectMonster: (id: string) => void;
  /** Ouvre la liste complète d'une section sans fiche (sorts, dons, historiques, équipements). */
  onOpenSection: () => void;
  onBackToList: () => void;
  children: ReactNode;
}

type ListSection = Exclude<DndSection, "bestiaire">;

const SECTIONS: { id: ListSection; label: string }[] = [
  { id: "classes", label: "Classes" },
  { id: "especes", label: "Espèces" },
  { id: "historiques", label: "Historiques" },
  { id: "dons", label: "Dons" },
  { id: "sorts", label: "Sorts" },
  { id: "equipements", label: "Équipements" },
];

/** Sections dont la zone principale est une liste filtrable (pas de fiche par élément). */
const SUMMARY_LABELS: Partial<Record<ListSection, [string, string]>> = {
  historiques: ["historique", "historiques"],
  dons: ["don", "dons"],
  sorts: ["sort", "sorts"],
  equipements: ["équipement", "équipements"],
};

type MobileListItem = { id: string; label: string; meta?: string; source?: string | null };

const EMPTY = <div className="px-3 py-2 text-[11px] text-white/40 italic">Aucun element dans cette categorie.</div>;
const LOADING = (
  <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-white/40">
    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement...
  </div>
);

function SmoothPanel({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={`grid transition-all duration-300 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-70"}`}>
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

/** Compendium D&D en mobile, même présentation que le compendium COF mobile. */
export function DndCompendiumMobile({
  mode,
  campaignId,
  hideCampaignMonsters,
  showListInView,
  onSectionChange,
  onSelectClass,
  onSelectSpecies,
  onSelectMonster,
  onOpenSection,
  onBackToList,
  children,
}: DndCompendiumMobileProps) {
  const isBestiaire = mode === "bestiaire";
  const [query, setQuery] = useState("");
  const [openSection, setOpenSection] = useState<ListSection | null>(null);
  const [openMonsterGroups, setOpenMonsterGroups] = useState<Set<string>>(new Set());
  const normalizedQuery = query.trim().toLowerCase();

  const classes = useDndClasses(campaignId, !isBestiaire);
  const species = useDndSpecies(campaignId, !isBestiaire);
  const backgrounds = useDndBackgrounds(campaignId, !isBestiaire);
  const feats = useDndFeats(campaignId, !isBestiaire);
  const spells = useDndSpells(campaignId, !isBestiaire);
  const equipment = useDndEquipment(campaignId, !isBestiaire);
  const monsters = useDndMonsters(campaignId, isBestiaire);
  // Joueur : bestiaire général + monstres de la campagne rencontrés.
  const revealedMonsterIds = useRevealedDndMonsterIds(campaignId, isBestiaire && !!hideCampaignMonsters).data;

  const byQuery = (value: string) => !normalizedQuery || value.toLowerCase().includes(normalizedQuery);

  const sectionState: Record<ListSection, { isLoading: boolean; items: { id: string; name: string; source_book?: string | null }[] }> = {
    classes: { isLoading: classes.isLoading, items: classes.data ?? [] },
    especes: { isLoading: species.isLoading, items: species.data ?? [] },
    historiques: { isLoading: backgrounds.isLoading, items: backgrounds.data ?? [] },
    dons: { isLoading: feats.isLoading, items: feats.data ?? [] },
    sorts: { isLoading: spells.isLoading, items: spells.data ?? [] },
    equipements: { isLoading: equipment.isLoading, items: equipment.data ?? [] },
  };

  const itemsFor = (section: ListSection): MobileListItem[] => {
    const { items } = sectionState[section];
    const summary = SUMMARY_LABELS[section];
    if (summary) {
      // Liste filtrable dans la zone principale : une seule entrée qui l'ouvre.
      if (items.length === 0) return [];
      const [singular, plural] = summary;
      return [{ id: section, label: `Tous les ${plural}`, meta: `${items.length} ${items.length > 1 ? plural : singular}` }];
    }
    return items
      .filter((item) => byQuery(item.name))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((item) => ({ id: item.id, label: item.name, source: item.source_book }));
  };

  const selectItem = (section: ListSection, id: string) => {
    if (section === "classes") onSelectClass(id);
    else if (section === "especes") onSelectSpecies(id);
    else onOpenSection();
  };

  const monsterGroups = groupMonstersByType(
    visibleDndMonsters(monsters.data, hideCampaignMonsters, revealedMonsterIds).filter((m) => byQuery(m.name)),
  );

  const toggleMonsterGroup = (type: string) => {
    setOpenMonsterGroups((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  return (
    <div className="lg:hidden flex-1 min-h-0 flex flex-col relative">
      {/* Bouton retour flottant (vue détail) */}
      {!showListInView && (
        <button
          type="button"
          onClick={onBackToList}
          className="fixed top-2 right-2 z-50 w-10 h-10 flex items-center justify-center rounded-full bg-[#29206A] border border-[#E3CCCD]/50 text-white shadow-[0_4px_20px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all hover:bg-[#3a2d8a] hover:scale-105"
          aria-label="Fermer"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      <div className="flex-1 min-h-0 overflow-hidden p-2">
        <div className="relative h-full rounded-xl border border-[#E3CCCD]/18 bg-[#1E1941]/35 backdrop-blur-xl overflow-hidden">
          <div className="absolute inset-1 border border-[#E3CCCD]/12 rounded-[10px] pointer-events-none" />
          {showListInView ? (
            <div className="absolute inset-0 flex min-h-0 flex-col">
              <div className="px-4 pt-4 pb-3 border-b border-[#E3CCCD]/14 space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/35" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Rechercher"
                    className="w-full h-9 rounded-lg border border-[#E3CCCD]/20 bg-white/8 pl-9 pr-3 text-[12px] text-white placeholder:text-white/45 outline-none focus:border-[#E3CCCD]/55"
                  />
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 pt-3 space-y-2 scrollbar-thin scrollbar-thumb-white/20">
                {isBestiaire ? (
                  <div className="rounded-xl border border-[#E3CCCD]/16 bg-white/6 overflow-hidden px-2 py-2 space-y-1">
                    {monsters.isLoading
                      ? LOADING
                      : monsterGroups.length === 0
                        ? EMPTY
                        : monsterGroups.map((group) => {
                            const isGroupOpen = openMonsterGroups.has(group.type);
                            return (
                              <div key={group.type} className="overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => toggleMonsterGroup(group.type)}
                                  className="w-full px-2.5 py-1.5 text-left flex items-center justify-between text-[11px] font-medium text-white/55 hover:text-white/85 transition-colors"
                                >
                                  <span className="truncate pr-2">{group.label}</span>
                                  <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${isGroupOpen ? "rotate-180" : ""}`} />
                                </button>
                                <SmoothPanel open={isGroupOpen}>
                                  <div className="mt-0.5 mb-1 ml-2 border-l border-white/10 pl-2 space-y-0.5">
                                    {group.monsters.map((monster) => (
                                      <button
                                        key={monster.id}
                                        type="button"
                                        onClick={() => onSelectMonster(monster.id)}
                                        className="w-full text-left rounded-lg px-2.5 py-1.5 text-[12px] font-light text-white/65 hover:bg-white/6 hover:text-white transition-colors"
                                      >
                                        <span className="block leading-snug line-clamp-2">{monster.name}</span>
                                      </button>
                                    ))}
                                  </div>
                                </SmoothPanel>
                              </div>
                            );
                          })}
                  </div>
                ) : (
                  SECTIONS.map(({ id: section, label }) => {
                    const isOpen = openSection === section;
                    const items = itemsFor(section);
                    return (
                      <div key={section} className="rounded-xl border border-[#E3CCCD]/16 bg-white/6 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            const next = isOpen ? null : section;
                            setOpenSection(next);
                            onSectionChange(next);
                          }}
                          className={`w-full px-3 py-2.5 text-left flex items-center justify-between transition-colors ${
                            isOpen ? "bg-[#29206A]/45 text-[#E3CCCD]" : "text-white/68 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <span className="text-[12px] font-medium truncate pr-2">{label}</span>
                          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                        </button>

                        <SmoothPanel open={isOpen}>
                          <div className="px-2 pb-2 space-y-1">
                            {sectionState[section].isLoading
                              ? LOADING
                              : items.length === 0
                                ? EMPTY
                                : items.map((item) => (
                                    <button
                                      key={item.id}
                                      type="button"
                                      onClick={() => selectItem(section, item.id)}
                                      className="w-full text-left rounded-xl px-3 py-2.5 bg-white/4 text-white/70 border border-white/10 hover:bg-white/10 hover:text-white transition-colors"
                                    >
                                      <span className="flex items-baseline justify-between gap-2">
                                        <span className="text-[12px] leading-snug line-clamp-2 min-w-0">{item.label}</span>
                                        {item.source && <span className="shrink-0 text-[10px] italic text-white/30">{item.source}</span>}
                                      </span>
                                      {item.meta && <span className="block text-[10px] text-white/40 mt-1">{item.meta}</span>}
                                    </button>
                                  ))}
                          </div>
                        </SmoothPanel>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="h-full min-h-0 flex flex-col overflow-y-auto">{children}</div>
          )}
        </div>
      </div>
    </div>
  );
}
