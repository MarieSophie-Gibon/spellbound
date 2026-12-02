import { CampaignAlbum } from "@/components/campaign/album/CampaignAlbum";
import { useIsMobile } from "@/hooks/shared/useIsMobile";

interface AlbumProps {
  campaignId: string;
  isMJ: boolean;
  onBack: () => void;
}

/** Page de l'album photo de la campagne (ouverte depuis le dashboard). */
export function Album({ campaignId, isMJ, onBack }: AlbumProps) {
  const isMobile = useIsMobile();
  return (
    <div className={`flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 ${isMobile ? "px-4 pt-4 pb-28" : "px-10 py-8"}`}>
      <div className="max-w-7xl mx-auto">
        <CampaignAlbum campaignId={campaignId} isMJ={isMJ} compact={isMobile} onBack={onBack} />
      </div>
    </div>
  );
}
