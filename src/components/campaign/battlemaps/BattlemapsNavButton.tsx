import { useNavigate } from "react-router-dom";
import { ChevronRight, Map as MapIcon } from "lucide-react";
import { useCampaignBattlemaps } from "@/hooks/campaign/useCampaignBattlemaps";

interface BattlemapsNavButtonProps {
  campaignId: string;
  className?: string;
}

/** Accès MJ à la bibliothèque de battlemaps depuis le dashboard de campagne. */
export function BattlemapsNavButton({ campaignId, className = "" }: BattlemapsNavButtonProps) {
  const navigate = useNavigate();
  const { data: maps = [] } = useCampaignBattlemaps(campaignId);
  const latest = maps[0];

  return (
    <button
      type="button"
      onClick={() => navigate("/campaign/battlemaps")}
      className={`group w-full flex items-center gap-3 rounded-xl px-3 py-2 border border-white/10 bg-white/4 hover:bg-white/8 hover:border-[#E3CCCD]/30 transition-colors text-left ${className}`}
    >
      <span className="relative w-10 h-8 shrink-0 rounded-sm overflow-hidden flex items-center justify-center text-[#E3CCCD]/55">
        {latest ? (
          <img src={latest.image_url} alt="" className="w-full h-full object-cover ring-1 ring-[#1E1941]" />
        ) : (
          <MapIcon className="w-4 h-4" />
        )}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-serif text-[13px] tracking-wide text-[#E3CCCD]/90">Battlemaps</span>
        <span className="block text-[10px] text-white/40">
          {maps.length > 0 ? `${maps.length} carte${maps.length > 1 ? "s" : ""} prête${maps.length > 1 ? "s" : ""}` : "Prépare tes cartes de combat"}
        </span>
      </span>
      <ChevronRight className="w-3.5 h-3.5 text-white/30 group-hover:text-[#E3CCCD]/70 transition-colors" />
    </button>
  );
}
