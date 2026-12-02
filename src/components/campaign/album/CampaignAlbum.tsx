import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { DeleteConfirmModal } from "@/components/compendium/cof/DeleteConfirmModal";
import {
  ALBUM_ACCEPT,
  albumFileError,
  useCampaignAlbum,
  type AlbumPhoto,
} from "@/hooks/campaign/useCampaignAlbum";

interface CampaignAlbumProps {
  campaignId: string;
  isMJ: boolean;
  /** Version mobile : galerie sur deux colonnes. */
  compact?: boolean;
  /** Retour vers le dashboard de campagne. */
  onBack?: () => void;
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

const Diamond = ({ className = "" }: { className?: string }) => (
  <span className={`inline-block w-1 h-1 rotate-45 bg-[#E3CCCD]/60 shrink-0 ${className}`} />
);

/**
 * Album partagé de la campagne, dans le dashboard : un lien discret pour
 * ajouter une image (description facultative), puis les images en format libre.
 */
export function CampaignAlbum({ campaignId, isMJ, compact = false, onBack }: CampaignAlbumProps) {
  const currentUserId = useAuthStore((s) => s.session?.user?.id);
  const { data, isLoading, error, addPhoto, updateDescription, deletePhoto } = useCampaignAlbum(campaignId);
  const photos = useMemo(() => data?.photos ?? [], [data]);
  const [openPhotoId, setOpenPhotoId] = useState<string | null>(null);
  const openIndex = openPhotoId ? photos.findIndex((p) => p.id === openPhotoId) : -1;
  const openPhoto = openIndex >= 0 ? photos[openIndex] : null;

  return (
    <section className={compact ? "space-y-4" : "space-y-6"}>
      {/* Titre : filet fin et losanges, comme les ornements des bannières */}
      <div className="space-y-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-[11px] text-white/40 hover:text-[#E3CCCD] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Campagne
          </button>
        )}
        <div className="flex items-center gap-3">
          <h1 className={`font-serif tracking-wide text-[#E3CCCD]/90 ${compact ? "text-xl" : "text-2xl"}`}>Album</h1>
          <Diamond />
          <div className="flex-1 h-px bg-linear-to-r from-[#E3CCCD]/25 to-transparent" />
          {photos.length > 0 && (
            <span className="text-[10px] uppercase tracking-[0.18em] text-white/30">
              {photos.length} image{photos.length > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      <AlbumComposer compact={compact} onSubmit={(input) => addPhoto.mutateAsync(input)} />

      {isLoading ? (
        <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 text-[#E3CCCD]/40 animate-spin" /></div>
      ) : error ? (
        <p className="text-xs text-rose-300/80">Impossible de charger l'album : {error.message}</p>
      ) : photos.length > 0 ? (
        <div className={compact ? "columns-2 gap-3" : "columns-2 md:columns-3 xl:columns-4 gap-5"}>
          {photos.map((photo) => (
            <figure key={photo.id} className={`break-inside-avoid ${compact ? "mb-4" : "mb-6"}`}>
              <button
                type="button"
                onClick={() => setOpenPhotoId(photo.id)}
                className="group block w-full overflow-hidden rounded-md shadow-[0_8px_24px_rgba(7,5,20,0.35)] ring-1 ring-white/5 focus:outline-none focus-visible:ring-[#E3CCCD]/50"
              >
                <img
                  src={photo.image_url}
                  alt={photo.description ?? ""}
                  loading="lazy"
                  className="w-full h-auto block opacity-90 group-hover:opacity-100 group-hover:scale-[1.015] transition duration-500"
                />
              </button>
              {photo.description && (
                <figcaption className={`mt-2 px-0.5 font-serif italic text-white/55 leading-snug whitespace-pre-line ${compact ? "text-[11px] line-clamp-2" : "text-[12px] line-clamp-3"}`}>
                  {photo.description}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      ) : null}

      {openPhoto && (
        <AlbumPhotoModal
          photo={openPhoto}
          author={openPhoto.uploaded_by ? data?.pseudos[openPhoto.uploaded_by] ?? "Aventurier" : "Ancien membre"}
          canManage={isMJ || (!!currentUserId && openPhoto.uploaded_by === currentUserId)}
          isDeleting={deletePhoto.isPending}
          onSaveDescription={(description) => updateDescription.mutateAsync({ id: openPhoto.id, description })}
          onDelete={async () => {
            const neighbour = photos[openIndex + 1] ?? photos[openIndex - 1] ?? null;
            await deletePhoto.mutateAsync(openPhoto);
            setOpenPhotoId(neighbour?.id ?? null);
          }}
          onClose={() => setOpenPhotoId(null)}
          position={{ index: openIndex, total: photos.length }}
          onPrev={openIndex > 0 ? () => setOpenPhotoId(photos[openIndex - 1].id) : undefined}
          onNext={openIndex < photos.length - 1 ? () => setOpenPhotoId(photos[openIndex + 1].id) : undefined}
        />
      )}
    </section>
  );
}

/**
 * Ajout : un simple lien tant qu'aucune image n'est choisie ; ensuite l'aperçu
 * et une ligne de description. Glisser-déposer et coller (Ctrl+V) marchent aussi.
 */
function AlbumComposer({ onSubmit, compact = false }: { onSubmit: (input: { file: File; description: string }) => Promise<void>; compact?: boolean }) {
  const compactRows = compact ? 2 : 1;
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (next: File | null | undefined) => {
    if (!next) return;
    const fileError = albumFileError(next);
    setError(fileError);
    if (!fileError) setFile(next);
  };

  const reset = () => {
    setFile(null);
    setDescription("");
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const submit = async () => {
    if (!file || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      await onSubmit({ file, description });
      reset();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "L'envoi a échoué.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); pick(e.dataTransfer.files?.[0]); }}
      onPaste={(e) => pick([...e.clipboardData.files].find((f) => f.type.startsWith("image/")))}
      className={`rounded-md transition-colors ${isDragging ? "bg-[#E3CCCD]/8 outline-1 outline-dashed outline-[#E3CCCD]/40" : ""}`}
    >
      <input ref={inputRef} type="file" accept={ALBUM_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="group inline-flex items-center gap-2 py-1 text-[12px] text-white/40 hover:text-[#E3CCCD] transition-colors"
        >
          <span className="w-5 h-5 rounded-full border border-white/20 group-hover:border-[#E3CCCD]/60 flex items-center justify-center transition-colors">
            <Plus className="w-3 h-3" />
          </span>
          <span className="font-serif italic">{isDragging ? "Dépose l'image ici" : "Ajouter une image à l'album"}</span>
        </button>
      ) : (
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2 animate-in fade-in duration-200">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            title="Changer d'image"
            className="w-14 h-14 shrink-0 rounded-md overflow-hidden ring-1 ring-white/10 shadow-md"
          >
            {preview && <img src={preview} alt="" className="w-full h-full object-cover" />}
          </button>
          <div className="flex-1 min-w-40">
            <textarea
              value={description}
              maxLength={2000}
              rows={compactRows}
              autoFocus
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
                if (e.key === "Escape") reset();
              }}
              placeholder="Une description ? (facultatif)"
              className="w-full resize-none bg-transparent border-b border-white/15 focus:border-[#E3CCCD]/50 pb-1 font-serif italic text-[13px] text-white/85 outline-none placeholder:text-white/30 transition-colors"
            />
            {error && <p className="mt-1 text-[10px] text-rose-300/80">{error}</p>}
          </div>
          <div className="flex items-center gap-4 ml-auto">
            <button type="button" onClick={reset} disabled={isSending} className="py-1 text-[11px] text-white/35 hover:text-white/70 transition-colors">
              Annuler
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={isSending}
              className="py-1 text-[11px] uppercase tracking-widest text-[#E3CCCD]/80 hover:text-[#E3CCCD] transition-colors disabled:opacity-50"
            >
              {isSending ? "Envoi…" : "Ajouter"}
            </button>
          </div>
        </div>
      )}
      {!file && error && <p className="text-[10px] text-rose-300/80">{error}</p>}
    </div>
  );
}

interface AlbumPhotoModalProps {
  photo: AlbumPhoto;
  author: string;
  canManage: boolean;
  isDeleting: boolean;
  onSaveDescription: (description: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
  /** Rang de l'image dans l'album (0 = la plus récente). */
  position: { index: number; total: number };
  onPrev?: () => void;
  onNext?: () => void;
}

/** Au-delà de ce glissement horizontal (px), on change d'image. */
const SWIPE_THRESHOLD_PX = 50;

/** L'image seule sur un voile sombre, sa légende dessous ; actions discrètes pour l'auteur et le MJ. */
function AlbumPhotoModal({ photo, author, canManage, isDeleting, onSaveDescription, onDelete, onClose, position, onPrev, onNext }: AlbumPhotoModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(photo.description ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Autre image : on quitte l'édition de la précédente.
  const [shownPhotoId, setShownPhotoId] = useState(photo.id);
  if (shownPhotoId !== photo.id) {
    setShownPhotoId(photo.id);
    setIsEditing(false);
    setDraft(photo.description ?? "");
    setError(null);
  }

  const canNavigate = !isEditing && !confirmDelete;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!canNavigate) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onPrev?.();
      if (e.key === "ArrowRight") onNext?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canNavigate, onClose, onPrev, onNext]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !canNavigate) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) onNext?.();
    else onPrev?.();
  };

  const arrowClass =
    "absolute top-1/2 -translate-y-1/2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-white/45 hover:text-white hover:bg-white/8 transition-colors";

  const cancelEdit = () => {
    setIsEditing(false);
    setDraft(photo.description ?? "");
    setError(null);
  };

  const save = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onSaveDescription(draft);
      setIsEditing(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-9999 bg-[#0b0918]/90 backdrop-blur-md flex flex-col items-center justify-center px-3 pt-12 pb-4 sm:p-10 animate-in fade-in duration-200" onClick={onClose} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {canNavigate && onPrev && (
        <button onClick={(e) => { e.stopPropagation(); onPrev(); }} title="Image précédente" aria-label="Image précédente" className={`${arrowClass} left-1 sm:left-4`}>
          <ChevronLeft className="w-6 h-6" />
        </button>
      )}
      {canNavigate && onNext && (
        <button onClick={(e) => { e.stopPropagation(); onNext(); }} title="Image suivante" aria-label="Image suivante" className={`${arrowClass} right-1 sm:right-4`}>
          <ChevronRight className="w-6 h-6" />
        </button>
      )}
      <button onClick={onClose} title="Fermer" className="absolute top-2 right-2 sm:top-4 sm:right-4 p-2 text-white/50 hover:text-white transition-colors">
        <X className="w-5 h-5" />
      </button>

      <figure className="group/figure flex flex-col items-center max-w-full max-h-full min-h-0 px-9 sm:px-16" onClick={(e) => e.stopPropagation()}>
        <img
          key={photo.id}
          src={photo.image_url}
          alt={photo.description ?? ""}
          draggable={false}
          className="max-w-full max-h-[60vh] sm:max-h-[72vh] object-contain rounded-sm shadow-[0_24px_80px_rgba(0,0,0,0.6)] select-none animate-in fade-in duration-300"
        />

        <figcaption className="mt-4 sm:mt-5 w-full max-w-xl text-center space-y-2 min-h-0 overflow-y-auto max-h-[28vh] sm:max-h-[20vh] px-1">
          {isEditing ? (
            <div className="space-y-2">
              <textarea
                value={draft}
                maxLength={2000}
                rows={2}
                autoFocus
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") { e.stopPropagation(); cancelEdit(); }
                  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
                }}
                placeholder="Une description ? (facultatif)"
                className="w-full resize-none bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/50 pb-1 text-center font-serif italic text-[15px] text-white/85 outline-none placeholder:text-white/30"
              />
              <div className="flex justify-center gap-4 text-[11px]">
                <button type="button" onClick={cancelEdit} className="text-white/40 hover:text-white/75">Annuler</button>
                <button type="button" onClick={save} disabled={isSaving} className="uppercase tracking-widest text-[#E3CCCD]/80 hover:text-[#E3CCCD] disabled:opacity-50">
                  {isSaving ? "…" : "Enregistrer"}
                </button>
              </div>
              {error && <p className="text-[11px] text-rose-300/80">{error}</p>}
            </div>
          ) : (
            photo.description && (
              <p className="font-serif italic text-[14px] sm:text-[15px] text-white/80 leading-relaxed whitespace-pre-line wrap-break-word">{photo.description}</p>
            )
          )}

          <div className="flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.18em] text-white/35">
            <span>{author}</span>
            <Diamond className="bg-white/25" />
            <span>{dateFormat.format(new Date(photo.created_at))}</span>
            {position.total > 1 && (
              <>
                <Diamond className="bg-white/25" />
                <span className="tabular-nums">{position.index + 1} / {position.total}</span>
              </>
            )}
            {canManage && !isEditing && (
              <span className="flex items-center gap-1 ml-2 opacity-70 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/figure:opacity-100 transition-opacity">
                <button onClick={() => setIsEditing(true)} title="Modifier la description" className="p-1.5 text-white/50 hover:text-white"><Pencil className="w-3.5 h-3.5 sm:w-3 sm:h-3" /></button>
                <button onClick={() => setConfirmDelete(true)} title="Retirer de l'album" className="p-1.5 text-white/50 hover:text-red-300"><Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" /></button>
              </span>
            )}
          </div>
        </figcaption>
      </figure>

      {confirmDelete && (
        <div onClick={(e) => e.stopPropagation()}>
          <DeleteConfirmModal
            name="cette image"
            isDeleting={isDeleting}
            onConfirm={() => { void onDelete(); }}
            onCancel={() => { if (!isDeleting) setConfirmDelete(false); }}
            title="Retirer cette image de l'album ?"
            description="Elle disparaîtra de l'album pour tout le monde."
          />
        </div>
      )}
    </div>,
    document.body,
  );
}
