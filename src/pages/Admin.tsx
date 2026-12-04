import { useMemo, useState } from "react";
import { ChevronLeft, Feather, Hourglass, Loader2, Mail, MailOpen, Search, ShieldCheck, Trash2, User } from "lucide-react";
import { useIsMobile } from "@/hooks/shared/useIsMobile";
import { useAuthStore } from "@/stores/useAuthStore";
import { ROLE_LABELS } from "@/lib/roles";
import { useAdminUsers, useDismissRoleRequest, useSetUserRole, type AdminUser } from "@/hooks/core/admin/useRoleRequests";
import { useAdminMessages, useDeleteAdminMessage, useMarkAdminMessageRead, type AdminMessage } from "@/hooks/core/admin/useAdminMessages";

interface AdminProps {
  onBack: () => void;
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/** Administration (super admin) : demandes « Participer à l'aventure » et rôle rédacteur. */
export function Admin({ onBack }: AdminProps) {
  const isMobile = useIsMobile();
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin);
  const users = useAdminUsers(isSuperAdmin);
  const [query, setQuery] = useState("");

  const { requests, others } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (users.data ?? []).filter(
      (u) => !q || (u.pseudo ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q),
    );
    return { requests: list.filter((u) => u.requestedAt && !u.role), others: list.filter((u) => !(u.requestedAt && !u.role)) };
  }, [users.data, query]);

  return (
    <div className={`flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 ${isMobile ? "px-4 pt-4 pb-28" : "px-10 py-8"}`}>
      <section className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-1">
          <button onClick={onBack} className="inline-flex items-center gap-1 text-[11px] text-white/40 hover:text-[#E3CCCD] transition-colors">
            <ChevronLeft className="w-3.5 h-3.5" /> Accueil
          </button>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#E3CCCD]/70" />
            <h1 className="font-serif tracking-wide text-[#E3CCCD]/90 text-2xl">Administration</h1>
            <div className="flex-1 h-px bg-linear-to-r from-[#E3CCCD]/25 to-transparent" />
          </div>
          <p className="text-xs text-white/45">
            Un rédacteur crée et modifie tout le contenu général (compendiums, bestiaire, grimoire) et ne supprime que ses ajouts.
            Il n'a aucun accès aux scénarios des campagnes dont il n'est pas MJ.
          </p>
        </div>

        {!isSuperAdmin ? (
          <p className="text-sm text-white/50">Accès réservé au super admin.</p>
        ) : users.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-white/50"><Loader2 className="w-4 h-4 animate-spin" /> Chargement…</div>
        ) : users.error ? (
          <p className="text-sm text-red-300">{users.error.message}</p>
        ) : (
          <>
            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 h-9 max-w-sm">
              <Search className="w-3.5 h-3.5 text-white/40" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un pseudo ou un e-mail"
                aria-label="Rechercher un utilisateur"
                className="flex-1 bg-transparent text-xs text-white placeholder:text-white/30 outline-none"
              />
            </label>

            <MessagesSection />
            <UserSection title={`Demandes en attente (${requests.length})`} empty="Aucune demande en attente." users={requests} />
            <UserSection title="Utilisateurs" empty="Aucun utilisateur." users={others} />
          </>
        )}
      </section>
    </div>
  );
}

function UserSection({ title, empty, users }: { title: string; empty: string; users: AdminUser[] }) {
  return (
    <div className="space-y-2">
      <h2 className="text-[11px] uppercase tracking-widest text-[#E3CCCD]/60">{title}</h2>
      {users.length === 0 ? (
        <p className="text-xs text-white/35">{empty}</p>
      ) : (
        <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-white/3">
          {users.map((u) => <UserRow key={u.id} user={u} />)}
        </ul>
      )}
    </div>
  );
}

