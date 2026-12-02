import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookmarkPlus, Check, Loader2, X } from "lucide-react";
import { BattlemapLibrary } from "@/components/campaign/battlemaps/BattlemapLibrary";
import { useCampaignBattlemaps, type LibraryBattlemap } from "@/hooks/campaign/useCampaignBattlemaps";
import type { BattleMapGrid } from "./types";

interface BattlemapPickerModalProps {
  campaignId: string;
  /** Carte affichée dans le combat, à enregistrer dans la bibliothèque. */
  currentImageUrl: string | null;
  grid: BattleMapGrid;
  onPick: (map: LibraryBattlemap) => void;
  onClose: () => void;
}

/** Bibliothèque de battlemaps ouverte depuis la carte du combat. */
export function BattlemapPickerModal({ campaignId, currentImageUrl, grid, onPick, onClose }: BattlemapPickerModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-9999 bg-[#0b0918]/80 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-150" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[85vh] flex flex-col rounded-2xl border border-white/15 bg-[#1E1941]/95 shadow-2xl"
      >
        <div className="flex items-center gap-3 px-6 pt-5 pb-3 shrink-0">
          <h2 className="font-serif text-xl tracking-wide text-[#E3CCCD]/90">Battlemaps de la campagne</h2>
          <div className="flex-1 h-px bg-linear-to-r from-[#E3CCCD]/25 to-transparent" />
          <button type="button" onClick={onClose} title="Fermer" className="p-1.5 text-white/50 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        {currentImageUrl && <SaveCurrentMap campaignId={campaignId} imageUrl={currentImageUrl} grid={grid} />}
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 px-6 pb-6 pt-2">
          <BattlemapLibrary campaignId={campaignId} currentImageUrl={currentImageUrl} onPick={onPick} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Enregistre la carte affichée (et sa grille) pour la réutiliser dans un autre combat. */
function SaveCurrentMap({ campaignId, imageUrl, grid }: { campaignId: string; imageUrl: string; grid: BattleMapGrid }) {
  const { data: maps = [], saveFromCombat } = useCampaignBattlemaps(campaignId);
  const existing = maps.find((map) => map.image_url === imageUrl);
  const [name, setName] = useState("");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    try {
      await saveFromCombat.mutateAsync({ imageUrl, name: name || "Carte de combat", grid });
      setSavedAt(Date.now());
      setName("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    }
  };

  return (
    <div className="mx-6 mb-2 flex items-center gap-3 rounded-xl border border-white/10 bg-white/4 px-3 py-2 shrink-0">
      <img src={imageUrl} alt="" className="w-14 h-9 rounded object-cover ring-1 ring-white/10" />
      <span className="text-[12px] text-white/60 shrink-0">
        {existing ? <>Carte affichée : <span className="text-white/85">{existing.name}</span></> : "Carte affichée"}
      </span>
      {!existing && (
        <input
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") void save(); }}
          placeholder="Nom de la carte"
          className="flex-1 min-w-0 bg-transparent border-b border-white/15 focus:border-[#E3CCCD]/50 pb-0.5 text-[12px] text-white/85 outline-none placeholder:text-white/30"
        />
      )}
      {existing && <span className="flex-1" />}
      {error && <span className="text-[11px] text-rose-300/80">{error}</span>}
      <button
        type="button"
        onClick={() => void save()}
        disabled={saveFromCombat.isPending}
        title={existing ? "Enregistrer la grille actuelle avec cette carte" : "Ajouter cette carte et sa grille à la bibliothèque"}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] text-[#E3CCCD]/85 hover:text-[#E3CCCD] hover:bg-white/8 border border-white/10 transition-colors disabled:opacity-50 shrink-0"
      >
        {saveFromCombat.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
          : savedAt ? <Check className="w-3.5 h-3.5" />
          : <BookmarkPlus className="w-3.5 h-3.5" />}
        {existing ? "Enregistrer la grille" : "Ajouter à la bibliothèque"}
      </button>
    </div>
  );
}
