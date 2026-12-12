import type { Campaign } from "@/hooks/campaign/useCampaigns";
import {
  useCreateCampaignInvitation,
  useRevealedPnjs,
  useCampaignMembers,
  usePromoteToCoDM,
  useDemoteToPlayer,
} from "@/hooks/campaign/useCampaigns";
import {
  CalendarDays,
  Ticket,
  Loader2,
  UserSearch,
  Users,
  Crown,
  UserMinus,
} from "lucide-react";
import { CampaignHomeMobile } from "@/components/campaign/CampaignHomeMobile";
import { useIsMobile } from "@/hooks/shared/useIsMobile";
import { PJList } from "@/components/campaign/PJList";
import { AlbumNavButton } from "@/components/campaign/album/AlbumNavButton";
import { BattlemapsNavButton } from "@/components/campaign/battlemaps/BattlemapsNavButton";
import { CampaignNotificationsBell } from "@/components/campaign/notifications/CampaignNotificationsBell";
import { useAuthStore } from "@/stores/useAuthStore";
import { useState } from "react";
import { MagicCard } from "@/components/ui/MagicCard";

interface CampaignProps {
  campaign: Campaign;
}

export function CampaignHome({ campaign }: CampaignProps) {
  const isMobile = useIsMobile();
  const session = useAuthStore((s) => s.session);
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin);
  // isMJ is true for super admins and campaign managers (primary owner or Co-DM)
  const isMJ = isSuperAdmin || campaign.access_type === 'owner';
  const isPrimaryOwner = !!session?.user?.id && campaign.owner_id === session.user.id;
  // Section « PNJs rencontrés » : COF uniquement (pas en D&D).
  const isDnd = campaign.system === "DND5E";
  const { data: revealedPnjs } = useRevealedPnjs(isDnd ? "" : campaign.id);
  const createInvitation = useCreateCampaignInvitation();
  const { data: membres = [], isLoading: membresLoading } = useCampaignMembers(campaign.id);
  const promoteToCoDM = usePromoteToCoDM();
  const demoteToPlayer = useDemoteToPlayer();
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const createdAt = campaign.created_at
    ? new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(campaign.created_at))
    : null;

  if (isMobile) {
    return <CampaignHomeMobile campaign={campaign} />;
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* ── Contenu principal + colonne droite ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* ── Zone principale (scrollable) ── */}
        <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 p-8 pr-4 flex flex-col gap-8">
          {/* PNJs rencontrés */}
          {(revealedPnjs?.length ?? 0) > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <UserSearch className="w-4 h-4 text-violet-400/70" />
                <h2 className="text-[11px] uppercase tracking-widest text-violet-300/60 font-semibold">
                  PNJs rencontrés
                </h2>
              </div>
              <div className="flex flex-wrap gap-4">
                {revealedPnjs!.map((pnj) => (
                  <div
                    key={pnj.id}
                    className="flex flex-col items-center gap-2 w-24 group text-left"
                  >
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-violet-500/30 bg-white/5 shadow-lg group-hover:border-violet-400/60 transition-colors">
                      <img
                        src={pnj.image_url || "/default-avatar.png"}
                        alt={pnj.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[11px] text-white/70 text-center leading-tight font-medium group-hover:text-white transition-colors">
                      {pnj.name}
                    </span>
                    {pnj.description && (
                      <span className="text-[10px] text-white/30 text-center leading-tight line-clamp-2">
                        {pnj.description}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Liste des personnages joueurs */}
          <div>
            <PJList campaignId={campaign.id} isMJ={isMJ} system={campaign.system} />
          </div>
        </div>

        {/* ── Colonne droite (fixe) ── */}
        <div className="w-60 shrink-0 overflow-visible p-4 flex flex-col gap-1 min-h-0 relative">
          {/* Card campagne */}
          <div className="relative overflow-visible">
            <MagicCard
              size="medium"
              imageUrl={campaign.image_url}
              title={campaign.nom}
              className="w-full pointer-events-none cursor-default hover:translate-y-0 hover:shadow-none"
            >
              {campaign.description && (
                <p className="text-[11px] text-white/80 leading-relaxed px-2">
                  {campaign.description}
                </p>
              )}
            </MagicCard>

            <CampaignNotificationsBell campaignId={campaign.id} className="absolute top-2 right-2 z-30" />
          </div>

          {/* Album photo partagé (page à part) */}
          <AlbumNavButton campaignId={campaign.id} className="mt-2 mb-1" />
          {isMJ && <BattlemapsNavButton campaignId={campaign.id} className="mb-1" />}

          {/* Panneau infos campagne (glassmorphism) */}
          <div className="relative flex-1 min-h-0 rounded-xl border border-white/20 bg-white/[0.07] backdrop-blur-xl shadow-[0_14px_28px_rgba(9,8,26,0.35)] overflow-hidden">
            <div className="relative h-full flex flex-col p-3 gap-2 min-h-0">
              {/* Date */}
              <div className="flex items-start gap-2 text-white/65 shrink-0">
                <CalendarDays className="w-3.5 h-3.5" />
                {createdAt && (
                  <p className="text-[10px] text-white/70">
                    Créée le {createdAt}
                  </p>
                )}
              </div>

              {/* Divider */}
              <div className="h-px bg-white/12 shrink-0" />

              {/* Invitation compacte (MJ seulement) */}
              {isMJ && (
                <>
                  <div className="shrink-0 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setInviteError(null);
                        createInvitation.mutate(
                          { campaignId: campaign.id },
                          {
                            onSuccess: (inv) => setInviteCode(inv.code),
                            onError: (err: Error) =>
                              setInviteError(
                                err?.message ?? "Impossible de créer le code",
                              ),
                          },
                        );
                      }}
                      className="flex-1 flex items-center justify-center gap-1 rounded-md border border-amber-200/35 bg-amber-300/12 hover:bg-amber-300/22 text-amber-100 text-[10px] py-1 transition-colors"
                    >
                      {createInvitation.isPending ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <>
                          <Ticket className="w-3 h-3" />
                          Générer invitation
                        </>
                      )}
                    </button>
                    {inviteCode && (
                      <button
                        onClick={async () => {
                          await navigator.clipboard.writeText(inviteCode);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className={`px-2.5 py-1 rounded-md border text-[10px] font-mono tracking-wide transition-colors ${
                          copied
                            ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                            : "border-amber-200/35 bg-white/8 hover:bg-white/13 text-amber-50"
                        }`}
                      >
                        {copied ? "Copié" : inviteCode}
                      </button>
                    )}
                  </div>
                  {inviteError && (
                    <p className="text-[10px] text-red-300 shrink-0">
                      {inviteError}
                    </p>
                  )}
                </>
              )}
              {/* Divider */}
              <div className="h-px bg-white/12 shrink-0" />
              
              {/* Joueurs */}
              <div className="shrink-0 flex items-center gap-2 text-white/60">
                <Users className="w-3.5 h-3.5" />
                <h3 className="text-[10px] uppercase tracking-widest font-semibold">
                  Joueurs{membres.length > 0 ? ` (${membres.length})` : ""}
                </h3>
              </div>
              {membresLoading ? (
                <div className="flex items-center gap-2 text-white/30 text-[11px] shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" /> Chargement...
                </div>
              ) : membres.length > 0 ? (
                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 space-y-1">
                  {membres.map((m) => (
                    <div key={m.id} className="flex items-center gap-2 group">
                      {m.role === 'OWNER' ? (
                        <Crown className="w-3 h-3 shrink-0 text-amber-300/70" />
                      ) : (
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/60 shrink-0" />
                      )}
                      <span className={`flex-1 text-[12px] ${m.role === 'OWNER' ? 'text-amber-100/90' : 'text-white/80'}`}>
                        {m.pseudo}
                      </span>
                      {/* Promote / demote — primary owner only, cannot demote themselves */}
                      {isPrimaryOwner && m.user_id !== session?.user?.id && (
                        m.role === 'PLAYER' ? (
                          <button
                            onClick={() => promoteToCoDM.mutate({ campaignId: campaign.id, userId: m.user_id })}
                            disabled={promoteToCoDM.isPending}
                            title="Promouvoir Co-MJ"
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded text-amber-300/50 hover:text-amber-300 hover:bg-amber-300/10"
                          >
                            <Crown className="w-3 h-3" />
                          </button>
                        ) : (
                          <button
                            onClick={() => demoteToPlayer.mutate({ campaignId: campaign.id, userId: m.user_id })}
                            disabled={demoteToPlayer.isPending}
                            title="Rétrograder en joueur"
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded text-white/30 hover:text-white/70 hover:bg-white/10"
                          >
                            <UserMinus className="w-3 h-3" />
                          </button>
                        )
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-white/40 shrink-0">
                  Aucun joueur pour le moment.
                </p>
              )}

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
