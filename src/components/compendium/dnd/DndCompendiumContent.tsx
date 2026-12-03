import { BookOpen, Loader2 } from "lucide-react";
import type { DndSection } from "@/components/compendium/dnd/DndCompendiumSidebar";
import { DndSpellList } from "@/components/compendium/dnd/sorts/DndSpellList";
import { useDndClassOptions, useDndSpells } from "@/hooks/systems/dnd5e/compendium/useDndSpells";

interface DndCompendiumContentProps {
  section: DndSection | null;
  campaignId?: string;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

/** Zone principale du compendium D&D 5e, selon la section ouverte dans la barre latérale. */
export function DndCompendiumContent({ section, campaignId, readOnly, isFullscreen, onToggleFullscreen }: DndCompendiumContentProps) {
  const isSpells = section === "sorts";
  const spellsQuery = useDndSpells(campaignId, isSpells);
  const classesQuery = useDndClassOptions(campaignId, isSpells);

  if (isSpells) {
    return (
      <DndSpellList
        spells={spellsQuery.data ?? []}
        classOptions={classesQuery.data ?? []}
        isLoading={spellsQuery.isLoading}
        error={spellsQuery.error ? `Impossible de charger les sorts : ${spellsQuery.error.message}` : null}
        readOnly={readOnly}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
      <BookOpen className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
      <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Compendium</h2>
      <p className="text-[13px] text-white/50 font-light max-w-sm">Sélectionnez une catégorie.</p>
    </div>
  );
}

/** Résumé affiché sous « Sorts » dans la barre latérale (la liste complète est dans la zone principale). */
export function DndSpellsSidebarSummary({ campaignId }: { campaignId?: string }) {
  const { data, isLoading } = useDndSpells(campaignId);
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-1.5 px-2 text-white/40 text-[11px]">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement...
      </div>
    );
  }
  const count = data?.length ?? 0;
  return (
    <div className="text-[11px] text-white/45 py-1.5 px-2">
      {count === 0 ? <span className="italic text-white/30">Aucun sort.</span> : `${count} sort${count > 1 ? "s" : ""} · liste et filtres à droite`}
    </div>
  );
}
