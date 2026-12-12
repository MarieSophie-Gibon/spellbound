import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2, Plus, Users, X } from "lucide-react";
import { BookLayout } from "@/components/layout/BookLayout";
import { PersonnageSidebar } from "@/components/personnage/cof/PersonnageSidebar";
import { useIsMobile } from "@/hooks/shared/useIsMobile";
import { DeleteConfirmModal } from "@/components/compendium/cof/DeleteConfirmModal";
import { SectionHeader, SectionPanel } from "@/components/compendium/dnd/DndCompendiumSidebar";
import { DndMonsterDetail } from "@/components/bestiaire/dnd/DndMonsterDetail";
import { DndMonsterWizard } from "@/components/bestiaire/dnd/DndMonsterWizard";
import { DndCharacterSheetView } from "@/components/personnage/dnd/DndCharacterSheet";
import { DndCharacterWizard, type DndCharacterCompendium } from "@/components/personnage/dnd/DndCharacterWizard";
import { DndLevelUpModal } from "@/components/personnage/dnd/DndLevelUpModal";
import { useCampaignMembers } from "@/hooks/campaign/useCampaigns";
import { useDndBackgrounds } from "@/hooks/systems/dnd5e/compendium/useDndBackgrounds";
import { useDndClasses, useDndSubclasses } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { useDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import { useDndFeats } from "@/hooks/systems/dnd5e/compendium/useDndFeats";
import { useDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { useDndSpells } from "@/hooks/systems/dnd5e/compendium/useDndSpells";
import { useDeleteDndCharacter, useDndCharacters, useSaveDndCharacter } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { npcSpeciesName, useDeleteDndNpc, useDndNpcs, useSaveDndNpc, type DndNpc } from "@/hooks/systems/dnd5e/personnage/useDndNpcs";
import { useAuthStore } from "@/stores/useAuthStore";
import { useRevealedDndNpcIds, useToggleDndReveal } from "@/hooks/systems/dnd5e/personnage/useDndReveals";
import type { DndCharacter, DndCharacterContext } from "@/types/dnd/characters";

interface DndPersonnagesProps {
  campaignId: string;
  onBack: () => void;
  /** MJ / co-MJ : gère tous les PJ et les PNJ ; les joueurs ne voient que les PNJ rencontrés (révélés). */
  isMJ: boolean;
}

type Section = "pj" | "pnj";
type Selection = { kind: Section; id: string } | null;

/** Personnages d'une campagne D&D 5e : PJ (création semi-automatisée, montée de niveau) et PNJ. */
export function DndPersonnages({ campaignId, onBack, isMJ }: DndPersonnagesProps) {
  const currentUserId = useAuthStore((s) => s.session?.user?.id) ?? null;
  const isMobile = useIsMobile();
  // PJ demandé par l'URL (bannière du tableau de bord de la campagne).
  const [searchParams] = useSearchParams();
  const initialPjId = searchParams.get("pjId");
  // Mobile : liste des personnages, ou fiche ouverte par-dessus (comme les personnages COF).
  const [mobileView, setMobileView] = useState<"list" | "detail">(initialPjId ? "detail" : "list");

  const charactersQuery = useDndCharacters(campaignId);
  const saveCharacter = useSaveDndCharacter(campaignId);
  const deleteCharacter = useDeleteDndCharacter();
  const npcsQuery = useDndNpcs(campaignId);
  const revealedNpcIds = useRevealedDndNpcIds(campaignId).data;
  const toggleNpcReveal = useToggleDndReveal("npc");
  const saveNpc = useSaveDndNpc(campaignId);
  const deleteNpc = useDeleteDndNpc();
  const membersQuery = useCampaignMembers(campaignId);

  // Compendium : nécessaire à tous pour calculer les fiches.
  const classesQuery = useDndClasses(campaignId);
  const speciesQuery = useDndSpecies(campaignId);
  const backgroundsQuery = useDndBackgrounds(campaignId);
  const spellsQuery = useDndSpells(campaignId);
  const equipmentQuery = useDndEquipment(campaignId);
  const featsQuery = useDndFeats(campaignId);

  const [openSection, setOpenSection] = useState<Section | null>("pj");
  const [selection, setSelection] = useState<Selection>(initialPjId ? { kind: "pj", id: initialPjId } : null);
  const [npcWizard, setNpcWizard] = useState<null | "new" | DndNpc>(null);
  const [pcWizard, setPcWizard] = useState<null | "new" | DndCharacter>(null);
  const [levelingUp, setLevelingUp] = useState<DndCharacter | null>(null);
  const [npcToDelete, setNpcToDelete] = useState<DndNpc | null>(null);
  const [pcToDelete, setPcToDelete] = useState<DndCharacter | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const characters = charactersQuery.data ?? [];
  // Joueurs : seulement les PNJ rencontrés (révélés par le MJ ou par un chapitre réalisé).
  const npcs = isMJ ? (npcsQuery.data ?? []) : (npcsQuery.data ?? []).filter((n) => !!revealedNpcIds?.has(n.id));
  const isNpcRevealed = (id: string) => !!revealedNpcIds?.has(id);
  const species = speciesQuery.data ?? [];
  const compendium: DndCharacterCompendium = {
    classes: classesQuery.data ?? [],
    species,
    backgrounds: backgroundsQuery.data ?? [],
    spells: spellsQuery.data ?? [],
    equipment: equipmentQuery.data ?? [],
  };
  const feats = featsQuery.data ?? [];
  const members = membersQuery.data ?? [];
  const players = members.filter((m) => m.role === "PLAYER").map((m) => ({ user_id: m.user_id, pseudo: m.pseudo }));
  const pseudoOf = (userId: string | null) => (userId ? (members.find((m) => m.user_id === userId)?.pseudo ?? null) : null);

  const selectedPc = selection?.kind === "pj" ? (characters.find((c) => c.id === selection.id) ?? null) : null;
  const selectedNpc = selection?.kind === "pnj" ? (npcs.find((n) => n.id === selection.id) ?? null) : null;
  const isOwnPc = (c: DndCharacter) => !!currentUserId && c.user_id === currentUserId;
  // Mobile : lecture seule, sauf le PJ du joueur (suivi en combat : PV, ressources…), même pour le MJ.
  const canEditPc = (c: DndCharacter) => (isMobile ? isOwnPc(c) : isMJ || isOwnPc(c));
  const canManageNpcs = isMJ && !isMobile;

  // Sous-classes de la classe du PJ affiché (ou en montée de niveau).
  const subclassClassId = (levelingUp ?? selectedPc)?.class_id ?? null;
  const subclassesQuery = useDndSubclasses(subclassClassId, campaignId);
  const subclasses = subclassesQuery.data ?? [];

  const contextFor = (c: DndCharacter): DndCharacterContext => ({
    cls: compendium.classes.find((x) => x.id === c.class_id) ?? null,
    subclass: subclasses.find((s) => s.id === c.subclass_id) ?? null,
    species: species.find((s) => s.id === c.species_id) ?? null,
    background: compendium.backgrounds.find((b) => b.id === c.background_id) ?? null,
    equipment: compendium.equipment,
  });

  const confirmDeleteNpc = async () => {
    if (!npcToDelete) return;
    try {
      await deleteNpc.mutateAsync(npcToDelete.id);
      if (selection?.id === npcToDelete.id) setSelection(null);
      setNpcToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const confirmDeletePc = async () => {
    if (!pcToDelete) return;
    try {
      await deleteCharacter.mutateAsync(pcToDelete.id);
      if (selection?.id === pcToDelete.id) setSelection(null);
      setPcToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const toggle = (section: Section) => setOpenSection((s) => (s === section ? null : section));
  // Un joueur peut avoir plusieurs PJ (ex. son premier personnage est mort).
  const canCreatePc = isMJ || !!currentUserId;

  const listButton = (id: string, kind: Section, label: string, meta?: ReactNode) => {
    const isSelected = selection?.kind === kind && selection.id === id;
    return (
      <button
        key={id}
        onClick={() => setSelection({ kind, id })}
        aria-current={isSelected ? "true" : undefined}
        className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-all text-[12px] font-light flex items-center gap-2 ${
          isSelected ? "bg-[#29206A]/60 text-white" : "hover:bg-white/5 text-white/60 hover:text-white"
        }`}
      >
        <div className={`w-1 h-1 shrink-0 rounded-full ${isSelected ? "bg-[#E3CCCD]" : "bg-[#E3CCCD]/30"}`} />
        <span className="wrap-break-word min-w-0 flex-1">{label}</span>
        {meta && <span className="text-[10px] text-white/35 shrink-0 flex items-center">{meta}</span>}
      </button>
    );
  };

  const sidebar = (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto py-2 px-3 scrollbar-thin scrollbar-thumb-white/5">
        <SectionHeader label={`Personnages joueurs${characters.length ? ` (${characters.length})` : ""}`} isOpen={openSection === "pj"} onToggle={() => toggle("pj")} />
        <SectionPanel open={openSection === "pj"}>
          <div className="mt-1 space-y-0.5 ml-2 border-l border-[#E3CCCD]/20 pl-2 mb-1">
            {charactersQuery.isLoading ? (
              <div className="flex items-center gap-2 py-1.5 px-2 text-white/40 text-[11px]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement...
              </div>
            ) : characters.length === 0 ? (
              <div className="text-[11px] text-white/30 italic py-1.5 px-2">Aucun PJ.</div>
            ) : (
              characters.map((c) => listButton(c.id, "pj", c.name, `niv. ${c.level}`))
            )}
          </div>
        </SectionPanel>

        <SectionHeader label={`PNJ${npcs.length ? ` (${npcs.length})` : ""}`} isOpen={openSection === "pnj"} onToggle={() => toggle("pnj")} />
        <SectionPanel open={openSection === "pnj"}>
          <div className="mt-1 space-y-0.5 ml-2 border-l border-[#E3CCCD]/20 pl-2 mb-1">
            {npcsQuery.isLoading ? (
              <div className="flex items-center gap-2 py-1.5 px-2 text-white/40 text-[11px]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement...
              </div>
            ) : npcs.length === 0 ? (
              <div className="text-[11px] text-white/30 italic py-1.5 px-2">{isMJ ? "Aucun PNJ." : "Aucun PNJ rencontré."}</div>
            ) : (
              npcs.map((npc) =>
                listButton(
                  npc.id,
                  "pnj",
                  npc.name,
                  isMJ ? isNpcRevealed(npc.id) ? <Eye className="w-3 h-3 text-emerald-400/70" /> : <EyeOff className="w-3 h-3 text-white/20" /> : undefined,
                ),
              )
            )}
          </div>
        </SectionPanel>
      </div>

      <div className="p-4 space-y-3 shrink-0 bg-black/10 border-t border-white/5">
        {canCreatePc && (
          <button
            onClick={() => {
              setOpenSection("pj");
              setPcWizard("new");
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border border-[#E3CCCD]/30 bg-[#29206A]/40 text-white hover:bg-white/10 text-[13px] transition-all shadow-lg"
          >
            <Plus className="w-4 h-4" /> {isMJ ? "Ajouter un PJ" : "Créer mon personnage"}
          </button>
        )}
        {isMJ && (
          <button
            onClick={() => {
              setOpenSection("pnj");
              setNpcWizard("new");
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

  const loadError = charactersQuery.error ?? npcsQuery.error;

  const detail = (
    <>
      {selectedPc ? (
        <DndCharacterSheetView
          key={selectedPc.id}
          character={selectedPc}
          ctx={contextFor(selectedPc)}
          spells={compendium.spells}
          feats={feats}
          playerName={pseudoOf(selectedPc.user_id)}
          canEdit={canEditPc(selectedPc)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen((f) => !f)}
          onEdit={isMobile ? undefined : () => setPcWizard(selectedPc)}
          onDelete={isMobile ? undefined : () => setPcToDelete(selectedPc)}
          onLevelUp={() => setLevelingUp(selectedPc)}
          mobile={isMobile}
        />
      ) : selectedNpc ? (
        <DndMonsterDetail
          key={selectedNpc.id}
          monster={selectedNpc}
          speciesName={npcSpeciesName(selectedNpc, species)}
          backstory={selectedNpc.backstory}
          isFullscreen={isFullscreen}
          readOnly={!canManageNpcs}
          onToggleFullscreen={() => setIsFullscreen((f) => !f)}
          onEdit={canManageNpcs ? () => setNpcWizard(selectedNpc) : undefined}
          onDelete={canManageNpcs ? () => setNpcToDelete(selectedNpc) : undefined}
          reveal={
            isMJ
              ? {
                  isRevealed: isNpcRevealed(selectedNpc.id),
                  onToggle: () => toggleNpcReveal.mutate({ campaignId, id: selectedNpc.id, isRevealed: isNpcRevealed(selectedNpc.id) }),
                }
              : undefined
          }
        />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <Users className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
          <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Personnages</h2>
          {loadError ? (
            <p className="text-[13px] text-red-300 max-w-sm">Impossible de charger les personnages : {loadError.message}</p>
          ) : (
            <p className="text-[13px] text-white/50 font-light max-w-sm">
              {characters.length || npcs.length ? "Sélectionnez un personnage dans la liste." : "Aucun personnage dans cette campagne."}
            </p>
          )}
          {canCreatePc && !isMobile && (
            <button
              type="button"
              onClick={() => setPcWizard("new")}
              className="mt-5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> {isMJ ? "Ajouter un PJ" : "Créer mon personnage"}
            </button>
          )}
        </div>
      )}
    </>
  );

  return (
    <>
      {isMobile ? (
        <div className="h-full min-h-0 flex flex-col relative">
          {/* Bouton retour flottant (vue détail) */}
          {mobileView === "detail" && (
            <button
              type="button"
              onClick={() => setMobileView("list")}
              className="fixed top-2 right-2 z-50 w-10 h-10 flex items-center justify-center rounded-full bg-[#29206A] border border-[#E3CCCD]/50 text-white shadow-[0_4px_20px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all hover:bg-[#3a2d8a] hover:scale-105"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="flex-1 min-h-0 overflow-hidden p-2">
            <div className="relative h-full rounded-xl border border-[#E3CCCD]/18 bg-[#1E1941]/35 backdrop-blur-xl overflow-hidden">
              <div className="absolute inset-1 border border-[#E3CCCD]/12 rounded-[10px] pointer-events-none" />
              {mobileView === "list" ? (
                // Mobile : lecture seule, pas de création (comme COF).
                <PersonnageSidebar
                  pjs={characters.map((c) => ({ id: c.id, name: c.name, image_url: c.image_url, stats: null }))}
                  pnjs={npcs.map((n) => ({ id: n.id, name: n.name, image_url: n.image_url, stats: null }))}
                  isLoading={charactersQuery.isLoading || npcsQuery.isLoading}
                  selectedId={selection?.id ?? null}
                  mobileSummary
                  defaultOpenSection={selection?.kind ?? "pj"}
                  onSelect={(id, type) => {
                    setSelection({ kind: type ?? "pj", id });
                    setMobileView("detail");
                  }}
                />
              ) : (
                <div className="h-full min-h-0 flex flex-col overflow-hidden">{detail}</div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <BookLayout spineTitle="Personnages" sidebar={sidebar} hideSidebar={isFullscreen}>
          {detail}
        </BookLayout>
      )}

      {pcWizard && (
        <DndCharacterWizard
          campaignId={campaignId}
          isMJ={isMJ}
          currentUserId={currentUserId}
          players={players}
          compendium={compendium}
          save={saveCharacter}
          initialData={pcWizard === "new" ? undefined : pcWizard}
          onSuccess={(id) => {
            setSelection({ kind: "pj", id });
            setMobileView("detail");
          }}
          onClose={() => setPcWizard(null)}
        />
      )}

      {levelingUp && (
        <DndLevelUpModal
          character={levelingUp}
          ctx={contextFor(levelingUp)}
          subclasses={subclasses}
          spells={compendium.spells}
          feats={feats}
          onClose={() => setLevelingUp(null)}
        />
      )}

      {npcWizard && (
        <DndMonsterWizard
          kind="npc"
          save={saveNpc}
          visibilityLabel="Cette campagne"
          speciesOptions={species}
          initialData={npcWizard === "new" ? undefined : npcWizard}
          onSuccess={(id) => {
            setSelection({ kind: "pnj", id });
            setMobileView("detail");
          }}
          onClose={() => setNpcWizard(null)}
        />
      )}

      {npcToDelete && (
        <DeleteConfirmModal
          name={npcToDelete.name}
          title="Supprimer ce PNJ ?"
          description={`« ${npcToDelete.name} » sera définitivement supprimé de la campagne.`}
          isDeleting={deleteNpc.isPending}
          onConfirm={confirmDeleteNpc}
          onCancel={() => setNpcToDelete(null)}
        />
      )}

      {pcToDelete && (
        <DeleteConfirmModal
          name={pcToDelete.name}
          title="Supprimer ce personnage ?"
          description={`« ${pcToDelete.name} » sera définitivement supprimé de la campagne.`}
          isDeleting={deleteCharacter.isPending}
          onConfirm={confirmDeletePc}
          onCancel={() => setPcToDelete(null)}
        />
      )}
    </>
  );
}
