import { useRef, useState } from "react";
import { Check, Grid3x3, Loader2, Map as MapIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { DeleteConfirmModal } from "@/components/compendium/cof/DeleteConfirmModal";
import {
  BATTLEMAP_ACCEPT,
  battlemapFileError,
  battlemapNameFromFile,
  useCampaignBattlemaps,
  type LibraryBattlemap,
} from "@/hooks/campaign/useCampaignBattlemaps";

interface BattlemapLibraryProps {
  campaignId: string;
  /** Mode sélection (lancement d'un combat) : un clic sur une carte la choisit. */
  onPick?: (map: LibraryBattlemap) => void;
  /** Image affichée dans le combat en cours, mise en évidence. */
  currentImageUrl?: string | null;
  compact?: boolean;
}

/**
 * Cartes de combat préparées pour la campagne : ajout de plusieurs images d'un coup
 * (bouton, glisser-déposer ou Ctrl+V), renommage et suppression.
 */
export function BattlemapLibrary({ campaignId, onPick, currentImageUrl, compact = false }: BattlemapLibraryProps) {
  const { data: maps = [], isLoading, error, addBattlemap, renameBattlemap, deleteBattlemap } = useCampaignBattlemaps(campaignId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingUploads, setPendingUploads] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [toDelete, setToDelete] = useState<LibraryBattlemap | null>(null);

  const uploadFiles = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return;
    setUploadError(null);
    setPendingUploads((n) => n + images.length);
    const errors: string[] = [];
    await Promise.all(images.map(async (file) => {
      try {
        const fileError = battlemapFileError(file);
        if (fileError) throw new Error(fileError);
        await addBattlemap.mutateAsync({ file, name: battlemapNameFromFile(file) });
      } catch (e: unknown) {
        errors.push(`${file.name} : ${e instanceof Error ? e.message : "envoi impossible"}`);
      } finally {
        setPendingUploads((n) => n - 1);
      }
    }));
    if (errors.length) setUploadError(errors.join("\n"));
  };

  return (
    <div
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setIsDragging(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); void uploadFiles([...e.dataTransfer.files]); }}
      onPaste={(e) => void uploadFiles([...e.clipboardData.files])}
      className={`rounded-xl transition-colors ${isDragging ? "bg-[#E3CCCD]/6 outline-1 outline-dashed outline-[#E3CCCD]/40" : ""}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={BATTLEMAP_ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => { void uploadFiles([...(e.target.files ?? [])]); e.target.value = ""; }}
      />

      {error ? (
        <p className="text-xs text-rose-300/80">Impossible de charger la bibliothèque : {error.message}</p>
      ) : (
        <div className={`grid gap-4 ${compact ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3 xl:grid-cols-4"}`}>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="group aspect-video rounded-lg border-2 border-dashed border-white/15 hover:border-[#E3CCCD]/40 bg-white/3 hover:bg-white/6 flex flex-col items-center justify-center gap-2 text-white/40 hover:text-[#E3CCCD] transition-colors"
          >
            {pendingUploads > 0 ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-[11px]">Envoi de {pendingUploads} carte{pendingUploads > 1 ? "s" : ""}…</span>
              </>
            ) : (
              <>
                <span className="w-8 h-8 rounded-full border border-current/40 flex items-center justify-center"><Plus className="w-4 h-4" /></span>
                <span className="font-serif italic text-[12px] text-center px-2">
                  {isDragging ? "Dépose les images ici" : "Ajouter des cartes"}
                </span>
              </>
            )}
          </button>

          {isLoading ? (
            <div className="aspect-video flex items-center justify-center"><Loader2 className="w-5 h-5 text-[#E3CCCD]/40 animate-spin" /></div>
          ) : maps.map((map) => (
            <BattlemapCard
              key={map.id}
              map={map}
              isCurrent={!!currentImageUrl && map.image_url === currentImageUrl}
              onPick={onPick}
              onRename={(name) => renameBattlemap.mutateAsync({ id: map.id, name })}
              onDelete={() => setToDelete(map)}
            />
          ))}
        </div>
      )}

      {uploadError && <p className="mt-3 text-[11px] text-rose-300/80 whitespace-pre-line">{uploadError}</p>}
      {!isLoading && !error && maps.length === 0 && pendingUploads === 0 && (
        <p className="mt-4 text-[12px] text-white/35 italic">
          Aucune carte pour l'instant. Ajoute tes battlemaps ici pour les retrouver au lancement d'un combat.
        </p>
      )}

      {toDelete && (
        <DeleteConfirmModal
          name={toDelete.name}
          isDeleting={deleteBattlemap.isPending}
          onConfirm={() => { void deleteBattlemap.mutateAsync(toDelete).finally(() => setToDelete(null)); }}
          onCancel={() => { if (!deleteBattlemap.isPending) setToDelete(null); }}
          title="Retirer cette carte de la bibliothèque ?"
          description="Un combat qui l'affiche déjà la garde."
        />
      )}
    </div>
  );
}

