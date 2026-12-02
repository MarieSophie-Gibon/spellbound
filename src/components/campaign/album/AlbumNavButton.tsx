import { useNavigate } from "react-router-dom";
import { ChevronRight, Images } from "lucide-react";
import { useCampaignAlbum } from "@/hooks/campaign/useCampaignAlbum";

interface AlbumNavButtonProps {
  campaignId: string;
  className?: string;
}

/** Accès à l'album depuis le dashboard : les dernières images en éventail et leur nombre. */
export function AlbumNavButton({ campaignId, className = "" }: AlbumNavButtonProps) {
  const navigate = useNavigate();
  const { data } = useCampaignAlbum(campaignId);
  const photos = data?.photos ?? [];
  const latest = photos.slice(0, 3);

  return (
    <button
      type="button"
      onClick={() => navigate("/campaign/album")}
      className={`group w-full flex items-center gap-3 rounded-xl px-3 py-2 border border-white/10 bg-white/4 hover:bg-white/8 hover:border-[#E3CCCD]/30 transition-colors text-left ${className}`}
    >
      <span className="relative w-10 h-8 shrink-0">
        {latest.length > 0 ? (
          latest.map((photo, i) => (
            <img
              key={photo.id}
              src={photo.image_url}
              alt=""
              className="absolute top-0.5 w-6 h-7 object-cover rounded-xs ring-1 ring-[#1E1941] shadow-md transition-transform duration-300 group-hover:-translate-y-0.5"
              style={{ left: `${i * 7}px`, zIndex: 3 - i, transform: `rotate(${(i - 1) * 6}deg)` }}
            />
          ))
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[#E3CCCD]/55">
            <Images className="w-4 h-4" />
          </span>
        )}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-serif text-[13px] tracking-wide text-[#E3CCCD]/90">Album</span>
        <span className="block text-[10px] text-white/40">
          {photos.length > 0 ? `${photos.length} image${photos.length > 1 ? "s" : ""}` : "Aucune image pour l'instant"}
        </span>
      </span>
      <ChevronRight className="w-3.5 h-3.5 text-white/30 group-hover:text-[#E3CCCD]/70 transition-colors" />
    </button>
  );
}
