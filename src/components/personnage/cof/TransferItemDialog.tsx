import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Gift, Loader2, Minus, Plus, X } from "lucide-react";
import type { TransferTarget } from "@/hooks/systems/cof/personnage/useInventory";

interface TransferItemDialogProps {
  item: { id: string; nom_custom?: string | null; qte?: number | null };
  loadTargets: () => Promise<TransferTarget[]>;
  onTransfer: (target: TransferTarget, qte: number) => Promise<void>;
  onClose: () => void;
}

/** Donner un objet de l'inventaire à un autre PJ ou à un PNJ rencontré. */
export function TransferItemDialog({ item, loadTargets, onTransfer, onClose }: TransferItemDialogProps) {
  const owned = Math.max(1, item.qte ?? 1);
  const [targets, setTargets] = useState<TransferTarget[] | null>(null);
  const [selected, setSelected] = useState<TransferTarget | null>(null);
  const [qte, setQte] = useState(owned);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadTargets()
      .then((list) => { if (!cancelled) setTargets(list); })
      .catch((e: unknown) => {
        if (cancelled) return;
        setTargets([]);
        setError(e instanceof Error ? e.message : "Impossible de charger les destinataires.");
      });
    return () => { cancelled = true; };
  }, [loadTargets]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSending) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSending, onClose]);

  const send = async () => {
    if (!selected) return;
    setIsSending(true);
    setError(null);
    try {
      await onTransfer(selected, qte);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Le transfert a échoué.");
      setIsSending(false);
    }
  };

  const pjs = targets?.filter((t) => t.kind === "pj") ?? [];
  const pnjs = targets?.filter((t) => t.kind === "pnj") ?? [];

  const renderGroup = (label: string, list: TransferTarget[]) =>
    list.length > 0 && (
      <div className="space-y-1">
        <p className="text-[10px] uppercase tracking-widest text-white/40">{label}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {list.map((t) => {
            const isSelected = selected?.kind === t.kind && selected.id === t.id;
            return (
              <button
                key={`${t.kind}-${t.id}`}
                type="button"
                onClick={() => setSelected(t)}
                className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors ${
                  isSelected ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15" : "border-white/10 bg-white/5 hover:bg-white/10"
                }`}
              >
                <img
                  src={t.image_url || "/default-avatar.png"}
                  alt=""
                  className={`w-7 h-7 rounded-full object-cover border-2 shrink-0 ${t.kind === "pj" ? "border-blue-400/70" : "border-purple-400/70"}`}
                />
                <span className="text-xs text-white truncate">{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    );

  return createPortal(
    <div
      className="fixed inset-0 z-9999 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => !isSending && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E3CCCD]/25 shadow-[0_20px_60px_rgba(0,0,0,0.5)] overflow-hidden"
        style={{ background: "linear-gradient(160deg,rgba(30,25,65,0.97) 0%,rgba(36,27,89,0.97) 100%)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-white/8">
          <span className="flex items-center gap-2 font-serif text-sm font-semibold text-white min-w-0">
            <Gift className="w-4 h-4 text-[#E3CCCD] shrink-0" />
            <span className="truncate">Donner « {item.nom_custom || "objet"} »</span>
          </span>
          <button onClick={onClose} disabled={isSending} className="p-1 text-white/40 hover:text-white rounded-full">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
          {owned > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-widest text-white/40">Quantité</span>
              <div className="flex items-center gap-3 bg-white/8 border border-white/20 rounded-lg px-3 py-1">
                <button type="button" onClick={() => setQte((q) => Math.max(1, q - 1))} className="p-1 text-white/50 hover:text-white"><Minus className="w-3.5 h-3.5" /></button>
                <span className="font-mono text-sm font-bold text-white w-12 text-center">{qte} / {owned}</span>
                <button type="button" onClick={() => setQte((q) => Math.min(owned, q + 1))} className="p-1 text-white/50 hover:text-white"><Plus className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          )}

          {targets === null ? (
            <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 text-[#E3CCCD]/50 animate-spin" /></div>
          ) : targets.length === 0 ? (
            !error && <p className="text-xs text-white/40 italic text-center py-4">Personne à qui donner cet objet pour l'instant.</p>
          ) : (
            <>
              {renderGroup("Personnages", pjs)}
              {renderGroup("PNJ rencontrés", pnjs)}
            </>
          )}

          {error && <p className="text-[11px] text-rose-300">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 px-4 pb-4">
          <button type="button" onClick={onClose} disabled={isSending} className="px-4 py-2 rounded-xl text-white/50 hover:text-white text-[12px]">
            Annuler
          </button>
          <button
            type="button"
            onClick={send}
            disabled={!selected || isSending}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E3CCCD]/30 bg-[#E3CCCD]/12 text-[#E3CCCD] text-[12px] font-semibold hover:bg-[#E3CCCD]/20 transition-colors disabled:opacity-50"
          >
            <Gift className="w-3.5 h-3.5" />
            {isSending ? "Transfert…" : selected ? `Donner à ${selected.name}` : "Donner"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
