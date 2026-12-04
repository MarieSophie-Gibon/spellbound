import { Image as ImageIcon, Trash2, UploadCloud } from "lucide-react";

/** Même présentation que l'uploader des équipements COF, avec un bouton pour retirer l'image. */
export function DndImagePicker({ previewUrl, onPick, onRemove }: { previewUrl: string | null; onPick: (file: File) => void; onRemove?: () => void }) {
  return (
    <div className="flex items-center gap-4 pt-1">
      <div className="w-14 h-14 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center overflow-hidden shrink-0">
        {previewUrl ? <img src={previewUrl} alt="Aperçu de l'illustration" className="w-full h-full object-cover" /> : <ImageIcon className="w-5 h-5 text-white/15" />}
      </div>
      <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-white/20 text-[11px] text-white/40 hover:border-white/40 hover:text-white/60 cursor-pointer transition-colors">
        <UploadCloud className="w-3.5 h-3.5" />
        {previewUrl ? "Changer l'image..." : "Choisir une image..."}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
            e.target.value = "";
          }}
        />
      </label>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] text-white/40 hover:text-red-300 hover:bg-red-400/10 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" /> Retirer
        </button>
      )}
    </div>
  );
}
