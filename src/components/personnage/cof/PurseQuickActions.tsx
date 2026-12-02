import { useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { addToPurse, formatPc, purseTotalPc, spendFromPurse, type Coin, type Purse } from "@/lib/purse";

interface PurseQuickActionsProps {
  purse: Purse;
  onChange: (purse: Purse) => void;
  compact?: boolean;
}

const COINS: { key: Coin; label: string; activeClass: string }[] = [
  { key: "po", label: "PO", activeClass: "bg-yellow-400/20 border-yellow-400/40 text-yellow-100" },
  { key: "pa", label: "PA", activeClass: "bg-white/15 border-white/30 text-white" },
  { key: "pc", label: "PC", activeClass: "bg-orange-400/20 border-orange-400/40 text-orange-100" },
];

/**
 * Dépenser ou recevoir une somme : la bourse se recalcule toute seule
 * (monnaie rendue si on casse une pièce, 1 po = 10 pa = 100 pc).
 */
export function PurseQuickActions({ purse, onChange, compact = false }: PurseQuickActionsProps) {
  const [mode, setMode] = useState<"spend" | "receive" | null>(null);
  const [amount, setAmount] = useState("");
  const [coin, setCoin] = useState<Coin>("po");
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setMode(null);
    setAmount("");
    setError(null);
  };

  const submit = () => {
    const value = Math.floor(Number(amount));
    if (!Number.isFinite(value) || value <= 0) {
      setError("Indique une somme.");
      return;
    }
    if (mode === "spend") {
      const next = spendFromPurse(purse, value, coin);
      if (!next) {
        setError(`Fonds insuffisants (bourse : ${formatPc(purseTotalPc(purse))}).`);
        return;
      }
      onChange(next);
    } else {
      onChange(addToPurse(purse, value, coin));
    }
    close();
  };

  const text = compact ? "text-[10px]" : "text-[11px]";

  if (!mode) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode("spend")}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-300/25 bg-rose-300/8 text-rose-200 hover:bg-rose-300/15 transition-colors ${text}`}
        >
          <Minus className="w-3 h-3" /> Dépenser
        </button>
        <button
          type="button"
          onClick={() => setMode("receive")}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-300/25 bg-emerald-300/8 text-emerald-200 hover:bg-emerald-300/15 transition-colors ${text}`}
        >
          <Plus className="w-3 h-3" /> Recevoir
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`${text} uppercase tracking-widest ${mode === "spend" ? "text-rose-200/80" : "text-emerald-200/80"}`}>
          {mode === "spend" ? "Dépenser" : "Recevoir"}
        </span>
        <input
          type="number"
          min={1}
          autoFocus
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") submit();
            if (e.key === "Escape") close();
          }}
          placeholder="0"
          className="w-16 bg-black/30 border border-white/15 rounded-lg px-2 py-1 text-white font-mono text-xs text-right outline-none focus:border-[#E3CCCD]/50"
        />
        <div className="flex p-0.5 rounded-lg bg-black/30 border border-white/10">
          {COINS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCoin(c.key)}
              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-bold transition-colors ${coin === c.key ? c.activeClass : "border-transparent text-white/40 hover:text-white/70"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={submit}
          title="Valider"
          className="p-1 rounded-lg border border-[#E3CCCD]/30 bg-[#E3CCCD]/10 text-[#E3CCCD] hover:bg-[#E3CCCD]/20 transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={close} title="Annuler" className="p-1 text-white/40 hover:text-white transition-colors">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {error && <p className="text-[10px] text-rose-300">{error}</p>}
    </div>
  );
}
