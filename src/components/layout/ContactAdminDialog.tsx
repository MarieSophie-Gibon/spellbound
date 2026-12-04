import { useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ADMIN_MESSAGE_MAX_LENGTH, useSendAdminMessage } from "@/hooks/core/admin/useAdminMessages";
import { useContactAdminStore } from "@/stores/useContactAdminStore";

/** Fenêtre « Écrire au super admin », montée une seule fois dans l'app et ouverte via useContactAdminStore. */
export function ContactAdminDialog() {
  const isOpen = useContactAdminStore((s) => s.isOpen);
  const context = useContactAdminStore((s) => s.context);
  const close = useContactAdminStore((s) => s.close);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-w-md border-white/10 text-white overflow-hidden p-0 bg-transparent">
        <div
          className="relative rounded-2xl border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden"
          style={{ background: "linear-gradient(160deg, rgba(80,95,200,0.38) 0%, rgba(55,48,130,0.42) 50%, rgba(70,80,175,0.38) 100%)" }}
        >
          <div className="absolute inset-0 backdrop-blur-3xl -z-10" />
          <div className="absolute inset-0 bg-white/3 -z-10" />
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-white/10 bg-black/10">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/55 mb-1">Spellbound</p>
            <DialogTitle className="font-serif text-2xl tracking-wide">Écrire au super admin</DialogTitle>
          </DialogHeader>
          {/* Clé : le brouillon repart de zéro à chaque ouverture. */}
          {isOpen && <ContactAdminForm key={context ?? ""} context={context} onClose={close} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ContactAdminForm({ context, onClose }: { context: string | null; onClose: () => void }) {
  const [body, setBody] = useState("");
  const send = useSendAdminMessage();

  if (send.isSuccess) {
    return (
      <>
        <p className="px-6 py-5 text-sm text-emerald-200">Message envoyé. Le super admin le lira depuis l'administration.</p>
        <DialogFooter className="px-6 pb-6 pt-0">
          <Button onClick={onClose} className="bg-indigo-600 hover:bg-indigo-500 text-white">Fermer</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <div className="px-6 py-5 space-y-3">
        {context && (
          <p className="text-[11px] text-white/60 bg-black/15 border border-white/10 rounded-lg px-3 py-2" data-testid="contact-admin-context">
            {context}
          </p>
        )}
        <label className="text-[10px] uppercase tracking-[0.15em] text-white/60 block" htmlFor="contact-admin-body">Message</label>
        <textarea
          id="contact-admin-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={ADMIN_MESSAGE_MAX_LENGTH}
          rows={6}
          autoFocus
          placeholder="Votre message…"
          className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-white/30 resize-y"
        />
        <p className="text-[10px] text-white/35 text-right">{body.length} / {ADMIN_MESSAGE_MAX_LENGTH}</p>
        {send.error && (
          <p className="text-xs text-red-300 bg-red-500/10 border border-red-400/20 rounded-lg px-3 py-2">{send.error.message}</p>
        )}
      </div>
      <DialogFooter className="px-6 pb-6 pt-0">
        <Button variant="ghost" onClick={onClose} className="text-white/60 hover:text-white hover:bg-white/10">Annuler</Button>
        <Button
          onClick={() => send.mutate({ body, context })}
          disabled={send.isPending || !body.trim()}
          className="bg-indigo-600 hover:bg-indigo-500 text-white"
        >
          {send.isPending ? "Envoi..." : "Envoyer"}
        </Button>
      </DialogFooter>
    </>
  );
}
