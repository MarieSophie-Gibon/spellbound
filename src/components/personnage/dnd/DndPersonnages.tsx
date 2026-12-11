import { useState } from "react";
import { ArrowLeft, Loader2, Plus, Users } from "lucide-react";
import { BookLayout } from "@/components/layout/BookLayout";
import { DeleteConfirmModal } from "@/components/compendium/cof/DeleteConfirmModal";
import { SectionHeader, SectionPanel } from "@/components/compendium/dnd/DndCompendiumSidebar";
import { DndMonsterDetail } from "@/components/bestiaire/dnd/DndMonsterDetail";
import { DndMonsterWizard } from "@/components/bestiaire/dnd/DndMonsterWizard";
import { useDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { npcSpeciesName, useDeleteDndNpc, useDndNpcs, useSaveDndNpc, type DndNpc } from "@/hooks/systems/dnd5e/personnage/useDndNpcs";

interface DndPersonnagesProps {
  campaignId: string;
  onBack: () => void;
  /** MJ / co-MJ : seuls à voir et gérer les PNJ (pas encore de révélation aux joueurs en D&D). */
  isMJ: boolean;
}

type Section = "pj" | "pnj";

/** Personnages d'une campagne D&D 5e : PNJ (CRUD) ; les PJ arrivent plus tard. */
export function DndPersonnages({ campaignId, onBack, isMJ }: DndPersonnagesProps) {
  const npcsQuery = useDndNpcs(campaignId, isMJ);
  const speciesQuery = useDndSpecies(campaignId, isMJ);
  const saveNpc = useSaveDndNpc(campaignId);
  const deleteNpc = useDeleteDndNpc();
  const [openSection, setOpenSection] = useState<Section | null>("pnj");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wizard, setWizard] = useState<null | "new" | DndNpc>(null);
  const [toDelete, setToDelete] = useState<DndNpc | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const npcs = isMJ ? (npcsQuery.data ?? []) : [];
  const selected = npcs.find((n) => n.id === selectedId) ?? null;
  const species = speciesQuery.data ?? [];

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteNpc.mutateAsync(toDelete.id);
      if (toDelete.id === selectedId) setSelectedId(null);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const toggle = (section: Section) => setOpenSection((s) => (s === section ? null : section));

  const sidebar = (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto py-2 px-3 scrollbar-thin scrollbar-thumb-white/5">
        <SectionHeader label="Personnages joueurs" isOpen={openSection === "pj"} onToggle={() => toggle("pj")} />
        <SectionPanel open={openSection === "pj"}>
          <div className="mt-1 ml-2 border-l border-[#E3CCCD]/20 pl-2 mb-1 text-[11px] text-white/30 italic py-1.5 px-2">Bientôt disponible pour D&D.</div>
        </SectionPanel>

        <SectionHeader label={`PNJ${npcs.length ? ` (${npcs.length})` : ""}`} isOpen={openSection === "pnj"} onToggle={() => toggle("pnj")} />
        <SectionPanel open={openSection === "pnj"}>
          <div className="mt-1 space-y-0.5 ml-2 border-l border-[#E3CCCD]/20 pl-2 mb-1">
            {!isMJ ? (
              <div className="text-[11px] text-white/30 italic py-1.5 px-2">Aucun PNJ révélé.</div>
            ) : npcsQuery.isLoading ? (
              <div className="flex items-center gap-2 py-1.5 px-2 text-white/40 text-[11px]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement...
              </div>
            ) : npcs.length === 0 ? (
              <div className="text-[11px] text-white/30 italic py-1.5 px-2">Aucun PNJ.</div>
            ) : (
              npcs.map((npc) => {
                const isSelected = npc.id === selectedId;
                return (
                  <button
                    key={npc.id}
                    onClick={() => setSelectedId(npc.id)}
                    aria-current={isSelected ? "true" : undefined}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-all text-[12px] font-light flex items-center gap-2 ${
                      isSelected ? "bg-[#29206A]/60 text-white" : "hover:bg-white/5 text-white/60 hover:text-white"
                    }`}
                  >
                    <div className={`w-1 h-1 shrink-0 rounded-full ${isSelected ? "bg-[#E3CCCD]" : "bg-[#E3CCCD]/30"}`} />
                    <span className="wrap-break-word min-w-0">{npc.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </SectionPanel>
      </div>

      <div className="p-4 space-y-3 shrink-0 bg-black/10 border-t border-white/5">
        {isMJ && (
          <button
            onClick={() => {
              setOpenSection("pnj");
              setWizard("new");
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[#E3CCCD]/30 bg-[#29206A]/40 text-white hover:bg-white/10 text-[13px] transition-all shadow-lg"
          >
            <Plus className="w-4 h-4" /> Ajouter un PNJ
          </button>
        )}
        <button onClick={onBack} className="w-full flex items-center justify-start px-3 gap-3 py-2 text-white/60 hover:text-white text-[13px] transition-colors">
          <ArrowLeft className="w-4 h-4" /> Retour
        </button>
      </div>
    </div>
  );

  return (
    <>
      <BookLayout spineTitle="Personnages" sidebar={sidebar} hideSidebar={isFullscreen}>
        {selected ? (
          <DndMonsterDetail
            key={selected.id}
            monster={selected}
            speciesName={npcSpeciesName(selected, species)}
            backstory={selected.backstory}
            isFullscreen={isFullscreen}
            readOnly={!isMJ}
            onToggleFullscreen={() => setIsFullscreen((f) => !f)}
            onEdit={isMJ ? () => setWizard(selected) : undefined}
            onDelete={isMJ ? () => setToDelete(selected) : undefined}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <Users className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
            <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Personnages</h2>
            {npcsQuery.error ? (
              <p className="text-[13px] text-red-300 max-w-sm">Impossible de charger les PNJ : {npcsQuery.error.message}</p>
            ) : (
              <p className="text-[13px] text-white/50 font-light max-w-sm">
                {isMJ ? (npcs.length ? "Sélectionnez un PNJ dans la liste." : "Aucun PNJ dans cette campagne.") : "Les personnages D&D arrivent bientôt."}
              </p>
            )}
            {isMJ && (
              <button
                type="button"
                onClick={() => setWizard("new")}
                className="mt-5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter un PNJ
              </button>
            )}
          </div>
        )}
      </BookLayout>

      {wizard && (
        <DndMonsterWizard
          kind="npc"
          save={saveNpc}
          visibilityLabel="Cette campagne"
          speciesOptions={species}
          initialData={wizard === "new" ? undefined : wizard}
          onSuccess={(id) => setSelectedId(id)}
          onClose={() => setWizard(null)}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer ce PNJ ?"
          description={`« ${toDelete.name} » sera définitivement supprimé de la campagne.`}
          isDeleting={deleteNpc.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