function UserRow({ user }: { user: AdminUser }) {
  const setRole = useSetUserRole();
  const dismiss = useDismissRoleRequest();
  const busy = setRole.isPending || dismiss.isPending;
  const error = setRole.error ?? dismiss.error;
  const name = user.pseudo?.trim() || user.email?.split("@")[0] || "Sans nom";

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid={`admin-user-${user.id}`}>
      {user.imageUrl ? (
        <img src={user.imageUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
      ) : (
        <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"><User className="w-4 h-4 text-white/50" /></div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm text-white/90 truncate">{name}</span>
          {user.role && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/30 px-2 py-0.5 text-[10px] text-amber-200/90">
              <Feather className="w-3 h-3" /> {ROLE_LABELS[user.role]}
            </span>
          )}
        </div>
        <p className="text-[11px] text-white/40 truncate">{user.email}</p>
        {user.requestedAt && !user.role && (
          <p className="text-[11px] text-white/55 flex items-center gap-1">
            <Hourglass className="w-3 h-3" /> Demande du {formatDate(user.requestedAt)}
            {user.requestMessage && <span className="italic"> — « {user.requestMessage} »</span>}
          </p>
        )}
        {error && <p className="text-[11px] text-red-300">{error.message}</p>}
      </div>

      {user.role === "super_admin" ? null : user.role === "redacteur" ? (
        <button
          disabled={busy}
          onClick={() => setRole.mutate({ userId: user.id, role: null })}
          className="h-8 px-3 rounded-lg border border-white/15 text-xs text-white/70 hover:bg-white/10 disabled:opacity-50"
        >
          Retirer le rôle
        </button>
      ) : (
        <div className="flex items-center gap-2">
          {user.requestedAt && (
            <button
              disabled={busy}
              onClick={() => dismiss.mutate(user.id)}
              className="h-8 px-3 rounded-lg text-xs text-white/50 hover:text-white/80 hover:bg-white/5 disabled:opacity-50"
            >
              Refuser
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => setRole.mutate({ userId: user.id, role: "redacteur" })}
            className="h-8 px-3 rounded-lg border border-amber-200/40 text-xs text-amber-200 hover:bg-amber-200/10 disabled:opacity-50"
          >
            Nommer rédacteur
          </button>
        </div>
      )}
    </li>
  );
}

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function MessagesSection() {
  const messages = useAdminMessages();
  const list = messages.data ?? [];
  const unread = list.filter((m) => !m.readAt).length;

  return (
    <div className="space-y-2">
      <h2 className="text-[11px] uppercase tracking-widest text-[#E3CCCD]/60">
        Messages {unread > 0 ? `(${unread} non lu${unread > 1 ? "s" : ""})` : ""}
      </h2>
      {messages.isLoading ? (
        <div className="flex items-center gap-2 text-xs text-white/50"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement…</div>
      ) : messages.error ? (
        <p className="text-xs text-red-300">{messages.error.message}</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-white/35">Aucun message.</p>
      ) : (
        <ul className="divide-y divide-white/5 rounded-xl border border-white/10 bg-white/3">
          {list.map((m) => <MessageRow key={m.id} message={m} />)}
        </ul>
      )}
    </div>
  );
}

function MessageRow({ message }: { message: AdminMessage }) {
  const markRead = useMarkAdminMessageRead();
  const remove = useDeleteAdminMessage();
  const busy = markRead.isPending || remove.isPending;
  const error = markRead.error ?? remove.error;
  const isUnread = !message.readAt;
  const sender = message.senderName?.trim() || message.senderEmail?.split("@")[0] || "Utilisateur supprimé";

  return (
    <li className={`px-4 py-3 space-y-1.5 ${isUnread ? "bg-amber-200/5" : ""}`} data-testid={`admin-message-${message.id}`}>
      <div className="flex items-center gap-2">
        {isUnread ? <Mail className="w-3.5 h-3.5 text-amber-200" /> : <MailOpen className="w-3.5 h-3.5 text-white/35" />}
        <span className={`text-sm truncate ${isUnread ? "text-white" : "text-white/70"}`}>{sender}</span>
        {message.senderEmail && (
          <a href={`mailto:${message.senderEmail}`} className="text-[11px] text-white/40 hover:text-[#E3CCCD] truncate">{message.senderEmail}</a>
        )}
        <span className="ml-auto text-[11px] text-white/35 shrink-0">{formatDateTime(message.createdAt)}</span>
      </div>
      {message.context && <p className="text-[11px] text-white/45 italic">{message.context}</p>}
      <p className="text-sm text-white/80 whitespace-pre-wrap wrap-break-word">{message.body}</p>
      {error && <p className="text-[11px] text-red-300">{error.message}</p>}
      <div className="flex items-center gap-2 pt-1">
        <button
          disabled={busy}
          onClick={() => markRead.mutate({ id: message.id, read: isUnread })}
          className="h-7 px-2.5 rounded-lg border border-white/15 text-[11px] text-white/70 hover:bg-white/10 disabled:opacity-50"
        >
          {isUnread ? "Marquer comme lu" : "Marquer comme non lu"}
        </button>
        <button
          disabled={busy}
          onClick={() => remove.mutate(message.id)}
          aria-label="Supprimer le message"
          className="h-7 px-2 rounded-lg text-white/40 hover:text-red-300 hover:bg-white/5 disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </li>
  );
}
