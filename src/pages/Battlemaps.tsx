import { ChevronLeft } from "lucide-react";
import { BattlemapLibrary } from "@/components/campaign/battlemaps/BattlemapLibrary";
import { useIsMobile } from "@/hooks/shared/useIsMobile";

interface BattlemapsProps {
  campaignId: string;
  onBack: () => void;
}

/** Bibliothèque de battlemaps de la campagne (MJ) : préparées ici, choisies au lancement d'un combat. */
export function Battlemaps({ campaignId, onBack }: BattlemapsProps) {
  const isMobile = useIsMobile();
  return (
    <div className={`flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 ${isMobile ? "px-4 pt-4 pb-28" : "px-10 py-8"}`}>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-[11px] text-white/40 hover:text-[#E3CCCD] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Campagne
          </button>
          <div className="flex items-center gap-3">
            <h1 className={`font-serif tracking-wide text-[#E3CCCD]/90 ${isMobile ? "text-xl" : "text-2xl"}`}>Battlemaps</h1>
            <span className="inline-block w-1 h-1 rotate-45 bg-[#E3CCCD]/60 shrink-0" />
            <div className="flex-1 h-px bg-linear-to-r from-[#E3CCCD]/25 to-transparent" />
          </div>
          <p className="text-[12px] text-white/40">
            Prépare tes cartes à l'avance : tu pourras les choisir depuis la carte du combat.
          </p>
        </div>
        <BattlemapLibrary campaignId={campaignId} compact={isMobile} />
      </div>
    </div>
  );
}