interface BattlemapCardProps {
  map: LibraryBattlemap;
  isCurrent: boolean;
  onPick?: (map: LibraryBattlemap) => void;
  onRename: (name: string) => Promise<void>;
  onDelete: () => void;
}

function BattlemapCard({ map, isCurrent, onPick, onRename, onDelete }: BattlemapCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(map.name);
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    const name = draft.trim();
    if (!name || name === map.name) { setIsEditing(false); setDraft(map.name); return; }
    setIsSaving(true);
    try {
      await onRename(name);
      setIsEditing(false);
    } catch {
      setDraft(map.name);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const thumbnail = (
    <>
      <img
        src={map.image_url}
        alt={map.name}
        loading="lazy"
        draggable={false}
        className="w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-[1.02] transition duration-300"
      />
      {map.grid?.enabled && (
        <span title="Grille enregistrée avec la carte" className="absolute top-1.5 left-1.5 p-1 rounded bg-black/60 text-white/70">
          <Grid3x3 className="w-3 h-3" />
        </span>
      )}
      {isCurrent && (
        <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/90 text-[9px] font-semibold uppercase tracking-wider text-black">
          <Check className="w-3 h-3" /> En cours
        </span>
      )}
    </>
  );

  return (
    <figure className="group/card min-w-0">
      {onPick ? (
        <button
          type="button"
          onClick={() => onPick(map)}
          title={`Utiliser « ${map.name} »`}
          className={`group relative block w-full aspect-video overflow-hidden rounded-lg bg-black/30 ring-1 transition focus:outline-none focus-visible:ring-[#E3CCCD]/60 ${isCurrent ? "ring-amber-300/70" : "ring-white/10 hover:ring-[#E3CCCD]/50"}`}
        >
          {thumbnail}
        </button>
      ) : (
        <div className={`group relative w-full aspect-video overflow-hidden rounded-lg bg-black/30 ring-1 ${isCurrent ? "ring-amber-300/70" : "ring-white/10"}`}>
          {thumbnail}
        </div>
      )}
      <figcaption className="mt-1.5 flex items-center gap-1 min-w-0">
        {isEditing ? (
          <input
            value={draft}
            maxLength={120}
            autoFocus
            disabled={isSaving}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => void save()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") void save();
              if (e.key === "Escape") { setDraft(map.name); setIsEditing(false); }
            }}
            className="flex-1 min-w-0 bg-transparent border-b border-[#E3CCCD]/40 text-[12px] text-white/90 outline-none"
          />
        ) : (
          <>
            <MapIcon className="w-3 h-3 shrink-0 text-white/30" />
            <span className="flex-1 min-w-0 truncate text-[12px] text-white/70" title={map.name}>{map.name}</span>
            <span className="flex items-center opacity-70 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/card:opacity-100 transition-opacity">
              <button type="button" onClick={() => { setDraft(map.name); setIsEditing(true); }} title="Renommer" className="p-1 text-white/45 hover:text-white">
                <Pencil className="w-3 h-3" />
              </button>
              <button type="button" onClick={onDelete} title="Retirer de la bibliothèque" className="p-1 text-white/45 hover:text-red-300">
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
