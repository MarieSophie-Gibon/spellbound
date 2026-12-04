import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, Feather, Hourglass, Loader2, Mail, MailOpen, Search, ShieldCheck, Trash2, User, X } from "lucide-react";
import { useIsMobile } from "@/hooks/shared/useIsMobile";
import { useAuthStore } from "@/stores/useAuthStore";
import { ROLE_LABELS } from "@/lib/roles";
import { useAdminUsers, useDismissRoleRequest, useSetUserRole, type AdminUser } from "@/hooks/core/admin/useRoleRequests";
import { useAdminMessages, useDeleteAdminMessage, useMarkAdminMessageRead, type AdminMessage } from "@/hooks/core/admin/useAdminMessages";

interface AdminProps {
  onBack: () => void;
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Carte en verre dépoli, comme les panneaux du reste de l'app. */
const glassCard =
  "relative rounded-2xl border border-[#F0EAD6]/22 bg-[#1a1640]/70 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.55),inset_0_0_0_1px_rgba(240,234,214,0.10)]";
/** Liste à l'intérieur d'une carte : fond plus sombre pour détacher les lignes. */
const listClass = "divide-y divide-white/10 rounded-xl border border-white/12 bg-black/25 overflow-hidden";

const buttonBase = "h-8 px-3 rounded-lg text-xs font-medium transition-colors disabled:opacity-50";
const buttonPrimary = `${buttonBase} border border-amber-200/60 bg-amber-200/15 text-amber-100 hover:bg-amber-200/25`;
const buttonSecondary = `${buttonBase} border border-white/25 bg-white/5 text-white/90 hover:bg-white/15`;
const buttonGhost = `${buttonBase} text-white/75 hover:text-white hover:bg-white/10`;

/** Administration (super admin) : messages, demandes « Participer à l'aventure » et rôle rédacteur. */
export function Admin({ onBack }: AdminProps) {
  const isMobile = useIsMobile();
  const isSuperAdmin = useAuthStore((s) => s.isSuperAdmin);
  const users = useAdminUsers(isSuperAdmin);
  const [query, setQuery] = useState("");

  // Les demandes en attente restent toujours visibles ; la recherche ne filtre que la liste des utilisateurs.
  const { requests, others } = useMemo(() => {
    const list = users.data ?? [];
    const isRequest = (u: AdminUser) => !!u.requestedAt && !u.role;
    const q = query.trim().toLowerCase();
    return {
      requests: list.filter(isRequest),
      others: list.filter(
        (u) => !isRequest(u) && (!q || (u.pseudo ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q)),
      ),
    };
  }, [users.data, query]);

  return (
    <div className={`flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 ${isMobile ? "px-4 pt-4 pb-28" : "px-10 py-8"}`}>
      <section className={`${glassCard} max-w-4xl mx-auto ${isMobile ? "p-4" : "p-8"} space-y-6`}>
        <div className="absolute inset-1.5 rounded-[14px] border border-[#E3CCCD]/12 pointer-events-none" />

        <header className="relative space-y-2">
          <button onClick={onBack} className="inline-flex items-center gap-1 text-xs text-white/75 hover:text-[#E3CCCD] transition-colors">
            <ChevronLeft className="w-3.5 h-3.5" /> Accueil
          </button>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#E3CCCD]" />
            <h1 className="font-serif tracking-wide text-[#E3CCCD] text-2xl">Administration</h1>
            <div className="flex-1 h-px bg-linear-to-r from-[#E3CCCD]/40 to-transparent" />
          </div>
          <p className="text-[13px] leading-relaxed text-white/80">
            Un rédacteur crée et modifie tout le contenu général (compendiums, bestiaire, grimoire) et ne supprime que ses ajouts.
            Il n'a aucun accès aux scénarios des campagnes dont il n'est pas MJ.
          </p>
        </header>

        {!isSuperAdmin ? (
          <p className="relative text-sm text-white/85">Accès réservé au super admin.</p>
        ) : (
          <div className="relative space-y-6">
            <MessagesSection />

            {users.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-white/80"><Loader2 className="w-4 h-4 animate-spin" /> Chargement…</div>
            ) : users.error ? (
              <p className="text-sm text-red-300">{users.error.message}</p>
            ) : (
              <>
                <UserSection title={`Demandes en attente (${requests.length})`} empty="Aucune demande en attente." users={requests} />
                <UsersListSection users={others} query={query} onQueryChange={setQuery} />
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-medium uppercase tracking-widest text-[#E3CCCD]">{children}</h2>;
}

function EmptyText({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-white/15 bg-black/15 px-4 py-3 text-xs text-white/70">{children}</p>;
}

function UserSection({ title, empty, users }: { title: string; empty: string; users: AdminUser[] }) {
  return (
    <div className="space-y-2">
      <SectionTitle>{title}</SectionTitle>
      {users.length === 0 ? (
        <EmptyText>{empty}</EmptyText>
      ) : (
        <ul className={listClass}>
          {users.map((u) => <UserRow key={u.id} user={u} />)}
        </ul>
      )}
    </div>
  );
}

/** Liste des utilisateurs, avec en tête un bouton loupe qui ouvre un filtre par pseudo ou e-mail. */
function UsersListSection({ users, query, onQueryChange }: { users: AdminUser[]; query: string; onQueryChange: (query: string) => void }) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const closeSearch = () => {
    setIsSearchOpen(false);
    onQueryChange("");
  };

  return (
    <div className="space-y-2">
      <SectionTitle>Utilisateurs</SectionTitle>
      <div className="rounded-xl border border-white/12 bg-black/25 overflow-hidden">
        <div className="flex items-center gap-2 px-3 h-11 border-b border-white/10 bg-white/5">
          {isSearchOpen ? (
            <>
              <Search className="w-3.5 h-3.5 text-[#E3CCCD] shrink-0" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape") closeSearch(); }}
                placeholder="Filtrer par pseudo ou e-mail"
                aria-label="Filtrer les utilisateurs par pseudo ou e-mail"
                className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-white/55 outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              <span className="text-xs text-white/70 shrink-0">{users.length} résultat{users.length > 1 ? "s" : ""}</span>
              <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={`${buttonGhost} px-2`}>
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <span className="flex-1 text-xs text-white/75">{users.length} utilisateur{users.length > 1 ? "s" : ""}</span>
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label="Rechercher un utilisateur"
                className={`${buttonSecondary} inline-flex items-center gap-1.5`}
              >
                <Search className="w-3.5 h-3.5" /> Rechercher
              </button>
            </>
          )}
        </div>
        {users.length === 0 ? (
          <p className="px-4 py-3 text-xs text-white/70">
            {query.trim() ? `Aucun utilisateur ne correspond à « ${query.trim()} ».` : "Aucun utilisateur."}
          </p>
        ) : (
          <ul className="divide-y divide-white/10">
            {users.map((u) => <UserRow key={u.id} user={u} />)}
          </ul>
        )}
      </div>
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
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors" data-testid={`admin-user-${user.id}`}>
      {user.imageUrl ? (
        <img src={user.imageUrl} alt="" className="w-9 h-9 rounded-full object-cover border border-white/20" />
      ) : (
        <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center"><User className="w-4 h-4 text-white/85" /></div>
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white truncate">{name}</span>
          {user.role && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/50 bg-amber-200/10 px-2 py-0.5 text-[10px] text-amber-100">
              <Feather className="w-3 h-3" /> {ROLE_LABELS[user.role]}
            </span>
          )}
        </div>
        <p className="text-xs text-white/70 truncate">{user.email}</p>
        {user.requestedAt && !user.role && (
          <p className="text-xs text-amber-100/90 flex flex-wrap items-center gap-1">
            <Hourglass className="w-3 h-3" /> Demande du {formatDate(user.requestedAt)}
            {user.requestMessage && <span className="italic text-white/85"> — « {user.requestMessage} »</span>}
          </p>
        )}
        {error && <p className="text-xs text-red-300">{error.message}</p>}
      </div>

      {user.role === "super_admin" ? null : user.role === "redacteur" ? (
        <button disabled={busy} onClick={() => setRole.mutate({ userId: user.id, role: null })} className={buttonSecondary}>
          Retirer le rôle
        </button>
      ) : (
        <div className="flex items-center gap-2">
          {user.requestedAt && (
            <button disabled={busy} onClick={() => dismiss.mutate(user.id)} className={buttonGhost}>
              Refuser
            </button>
          )}
          <button disabled={busy} onClick={() => setRole.mutate({ userId: user.id, role: "redacteur" })} className={buttonPrimary}>
            Nommer rédacteur
          </button>
        </div>
      )}
    </li>
  );
}

function MessagesSection() {
  const messages = useAdminMessages();
  const list = messages.data ?? [];
  const unread = list.filter((m) => !m.readAt).length;

  return (
    <div className="space-y-2">
      <SectionTitle>
        Messages {unread > 0 && <span className="ml-1 rounded-full bg-amber-200 px-1.5 text-[10px] text-[#1E1941]">{unread} non lu{unread > 1 ? "s" : ""}</span>}
      </SectionTitle>
      {messages.isLoading ? (
        <div className="flex items-center gap-2 text-xs text-white/80"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Chargement…</div>
      ) : messages.error ? (
        <p className="text-xs text-red-300">{messages.error.message}</p>
      ) : list.length === 0 ? (
        <EmptyText>Aucun message.</EmptyText>
      ) : (
        <ul className={listClass}>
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
    <li
      className={`px-4 py-3 space-y-1.5 ${isUnread ? "bg-amber-200/8 border-l-2 border-l-amber-200/80" : "border-l-2 border-l-transparent"}`}
      data-testid={`admin-message-${message.id}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        {isUnread ? <Mail className="w-3.5 h-3.5 text-amber-200" /> : <MailOpen className="w-3.5 h-3.5 text-white/70" />}
        <span className={`text-sm truncate ${isUnread ? "font-medium text-white" : "text-white/90"}`}>{sender}</span>
        {message.senderEmail && (
          <a href={`mailto:${message.senderEmail}`} className="text-xs text-white/70 hover:text-[#E3CCCD] underline-offset-2 hover:underline truncate">
            {message.senderEmail}
          </a>
        )}
        <span className="ml-auto text-xs text-white/70 shrink-0">{formatDateTime(message.createdAt)}</span>
      </div>
      {message.context && (
        <p className="text-xs text-white/75 italic rounded-md bg-black/20 px-2 py-1">{message.context}</p>
      )}
      <p className="text-sm text-white/95 whitespace-pre-wrap wrap-break-word">{message.body}</p>
      {error && <p className="text-xs text-red-300">{error.message}</p>}
      <div className="flex items-center gap-2 pt-1">
        <button disabled={busy} onClick={() => markRead.mutate({ id: message.id, read: isUnread })} className={buttonSecondary}>
          {isUnread ? "Marquer comme lu" : "Marquer comme non lu"}
        </button>
        <button
          disabled={busy}
          onClick={() => remove.mutate(message.id)}
          aria-label="Supprimer le message"
          className={`${buttonGhost} px-2 hover:text-red-300`}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </li>
  );
}
