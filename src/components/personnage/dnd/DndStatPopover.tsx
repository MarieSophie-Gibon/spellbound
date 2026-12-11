import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Backpack, Plus, Trash2, X } from "lucide-react";
import { AppSelect } from "@/components/ui/AppSelect";
import { isInsideSelectPopup } from "@/lib/selectPopup";
import type { DndCharacterBonus, DndInventoryItem, DndStatKey } from "@/types/dnd/characters";
import { addItemBonus, formatBonusAmount, freeBonusValue, isMinimumTarget, setFreeBonus, statBonusTargets, statFreeBonusTargets } from "@/types/dnd/characters";

const WIDTH = 320;
const MARGIN = 8;

/**
 * Bulle d'édition d'une valeur de la fiche, ouverte sous l'élément cliqué.
 * Se ferme au clic à l'extérieur, au défilement de la fiche ou avec Échap.
 */
export function StatPopover({ anchor, title, subtitle, onClose, children }: { anchor: DOMRect; title: string; subtitle?: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const left = Math.max(MARGIN, Math.min(anchor.left, window.innerWidth - WIDTH - MARGIN));

  // Au-dessus de l'élément si la place manque en dessous.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const height = el.offsetHeight;
    const above = anchor.bottom + 6 + height > window.innerHeight - MARGIN && anchor.top - 6 - height > MARGIN;
    el.style.top = `${above ? anchor.top - 6 - height : anchor.bottom + 6}px`;
  }, [anchor]);

  useEffect(() => {
    const inside = (target: EventTarget | null) => (target instanceof Node && ref.current?.contains(target)) || isInsideSelectPopup(target);
    const onPointerDown = (e: MouseEvent) => !inside(e.target) && onClose();
    const onScroll = (e: Event) => !inside(e.target) && onClose();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("scroll", onScroll, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={title}
      style={{ top: anchor.bottom + 6, left, width: WIDTH }}
      className="fixed z-9000 rounded-2xl border border-[#E3CCCD]/30 bg-[#221C4D] shadow-[0_16px_40px_rgba(0,0,0,0.55)] p-3.5 space-y-3 text-[13px] text-white animate-in fade-in zoom-in-95 duration-100"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-serif text-lg leading-tight text-white">{title}</p>
          {subtitle && <div className="text-[11px] text-white/55 mt-0.5">{subtitle}</div>}
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer" className="p-1 -mr-1 text-white/50 hover:text-white rounded-full hover:bg-white/10 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  );
}

const newId = () => crypto.randomUUID();
const fieldClass = "bg-[#2C255F]/65 border border-white/20 focus:border-[#E3CCCD]/60 rounded-lg text-[12px] text-white outline-none placeholder:text-white/35";

/**
 * Bonus d'une valeur : bonus libre (un simple nombre), ou bonus apporté par un objet de l'inventaire
 * (compté seulement quand l'objet est équipé).
 */
export function StatBonuses({
  statKey,
  bonuses,
  inventory,
  isPending,
  onChange,
  onGoToInventory,
}: {
  statKey: DndStatKey;
  bonuses: DndCharacterBonus[];
  inventory: DndInventoryItem[];
  isPending: boolean;
  onChange: (bonuses: DndCharacterBonus[]) => void;
  onGoToInventory: () => void;
}) {
  const freeTargets = statFreeBonusTargets(statKey);
  const itemTargets = statBonusTargets(statKey);
  const [itemId, setItemId] = useState("");
  const [target, setTarget] = useState(itemTargets[0].value);
  const [value, setValue] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const itemsById = new Map(inventory.map((i) => [i.id, i]));
  const itemBonuses = bonuses.filter((b) => b.item_id && itemTargets.some((t) => t.value === b.target));
  const labelOf = (code: string) => itemTargets.find((t) => t.value === code)?.label ?? code;

  const add = () => {
    const result = addItemBonus(bonuses, { item_id: itemId, target, value }, newId);
    if ("error" in result) return setError(result.error);
    onChange(result.bonuses);
    setError(null);
  };

  return (
    <div className="space-y-3 border-t border-white/10 pt-3">
      {freeTargets.map((t) => (
        <CommitInput
          key={`${t.value}-${freeBonusValue(bonuses, t.value)}`}
          label={t.label}
          initial={freeBonusValue(bonuses, t.value) ? formatBonusAmount({ target: t.value, value: freeBonusValue(bonuses, t.value) }) : ""}
          placeholder="+0"
          onCommit={(v) => {
            const result = setFreeBonus(bonuses, t.value, v, newId);
            if ("error" in result) return result.error;
            onChange(result.bonuses);
            return null;
          }}
        />
      ))}

      <div className="space-y-2">
        <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/70">Objets de l'inventaire</p>
        {itemBonuses.length > 0 && (
          <ul className="space-y-1">
            {itemBonuses.map((b) => {
              const item = itemsById.get(b.item_id as string);
              return (
                <li key={b.id} className={`flex items-center gap-2 rounded-lg border px-2 py-1 ${item?.equipped ? "bg-amber-300/8 border-amber-300/25" : "bg-white/3 border-white/10"}`}>
                  <span className="min-w-0 flex-1">
                    <span className={`font-semibold ${item?.equipped ? "text-amber-50" : "text-white/60"}`}>{item?.name ?? "Objet retiré"}</span>
                    <span className="block text-[10px] text-white/50">
                      {itemTargets.length > 1 ? labelOf(b.target) : null}
                      {itemTargets.length > 1 && !item?.equipped ? " · " : null}
                      {!item?.equipped && "non équipé (inactif)"}
                    </span>
                  </span>
                  <span className={`tabular-nums font-semibold ${item?.equipped ? "text-amber-200" : "text-white/45"}`}>{formatBonusAmount(b)}</span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onChange(bonuses.filter((x) => x.id !== b.id))}
                    aria-label={`Retirer le bonus de ${item?.name ?? "l'objet"}`}
                    className="p-1 text-white/45 hover:text-[#ff6b6b] rounded-full transition-colors disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {inventory.length === 0 ? (
          <button type="button" onClick={onGoToInventory} className="flex items-center gap-1.5 text-[11px] text-[#E3CCCD] hover:underline">
            <Backpack className="w-3.5 h-3.5" /> Ajouter d'abord l'objet dans l'inventaire
          </button>
        ) : (
          <div
            className="space-y-2"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
                e.preventDefault();
                add();
              }
            }}
          >
            <AppSelect
              variant="box"
              value={itemId}
              onValueChange={setItemId}
              placeholder="Choisir l'objet…"
              aria-label="Objet qui apporte le bonus"
              className="py-1.5! text-[12px]!"
              options={inventory.map((i) => ({ value: i.id, label: i.equipped ? i.name : `${i.name} (non équipé)` }))}
            />
            <div className="flex items-center gap-2">
              {itemTargets.length > 1 && (
                <div className="flex-1 min-w-0">
                  <AppSelect
                    variant="box"
                    value={target}
                    onValueChange={(v) => {
                      if (isMinimumTarget(v) !== isMinimumTarget(target)) setValue(isMinimumTarget(v) ? "19" : "1");
                      setTarget(v);
                    }}
                    aria-label="Ce que l'objet modifie"
                    className="py-1.5! text-[12px]!"
                    options={itemTargets}
                  />
                </div>
              )}
              <input
                type="text"
                inputMode="numeric"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-label={isMinimumTarget(target) ? "Valeur fixée" : "Bonus"}
                title={isMinimumTarget(target) ? "Valeur fixée" : "Bonus ou malus (ex. 2, -1)"}
                className={`${fieldClass} w-14 px-1 py-1.5 text-center ${itemTargets.length > 1 ? "" : "flex-1"}`}
              />
              <button
                type="button"
                onClick={add}
                disabled={isPending}
                aria-label="Ajouter le bonus de l'objet"
                className="p-1.5 rounded-lg border border-[#E3CCCD]/40 text-[#E3CCCD] hover:bg-[#E3CCCD]/15 transition-colors disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {error && <p className="text-[11px] text-orange-300">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Champ numérique enregistré à la sortie du champ, avec Entrée, ou à la fermeture de la bulle. */
export function CommitInput({
  label,
  initial,
  placeholder,
  onCommit,
  hint,
  autoFocus,
}: {
  label: string;
  initial: string;
  placeholder?: string;
  /** Renvoie un message d'erreur, ou null si la valeur est enregistrée. */
  onCommit: (value: string) => string | null;
  hint?: string;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ value, initial, onCommit, committed: initial });
  useEffect(() => {
    latest.current = { ...latest.current, value, initial, onCommit };
  });
  const commit = () => {
    const l = latest.current;
    if (l.value.trim() === l.committed.trim()) return setError(null);
    const err = l.onCommit(l.value);
    if (!err) l.committed = l.value;
    setError(err);
  };
  // La bulle peut se fermer sans que le champ perde le focus : on enregistre au démontage.
  useEffect(
    () => () => {
      const l = latest.current;
      if (l.value.trim() !== l.committed.trim()) l.onCommit(l.value);
    },
    [],
  );
  return (
    <div className="space-y-1">
      <label className="flex items-center justify-between gap-3">
        <span className="text-white/75">{label}</span>
        <input
          type="text"
          inputMode="numeric"
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
          autoFocus={autoFocus}
          className={`${fieldClass} w-16 px-1 py-1 text-center font-serif text-base!`}
        />
      </label>
      {hint && !error && <p className="text-[10px] text-white/45">{hint}</p>}
      {error && <p className="text-[11px] text-orange-300">{error}</p>}
    </div>
  );
}