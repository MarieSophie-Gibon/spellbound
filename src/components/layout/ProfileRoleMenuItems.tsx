import { useNavigate } from "react-router-dom";
import { Feather, Hourglass, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "@/lib/roles";
import { useAuthStore } from "@/stores/useAuthStore";
import { useContactAdminStore } from "@/stores/useContactAdminStore";
import { useMyRoleRequest, useSendRoleRequest } from "@/hooks/core/admin/useRoleRequests";
import { useUnreadAdminMessagesCount } from "@/hooks/core/admin/useAdminMessages";
import { PushNotificationsMenuItem } from "@/components/layout/PushNotificationsMenuItem";

const itemClass = "cursor-pointer hover:bg-white/10 hover:text-white text-xs focus:bg-white/10 flex items-center gap-2";

/**
 * Bloc « rôle » du menu profil : le rôle s'il y en a un (et l'accès à l'administration
 * pour le super admin), sinon le bouton pour demander à participer à l'aventure Spellbound.
 * Tout utilisateur autre que le super admin peut aussi lui écrire.
 * En tête : activation des notifications push sur l'appareil.
 */
export function ProfileRoleMenuItems() {
  return (
    <>
      <PushNotificationsMenuItem />
      <RoleItems />
    </>
  );
}

function RoleItems() {
  const role = useAuthStore((s) => s.role);
  const openContactAdmin = useContactAdminStore((s) => s.open);

  const contactItem = (
    <DropdownMenuItem onClick={() => openContactAdmin()} className={itemClass}>
      <Mail className="w-3.5 h-3.5 text-white/50" />
      Écrire au super admin
    </DropdownMenuItem>
  );

  if (role === "super_admin") return <SuperAdminItems />;

  if (role) {
    return (
      <>
        <div className="px-2 py-1.5 flex items-center gap-2 text-[11px] text-amber-200/90" data-testid="profile-role">
          <Feather className="w-3.5 h-3.5" />
          {ROLE_LABELS[role]}
        </div>
        {contactItem}
        <DropdownMenuSeparator className="bg-white/10" />
      </>
    );
  }

  return (
    <>
      <RoleRequestItem />
      {contactItem}
      <DropdownMenuSeparator className="bg-white/10" />
    </>
  );
}

function SuperAdminItems() {
  const navigate = useNavigate();
  const unread = useUnreadAdminMessagesCount(true);
  const count = unread.data ?? 0;
  return (
    <>
      <div className="px-2 py-1.5 flex items-center gap-2 text-[11px] text-amber-200/90" data-testid="profile-role">
        <Feather className="w-3.5 h-3.5" />
        {ROLE_LABELS.super_admin}
      </div>
      <DropdownMenuItem onClick={() => navigate("/admin")} className={itemClass}>
        <ShieldCheck className="w-3.5 h-3.5 text-white/50" />
        Administration
        {count > 0 && (
          <span className="ml-auto rounded-full bg-amber-200/90 px-1.5 text-[10px] font-medium text-[#1E1941]" aria-label={`${count} message(s) non lu(s)`}>
            {count}
          </span>
        )}
      </DropdownMenuItem>
      <DropdownMenuSeparator className="bg-white/10" />
    </>
  );
}

function RoleRequestItem() {
  const request = useMyRoleRequest();
  const sendRequest = useSendRoleRequest();

  if (request.isLoading) return null;

  if (request.data || sendRequest.isSuccess) {
    return (
      <DropdownMenuItem disabled className="text-xs flex items-center gap-2 text-white/50">
        <Hourglass className="w-3.5 h-3.5" />
        Demande envoyée
      </DropdownMenuItem>
    );
  }

  return (
    <>
      <DropdownMenuItem
        disabled={sendRequest.isPending}
        onSelect={(event) => {
          // Le menu reste ouvert pour afficher « Demande envoyée ».
          event.preventDefault();
          sendRequest.mutate(undefined);
        }}
        className={`${itemClass} text-amber-200/90`}
      >
        <Sparkles className="w-3.5 h-3.5" />
        Participer à l'aventure Spellbound
      </DropdownMenuItem>
      {sendRequest.error && <p className="px-2 pb-1 text-[10px] text-red-300">{sendRequest.error.message}</p>}
    </>
  );
}
