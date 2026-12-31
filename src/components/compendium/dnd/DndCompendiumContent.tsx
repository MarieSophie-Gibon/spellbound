import { useState, type ReactNode } from "react";
import { BookOpen, Eye, EyeOff, Loader2, Plus, Skull, Users } from "lucide-react";
import { useRevealedDndMonsterIds, useToggleDndReveal, visibleDndMonsters } from "@/hooks/systems/dnd5e/personnage/useDndReveals";
import { SectionHeader, SectionPanel, type DndSection } from "@/components/compendium/dnd/DndCompendiumSidebar";
import { DndSpellList } from "@/components/compendium/dnd/sorts/DndSpellList";
import { DndSpellWizard } from "@/components/compendium/dnd/sorts/DndSpellWizard";
import { DndFeatList } from "@/components/compendium/dnd/dons/DndFeatList";
import { DndFeatWizard } from "@/components/compendium/dnd/dons/DndFeatWizard";
import { DeleteConfirmModal } from "@/components/compendium/cof/DeleteConfirmModal";
import { useDeleteDndSpell, useDndClassOptions, useDndSpells } from "@/hooks/systems/dnd5e/compendium/useDndSpells";
import { useDeleteDndFeat, useDndFeats } from "@/hooks/systems/dnd5e/compendium/useDndFeats";
import { useDeleteDndBackground, useDndBackgrounds } from "@/hooks/systems/dnd5e/compendium/useDndBackgrounds";
import { DndBackgroundList } from "@/components/compendium/dnd/historiques/DndBackgroundList";
import { DndBackgroundWizard } from "@/components/compendium/dnd/historiques/DndBackgroundWizard";
import type { DndSpell } from "@/types/dnd/spells";
import { groupFeatsByCategory, type DndFeat } from "@/types/dnd/feats";
import type { DndBackground } from "@/types/dnd/backgrounds";
import { useDeleteDndEquipment, useDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import { DndEquipmentList } from "@/components/compendium/dnd/equipements/DndEquipmentList";
import { DndEquipmentWizard } from "@/components/compendium/dnd/equipements/DndEquipmentWizard";
import type { DndEquipment, DndEquipmentKind } from "@/types/dnd/equipment";
import { useDeleteDndSpecies, useDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { DndSpeciesDetail } from "@/components/compendium/dnd/especes/DndSpeciesDetail";
import { DndSpeciesWizard } from "@/components/compendium/dnd/especes/DndSpeciesWizard";
import type { DndSpecies } from "@/types/dnd/species";
import {
  useDeleteDndClass,
  useDeleteDndSubclass,
  useDndClasses,
  useDndSubclasses,
} from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { DndClassDetail } from "@/components/compendium/dnd/classes/DndClassDetail";
import { DndClassWizard } from "@/components/compendium/dnd/classes/DndClassWizard";
import { DndSubclassWizard } from "@/components/compendium/dnd/classes/DndSubclassWizard";
import type { DndClass, DndSubclass } from "@/types/dnd/classes";
import { useDeleteDndMonster, useDndMonsters, useSaveDndMonster } from "@/hooks/systems/dnd5e/compendium/useDndMonsters";
import { DndMonsterDetail } from "@/components/bestiaire/dnd/DndMonsterDetail";
import { DndMonsterWizard } from "@/components/bestiaire/dnd/DndMonsterWizard";
import { groupMonstersByType, type DndMonster } from "@/types/dnd/monsters";

interface DndCompendiumContentProps {
  section: DndSection | null;
  campaignId?: string;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Création demandée depuis le menu « Peupler… » de la barre latérale. */
  createSection?: DndSection | null;
  onCreateClose?: () => void;
  /** Espèce affichée (choisie dans la barre latérale). */
  selectedSpeciesId?: string | null;
  onSelectSpecies?: (id: string | null) => void;
  /** Classe affichée (choisie dans la barre latérale). */
  selectedClassId?: string | null;
  onSelectClass?: (id: string | null) => void;
  /** Don choisi dans la barre latérale (nouvel objet à chaque clic). */
  featSelection?: { id: string } | null;
  /** Monstre affiché (choisi dans la barre latérale du bestiaire). */
  selectedMonsterId?: string | null;
  onSelectMonster?: (id: string | null) => void;
  /** Joueur dans une campagne : seuls les monstres du bestiaire général sont visibles. */
  hideCampaignMonsters?: boolean;
}

/** Props communes aux sections de la zone principale. */
interface SectionProps {
  campaignId?: string;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Vrai quand la barre latérale demande d'ouvrir le wizard de création de cette section. */
  createRequested: boolean;
  onCreateClose?: () => void;
}

/** Wizard ouvert : `null` = fermé, `"new"` = création, sinon l'élément à modifier. */
type WizardState<T> = null | "new" | T;

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Zone principale du compendium D&D 5e, selon la section ouverte dans la barre latérale. */
export function DndCompendiumContent({
  section,
  createSection,
  selectedSpeciesId,
  onSelectSpecies,
  selectedClassId,
  onSelectClass,
  featSelection,
  selectedMonsterId,
  onSelectMonster,
  hideCampaignMonsters,
  ...rest
}: DndCompendiumContentProps) {
  if (section === "bestiaire") {
    return (
      <DndMonstersSection
        {...rest}
        createRequested={createSection === "bestiaire"}
        selectedId={selectedMonsterId}
        onSelect={onSelectMonster}
        hideCampaignMonsters={hideCampaignMonsters}
      />
    );
  }
  if (section === "classes") {
    return <DndClassesSection {...rest} createRequested={createSection === "classes"} selectedId={selectedClassId} onSelect={onSelectClass} />;
  }
  if (section === "especes") {
    return <DndSpeciesSection {...rest} createRequested={createSection === "especes"} selectedId={selectedSpeciesId} onSelect={onSelectSpecies} />;
  }
  if (section === "sorts") return <DndSpellsSection {...rest} createRequested={createSection === "sorts"} />;
  if (section === "dons") return <DndFeatsSection {...rest} createRequested={createSection === "dons"} selection={featSelection} />;
  if (section === "historiques") return <DndBackgroundsSection {...rest} createRequested={createSection === "historiques"} />;
  if (section === "equipements") return <DndEquipmentSection {...rest} createRequested={createSection === "equipements"} />;

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
      <BookOpen className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
      <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Compendium</h2>
      <p className="text-[13px] text-white/50 font-light max-w-sm">Sélectionnez une catégorie.</p>
    </div>
  );
}

// ── Bestiaire ──────────────────────────────────────────────────────────

/**
 * Bestiaire d'une campagne : le MJ voit tout et révèle les monstres de la campagne aux joueurs ;
 * un joueur voit le bestiaire général et les monstres rencontrés (comme en COF).
 */
function useCampaignBestiary(campaignId: string | undefined, hideCampaignMonsters: boolean | undefined) {
  const monstersQuery = useDndMonsters(campaignId);
  const revealedQuery = useRevealedDndMonsterIds(campaignId);
  const revealedIds = revealedQuery.data;
  const monsters = visibleDndMonsters(monstersQuery.data, hideCampaignMonsters, revealedIds);
  // MJ dans une campagne : peut révéler les monstres propres à la campagne.
  const canReveal = !!campaignId && !hideCampaignMonsters;
  const isRevealable = (m: DndMonster) => canReveal && m.campaign_id !== null;
  return {
    monstersQuery,
    monsters,
    isLoading: monstersQuery.isLoading || (!!hideCampaignMonsters && revealedQuery.isLoading),
    isRevealed: (m: DndMonster) => !!revealedIds?.has(m.id),
    isRevealable,
  };
}

/** Pastille « révélé / caché » d'un monstre de campagne, pour le MJ. */
function revealMark(isRevealed: boolean): ReactNode {
  return isRevealed ? <Eye className="w-3 h-3 shrink-0 text-emerald-400/70" /> : <EyeOff className="w-3 h-3 shrink-0 text-white/20" />;
}

function DndMonstersSection({
  campaignId,
  readOnly,
  isFullscreen,
  onToggleFullscreen,
  createRequested,
  onCreateClose,
  selectedId,
  onSelect,
  hideCampaignMonsters,
}: SectionProps & { selectedId?: string | null; onSelect?: (id: string | null) => void; hideCampaignMonsters?: boolean }) {
  const { monstersQuery, monsters, isLoading, isRevealed, isRevealable } = useCampaignBestiary(campaignId, hideCampaignMonsters);
  const toggleReveal = useToggleDndReveal("monster");
  const deleteMonster = useDeleteDndMonster();
  const saveMonster = useSaveDndMonster(campaignId);
  const [wizard, setWizard] = useState<WizardState<DndMonster>>(null);
  const [toDelete, setToDelete] = useState<DndMonster | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };
  const selected = monsters.find((m) => m.id === selectedId) ?? null;

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMonster.mutateAsync(toDelete.id);
      if (toDelete.id === selectedId) onSelect?.(null);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      {selected ? (
        <DndMonsterDetail
          key={selected.id}
          monster={selected}
          isFullscreen={isFullscreen}
          readOnly={readOnly}
          onToggleFullscreen={onToggleFullscreen}
          onEdit={readOnly ? undefined : () => setWizard(selected)}
          onDelete={readOnly ? undefined : () => setToDelete(selected)}
          reveal={
            campaignId && isRevealable(selected)
              ? { isRevealed: isRevealed(selected), onToggle: () => toggleReveal.mutate({ campaignId, id: selected.id, isRevealed: isRevealed(selected) }) }
              : undefined
          }
        />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <Skull className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
          <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Bestiaire</h2>
          {isLoading ? (
            <p className="flex items-center gap-2 text-[13px] text-white/50 font-light">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement des créatures…
            </p>
          ) : monstersQuery.error ? (
            <p className="text-[13px] text-red-300 max-w-sm">Impossible de charger les créatures : {monstersQuery.error.message}</p>
          ) : (
            <p className="text-[13px] text-white/50 font-light max-w-sm">
              {monsters.length ? "Sélectionnez une créature dans la liste." : "Aucune créature dans le bestiaire."}
            </p>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => setWizard("new")}
              className="mt-5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Ajouter une Créature
            </button>
          )}
        </div>
      )}

      {openWizard && (
        <DndMonsterWizard
          save={saveMonster}
          visibilityLabel={(openWizard === "new" ? campaignId : openWizard.campaign_id) ? "Cette campagne uniquement" : "Bestiaire général"}
          initialData={openWizard === "new" ? undefined : openWizard}
          onSuccess={(id) => onSelect?.(id)}
          onClose={closeWizard}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer cette créature ?"
          description={`« ${toDelete.name} » sera définitivement supprimée du bestiaire.`}
          isDeleting={deleteMonster.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

// ── Classes ────────────────────────────────────────────────────────────

/** Wizard de sous-classe ouvert : création ou modification. */
type SubclassWizardState = null | "new" | DndSubclass;

function DndClassesSection({
  campaignId,
  readOnly,
  isFullscreen,
  onToggleFullscreen,
  createRequested,
  onCreateClose,
  selectedId,
  onSelect,
}: SectionProps & { selectedId?: string | null; onSelect?: (id: string | null) => void }) {
  const classesQuery = useDndClasses(campaignId);
  // Sorts accordés par les aptitudes, équipements de départ.
  const spellsQuery = useDndSpells(campaignId);
  const equipmentQuery = useDndEquipment(campaignId);
  const deleteClass = useDeleteDndClass();
  const deleteSubclass = useDeleteDndSubclass();
  const [wizard, setWizard] = useState<WizardState<DndClass>>(null);
  const [toDelete, setToDelete] = useState<DndClass | null>(null);
  const [subclassWizard, setSubclassWizard] = useState<SubclassWizardState>(null);
  const [subclassToDelete, setSubclassToDelete] = useState<DndSubclass | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };
  const classes = classesQuery.data ?? [];
  const selected = classes.find((c) => c.id === selectedId) ?? null;
  const subclassesQuery = useDndSubclasses(selected?.id ?? null, campaignId);
  const equipment = equipmentQuery.data ?? [];
  const equipmentNames = new Map(equipment.map((e) => [e.id, e.name]));

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteClass.mutateAsync(toDelete.id);
      if (toDelete.id === selectedId) onSelect?.(null);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  const confirmDeleteSubclass = async () => {
    if (!subclassToDelete) return;
    try {
      await deleteSubclass.mutateAsync(subclassToDelete.id);
      setSubclassToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      {selected ? (
        <DndClassDetail
          key={selected.id}
          cls={selected}
          spells={spellsQuery.data}
          equipmentNames={equipmentNames}
          classNames={new Map(classes.map((c) => [c.id, c.name]))}
          subclasses={subclassesQuery.data}
          subclassesLoading={subclassesQuery.isLoading}
          isFullscreen={isFullscreen}
          readOnly={readOnly}
          onToggleFullscreen={onToggleFullscreen}
          onEdit={readOnly ? undefined : () => setWizard(selected)}
          onDelete={readOnly ? undefined : () => setToDelete(selected)}
          onAddSubclass={readOnly ? undefined : () => setSubclassWizard("new")}
          onEditSubclass={readOnly ? undefined : setSubclassWizard}
          onDeleteSubclass={readOnly ? undefined : setSubclassToDelete}
        />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <BookOpen className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
          <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Classes</h2>
          {classesQuery.isLoading ? (
            <p className="flex items-center gap-2 text-[13px] text-white/50 font-light">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement des classes…
            </p>
          ) : classesQuery.error ? (
            <p className="text-[13px] text-red-300 max-w-sm">Impossible de charger les classes : {classesQuery.error.message}</p>
          ) : (
            <p className="text-[13px] text-white/50 font-light max-w-sm">
              {classes.length ? "Sélectionnez une classe dans la liste." : "Aucune classe dans le compendium."}
            </p>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => setWizard("new")}
              className="mt-5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Ajouter une Classe
            </button>
          )}
        </div>
      )}

      {openWizard && (
        <DndClassWizard
          campaignId={campaignId}
          initialData={openWizard === "new" ? undefined : openWizard}
          onSuccess={(id) => onSelect?.(id)}
          spellOptions={spellsQuery.data ?? []}
          equipment={equipment}
          onClose={closeWizard}
        />
      )}

      {subclassWizard && selected && (
        <DndSubclassWizard
          parentClass={selected}
          classes={classes}
          campaignId={campaignId}
          initialData={subclassWizard === "new" ? undefined : subclassWizard}
          spellOptions={spellsQuery.data ?? []}
          onClose={() => setSubclassWizard(null)}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer cette classe ?"
          description={`« ${toDelete.name} » sera définitivement supprimée du compendium, avec ses sous-classes.`}
          isDeleting={deleteClass.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}

      {subclassToDelete && (
        <DeleteConfirmModal
          name={subclassToDelete.name}
          title="Supprimer cette sous-classe ?"
          description={`« ${subclassToDelete.name} » sera définitivement supprimée du compendium.`}
          isDeleting={deleteSubclass.isPending}
          onConfirm={confirmDeleteSubclass}
          onCancel={() => setSubclassToDelete(null)}
        />
      )}
    </>
  );
}

// ── Espèces ────────────────────────────────────────────────────────────

function DndSpeciesSection({
  campaignId,
  readOnly,
  isFullscreen,
  onToggleFullscreen,
  createRequested,
  onCreateClose,
  selectedId,
  onSelect,
}: SectionProps & { selectedId?: string | null; onSelect?: (id: string | null) => void }) {
  const speciesQuery = useDndSpecies(campaignId);
  // Sorts accordés par les traits spéciaux (affichage et choix dans le wizard).
  const spellsQuery = useDndSpells(campaignId);
  const deleteSpecies = useDeleteDndSpecies();
  const [wizard, setWizard] = useState<WizardState<DndSpecies>>(null);
  const [toDelete, setToDelete] = useState<DndSpecies | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };
  const species = speciesQuery.data ?? [];
  const selected = species.find((s) => s.id === selectedId) ?? null;

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteSpecies.mutateAsync(toDelete.id);
      if (toDelete.id === selectedId) onSelect?.(null);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      {selected ? (
        <DndSpeciesDetail
          species={selected}
          spells={spellsQuery.data}
          isFullscreen={isFullscreen}
          readOnly={readOnly}
          onToggleFullscreen={onToggleFullscreen}
          onEdit={readOnly ? undefined : () => setWizard(selected)}
          onDelete={readOnly ? undefined : () => setToDelete(selected)}
        />
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
          <Users className="w-16 h-16 text-[#E3CCCD]/20 mb-6" />
          <h2 className="font-serif text-2xl text-white tracking-widest uppercase mb-3 leading-none">Espèces</h2>
          {speciesQuery.isLoading ? (
            <p className="flex items-center gap-2 text-[13px] text-white/50 font-light">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement des espèces…
            </p>
          ) : speciesQuery.error ? (
            <p className="text-[13px] text-red-300 max-w-sm">Impossible de charger les espèces : {speciesQuery.error.message}</p>
          ) : (
            <p className="text-[13px] text-white/50 font-light max-w-sm">
              {species.length ? "Sélectionnez une espèce dans la liste." : "Aucune espèce dans le compendium."}
            </p>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => setWizard("new")}
              className="mt-5 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/30 bg-[#29206A]/40 text-[12px] text-white hover:bg-white/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Ajouter une Espèce
            </button>
          )}
        </div>
      )}

      {openWizard && (
        <DndSpeciesWizard
          campaignId={campaignId}
          initialData={openWizard === "new" ? undefined : openWizard}
          onSuccess={(id) => onSelect?.(id)}
          spellOptions={spellsQuery.data ?? []}
          onClose={closeWizard}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer cette espèce ?"
          description={`« ${toDelete.name} » sera définitivement supprimée du compendium.`}
          isDeleting={deleteSpecies.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

// ── Sorts ──────────────────────────────────────────────────────────────

function DndSpellsSection({ campaignId, readOnly, isFullscreen, onToggleFullscreen, createRequested, onCreateClose }: SectionProps) {
  const spellsQuery = useDndSpells(campaignId);
  const classesQuery = useDndClassOptions(campaignId);
  const deleteSpell = useDeleteDndSpell();
  const [wizard, setWizard] = useState<WizardState<DndSpell>>(null);
  const [toDelete, setToDelete] = useState<DndSpell | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteSpell.mutateAsync(toDelete.id);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      <DndSpellList
        spells={spellsQuery.data ?? []}
        classOptions={classesQuery.data ?? []}
        isLoading={spellsQuery.isLoading}
        error={spellsQuery.error ? `Impossible de charger les sorts : ${spellsQuery.error.message}` : null}
        readOnly={readOnly}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onCreate={readOnly ? undefined : () => setWizard("new")}
        onEdit={readOnly ? undefined : (spell) => setWizard(spell)}
        onDelete={readOnly ? undefined : (spell) => setToDelete(spell)}
      />

      {openWizard && (
        <DndSpellWizard
          campaignId={campaignId}
          classOptions={classesQuery.data ?? []}
          initialData={openWizard === "new" ? undefined : openWizard}
          onClose={closeWizard}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer ce sort ?"
          description={`« ${toDelete.name} » sera définitivement supprimé du compendium.`}
          isDeleting={deleteSpell.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

// ── Dons ───────────────────────────────────────────────────────────────

function DndFeatsSection({
  campaignId,
  readOnly,
  isFullscreen,
  onToggleFullscreen,
  createRequested,
  onCreateClose,
  selection,
}: SectionProps & { selection?: { id: string } | null }) {
  const featsQuery = useDndFeats(campaignId);
  const deleteFeat = useDeleteDndFeat();
  const [wizard, setWizard] = useState<WizardState<DndFeat>>(null);
  const [toDelete, setToDelete] = useState<DndFeat | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteFeat.mutateAsync(toDelete.id);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      <DndFeatList
        feats={featsQuery.data ?? []}
        isLoading={featsQuery.isLoading}
        error={featsQuery.error ? `Impossible de charger les dons : ${featsQuery.error.message}` : null}
        readOnly={readOnly}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onCreate={readOnly ? undefined : () => setWizard("new")}
        onEdit={readOnly ? undefined : (feat) => setWizard(feat)}
        onDelete={readOnly ? undefined : (feat) => setToDelete(feat)}
        selection={selection}
      />

      {openWizard && (
        <DndFeatWizard campaignId={campaignId} initialData={openWizard === "new" ? undefined : openWizard} onClose={closeWizard} />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer ce don ?"
          description={`« ${toDelete.name} » sera définitivement supprimé du compendium.`}
          isDeleting={deleteFeat.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

// ── Historiques ────────────────────────────────────────────────────────

function DndBackgroundsSection({ campaignId, readOnly, isFullscreen, onToggleFullscreen, createRequested, onCreateClose }: SectionProps) {
  const backgroundsQuery = useDndBackgrounds(campaignId);
  const featsQuery = useDndFeats(campaignId);
  const deleteBackground = useDeleteDndBackground();
  const [wizard, setWizard] = useState<WizardState<DndBackground>>(null);
  const [toDelete, setToDelete] = useState<DndBackground | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };
  const originFeats = (featsQuery.data ?? []).filter((f) => f.category === "origine").map((f) => ({ id: f.id, name: f.name }));

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteBackground.mutateAsync(toDelete.id);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      <DndBackgroundList
        backgrounds={backgroundsQuery.data ?? []}
        isLoading={backgroundsQuery.isLoading}
        error={backgroundsQuery.error ? `Impossible de charger les historiques : ${backgroundsQuery.error.message}` : null}
        readOnly={readOnly}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onCreate={readOnly ? undefined : () => setWizard("new")}
        onEdit={readOnly ? undefined : (background) => setWizard(background)}
        onDelete={readOnly ? undefined : (background) => setToDelete(background)}
      />

      {openWizard && (
        <DndBackgroundWizard
          campaignId={campaignId}
          originFeats={originFeats}
          initialData={openWizard === "new" ? undefined : openWizard}
          onClose={closeWizard}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer cet historique ?"
          description={`« ${toDelete.name} » sera définitivement supprimé du compendium.`}
          isDeleting={deleteBackground.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

// ── Équipements ────────────────────────────────────────────────────────

function DndEquipmentSection({ campaignId, readOnly, isFullscreen, onToggleFullscreen, createRequested, onCreateClose }: SectionProps) {
  const equipmentQuery = useDndEquipment(campaignId);
  const deleteEquipment = useDeleteDndEquipment();
  // Onglet affiché : c'est aussi le type proposé à la création.
  const [kind, setKind] = useState<DndEquipmentKind>("arme");
  const [wizard, setWizard] = useState<WizardState<DndEquipment>>(null);
  const [toDelete, setToDelete] = useState<DndEquipment | null>(null);
  const openWizard = wizard ?? (createRequested && !readOnly ? "new" : null);
  const closeWizard = () => {
    setWizard(null);
    onCreateClose?.();
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteEquipment.mutateAsync(toDelete.id);
      setToDelete(null);
    } catch (err) {
      alert("Erreur lors de la suppression : " + errorMessage(err));
    }
  };

  return (
    <>
      <DndEquipmentList
        items={equipmentQuery.data ?? []}
        kind={kind}
        onKindChange={setKind}
        isLoading={equipmentQuery.isLoading}
        error={equipmentQuery.error ? `Impossible de charger les équipements : ${equipmentQuery.error.message}` : null}
        readOnly={readOnly}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
        onCreate={readOnly ? undefined : () => setWizard("new")}
        onEdit={readOnly ? undefined : (item) => setWizard(item)}
        onDelete={readOnly ? undefined : (item) => setToDelete(item)}
      />

      {openWizard && (
        <DndEquipmentWizard
          campaignId={campaignId}
          defaultKind={kind}
          initialData={openWizard === "new" ? undefined : openWizard}
          // Affiche l'onglet du type enregistré (il a pu être changé dans le wizard).
          onSuccess={(_, savedKind) => setKind(savedKind)}
          onClose={closeWizard}
        />
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          title="Supprimer cet équipement ?"
          description={`« ${toDelete.name} » sera définitivement supprimé du compendium.`}
          isDeleting={deleteEquipment.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

// ── Résumés de la barre latérale ───────────────────────────────────────

function SidebarCount({ count, isLoading, singular, plural, empty }: { count: number; isLoading: boolean; singular: string; plural: string; empty: string }) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-1.5 px-2 text-white/40 text-[11px]">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement...
      </div>
    );
  }
  return (
    <div className="text-[11px] text-white/45 py-1.5 px-2">
      {count === 0 ? <span className="italic text-white/30">{empty}</span> : `${count} ${count > 1 ? plural : singular} · liste et filtres à droite`}
    </div>
  );
}

interface SidebarListProps {
  campaignId?: string;
  selectedId?: string | null;
  onSelect: (id: string) => void;
}

/** Éléments listés sous leur catégorie dans la barre latérale (comme les peuples COF). */
function SidebarItemList({
  items,
  isLoading,
  selectedId,
  onSelect,
  empty,
}: {
  /** `trailing` : pastille affichée après le nom (ex. monstre révélé). */
  items: { id: string; name: string; trailing?: ReactNode }[] | undefined;
  isLoading: boolean;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  empty: string;
}) {
  if (isLoading || !items?.length) return <SidebarCount count={0} isLoading={isLoading} singular="" plural="" empty={empty} />;
  return (
    <>
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <button
            key={item.id}
            onClick={() => onSelect(item.id)}
            aria-current={isSelected ? "true" : undefined}
            className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-all text-[12px] font-light flex items-center gap-2 ${
              isSelected ? "bg-[#29206A]/60 text-white" : "hover:bg-white/5 text-white/60 hover:text-white"
            }`}
          >
            <div className={`w-1 h-1 shrink-0 rounded-full ${isSelected ? "bg-[#E3CCCD]" : "bg-[#E3CCCD]/30"}`} />
            <span className="wrap-break-word min-w-0 flex-1">{item.name}</span>
            {item.trailing}
          </button>
        );
      })}
    </>
  );
}

/** Liste des espèces sous « Espèces » dans la barre latérale. */
export function DndSpeciesSidebarList({ campaignId, ...rest }: SidebarListProps) {
  const { data, isLoading } = useDndSpecies(campaignId);
  return <SidebarItemList items={data} isLoading={isLoading} empty="Aucune espèce." {...rest} />;
}

interface SidebarGroup {
  key: string;
  label: string;
  items: { id: string; name: string; trailing?: ReactNode }[];
}

/**
 * Éléments rangés dans des catégories repliables. Une catégorie ouverte à la fois ;
 * celle de l'élément affiché s'ouvre d'elle-même.
 */
function SidebarGroupedList({
  groups,
  isLoading,
  selectedId,
  onSelect,
  empty,
}: {
  groups: SidebarGroup[];
  isLoading: boolean;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  empty: string;
}) {
  const selectedKey = groups.find((g) => g.items.some((item) => item.id === selectedId))?.key ?? null;
  // undefined = pas encore de choix de l'utilisateur : on suit l'élément affiché, sinon la première catégorie.
  const [openKey, setOpenKey] = useState<string | null | undefined>(undefined);
  const [followedSelection, setFollowedSelection] = useState(selectedKey);
  if (selectedKey !== followedSelection) {
    // Nouvel élément affiché (ex. après une création) : on ouvre sa catégorie.
    setFollowedSelection(selectedKey);
    if (selectedKey) setOpenKey(selectedKey);
  }
  const currentOpen = openKey === undefined ? (selectedKey ?? groups[0]?.key ?? null) : openKey;

  if (isLoading || groups.length === 0) return <SidebarItemList items={[]} isLoading={isLoading} empty={empty} onSelect={onSelect} />;
  return (
    <>
      {groups.map((group) => {
        const isOpen = currentOpen === group.key;
        return (
          <div key={group.key}>
            <SectionHeader
              label={`${group.label} (${group.items.length})`}
              isOpen={isOpen}
              onToggle={() => setOpenKey(isOpen ? null : group.key)}
            />
            <SectionPanel open={isOpen}>
              <div className="mt-1 space-y-0.5 ml-2 border-l border-[#E3CCCD]/20 pl-2 mb-1">
                <SidebarItemList items={group.items} isLoading={false} empty="" selectedId={selectedId} onSelect={onSelect} />
              </div>
            </SectionPanel>
          </div>
        );
      })}
    </>
  );
}

/** Barre latérale du bestiaire : une catégorie par type de créature (seuls les types qui ont des monstres). */
export function DndMonstersSidebarList({ campaignId, hideCampaignMonsters, ...rest }: SidebarListProps & { hideCampaignMonsters?: boolean }) {
  const { monsters, isLoading, isRevealed, isRevealable } = useCampaignBestiary(campaignId, hideCampaignMonsters);
  const groups = groupMonstersByType(monsters).map((group) => ({
    key: group.type,
    label: group.label,
    items: group.monsters.map((m) => ({ id: m.id, name: m.name, trailing: isRevealable(m) ? revealMark(isRevealed(m)) : undefined })),
  }));
  return <SidebarGroupedList groups={groups} isLoading={isLoading} empty="Aucune créature." {...rest} />;
}

/** Liste des classes sous « Classes » dans la barre latérale. */
export function DndClassesSidebarList({ campaignId, ...rest }: SidebarListProps) {
  const { data, isLoading } = useDndClasses(campaignId);
  return <SidebarItemList items={data} isLoading={isLoading} empty="Aucune classe." {...rest} />;
}

/** Résumé affiché sous « Sorts » dans la barre latérale (la liste complète est dans la zone principale). */
export function DndSpellsSidebarSummary({ campaignId }: { campaignId?: string }) {
  const { data, isLoading } = useDndSpells(campaignId);
  return <SidebarCount count={data?.length ?? 0} isLoading={isLoading} singular="sort" plural="sorts" empty="Aucun sort." />;
}

/** Dons sous « Dons » dans la barre latérale : une catégorie par type de don (origine, général…). */
export function DndFeatsSidebarList({ campaignId, ...rest }: SidebarListProps) {
  const { data, isLoading } = useDndFeats(campaignId);
  const groups = groupFeatsByCategory(data ?? []).map(({ category, label, feats }) => ({ key: category, label, items: feats }));
  return <SidebarGroupedList groups={groups} isLoading={isLoading} empty="Aucun don." {...rest} />;
}

/** Résumé affiché sous « Historiques » dans la barre latérale. */
export function DndBackgroundsSidebarSummary({ campaignId }: { campaignId?: string }) {
  const { data, isLoading } = useDndBackgrounds(campaignId);
  return <SidebarCount count={data?.length ?? 0} isLoading={isLoading} singular="historique" plural="historiques" empty="Aucun historique." />;
}

/** Résumé affiché sous « Équipements » dans la barre latérale. */
export function DndEquipmentSidebarSummary({ campaignId }: { campaignId?: string }) {
  const { data, isLoading } = useDndEquipment(campaignId);
  return <SidebarCount count={data?.length ?? 0} isLoading={isLoading} singular="équipement" plural="équipements" empty="Aucun équipement." />;
}
