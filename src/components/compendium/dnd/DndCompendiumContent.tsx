import { useState } from "react";
import { BookOpen, Loader2 } from "lucide-react";
import type { DndCompendiumSection, DndSection } from "@/components/compendium/dnd/DndCompendiumSidebar";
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
import type { DndFeat } from "@/types/dnd/feats";
import type { DndBackground } from "@/types/dnd/backgrounds";
import { useDeleteDndEquipment, useDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import { DndEquipmentList } from "@/components/compendium/dnd/equipements/DndEquipmentList";
import { DndEquipmentWizard } from "@/components/compendium/dnd/equipements/DndEquipmentWizard";
import type { DndEquipment, DndEquipmentKind } from "@/types/dnd/equipment";

interface DndCompendiumContentProps {
  section: DndSection | null;
  campaignId?: string;
  readOnly?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Création demandée depuis le menu « Peupler… » de la barre latérale. */
  createSection?: DndCompendiumSection | null;
  onCreateClose?: () => void;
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
export function DndCompendiumContent({ section, createSection, ...rest }: DndCompendiumContentProps) {
  if (section === "sorts") return <DndSpellsSection {...rest} createRequested={createSection === "sorts"} />;
  if (section === "dons") return <DndFeatsSection {...rest} createRequested={createSection === "dons"} />;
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

function DndFeatsSection({ campaignId, readOnly, isFullscreen, onToggleFullscreen, createRequested, onCreateClose }: SectionProps) {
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

/** Résumé affiché sous « Sorts » dans la barre latérale (la liste complète est dans la zone principale). */
export function DndSpellsSidebarSummary({ campaignId }: { campaignId?: string }) {
  const { data, isLoading } = useDndSpells(campaignId);
  return <SidebarCount count={data?.length ?? 0} isLoading={isLoading} singular="sort" plural="sorts" empty="Aucun sort." />;
}

/** Résumé affiché sous « Dons » dans la barre latérale. */
export function DndFeatsSidebarSummary({ campaignId }: { campaignId?: string }) {
  const { data, isLoading } = useDndFeats(campaignId);
  return <SidebarCount count={data?.length ?? 0} isLoading={isLoading} singular="don" plural="dons" empty="Aucun don." />;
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
