import { BookOpen, Image as ImageIcon, Skull, UserPlus, UserSearch } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { CampaignNotificationType } from "@/hooks/campaign/useCampaignNotifications";

export const NOTIFICATION_ICONS: Record<CampaignNotificationType, { icon: LucideIcon; color: string }> = {
  compendium: { icon: BookOpen, color: "text-[#E3CCCD]" },
  album: { icon: ImageIcon, color: "text-sky-300" },
  new_player: { icon: UserPlus, color: "text-emerald-300" },
  monstre: { icon: Skull, color: "text-red-300" },
  pnj: { icon: UserSearch, color: "text-violet-300" },
};

export function notificationIcon(type: string) {
  return NOTIFICATION_ICONS[type as CampaignNotificationType] ?? NOTIFICATION_ICONS.compendium;
}
