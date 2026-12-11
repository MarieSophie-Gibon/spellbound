import { useState } from "react";
import { Backpack, Coins, Minus, Plus, Shield, ShieldOff, Trash2 } from "lucide-react";
import { AppSelect } from "@/components/ui/AppSelect";
import { DndSearchPicker } from "@/components/compendium/dnd/DndSearchPicker";
import type { DndCharacterSheetPatch } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import type { DndCharacter, DndInventoryLine } from "@/types/dnd/characters";
import { addInventoryItem, adjustPurse, bonusTargetLabel, formatBonusAmount, removeInventoryItem, stripLine, toggleEquipped } from "@/types/dnd/characters";
import type { DndCoinUnit, DndEquipment } from "@/types/dnd/equipment";
import { DND_COIN_UNITS, equipmentKindLabel, formatArmorClass, formatDamage, formatPrice } from "@/types/dnd/equipment";

const fieldClass = "bg-[#2C255F]/65 border border-white/20 focus:border-[#E3CCCD]/60 rounded-lg px-2.5 py-1.5 text-[13px] text-white outline-none placeholder:text-white/35";

/** Précision affichée sous le nom : dégâts d'une arme, CA d'une armure, sinon la catégorie. */
function itemDetail(equipment: DndEquipment | null): string {
  if (!equipment) return "Objet libre";
  if (equipment.kind === "arme") return [formatDamage(equipment), equipmentKindLabel(equipment.kind)].filter(Boolean).join(" · ");
  if (equipment.kind === "armure") return equipment.armor_category ? `Armure · CA ${formatArmorClass(equipment)}` : `Bouclier · +${equipment.armor_class ?? 0} CA`;
  return equipmentKindLabel(equipment.kind);
}

/**
 * Inventaire du PJ : objets du compendium ou libres, quantités, objets équipés (l'armure portée fait la CA,
 * les bonus d'un objet ne comptent que s'il est équipé) et bourse.
 */
export function DndInventoryTab({
  character,
  lines,
  purseCp,
  equipment,
  canEdit,
  isPending,
  onPatch,
}: {
  character: DndCharacter;
  lines: DndInventoryLine[];
  purseCp: number;
  equipment: DndEquipment[];
  canEdit: boolean;
  isPending: boolean;
  onPatch: (patch: DndCharacterSheetPatch) => void;
}) {
  const [mode, setMode] = useState<"compendium" | "libre">("compendium");
  const [equipmentId, setEquipmentId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<DndCoinUnit>("po");
  const [purseError, setPurseError] = useState<string | null>(null);

  const items = lines.map(stripLine);
  const add = () => {
    const result = addInventoryItem(items, { equipment: mode === "compendium" ? (equipment.find((e) => e.id === equipmentId) ?? null) : null, name: mode === "libre" ? name : "", quantity }, () => crypto.randomUUID());
    if ("error" in result) return setError(result.error);
    onPatch({ inventory: result.items });
    setEquipmentId(null);
    setName("");
    setQuantity("1");
    setError(null);
  };
  const setQty = (line: DndInventoryLine, delta: number) => {
    const next = line.quantity + delta;
    if (next < 1) return onPatch(removeInventoryItem(character, lines, line.id));
    onPatch({ inventory: items.map((i) => (i.id === line.id ? { ...i, quantity: next } : i)) });
  };
  const changePurse = (sign: 1 | -1) => {
    const result = adjustPurse(purseCp, amount, unit, sign);
    if ("error" in result) return setPurseError(result.error);
    onPatch({ purse_cp: result.purse_cp });
    setAmount("");
    setPurseError(null);
  };

  const groups = [
    { title: "Équipé", lines: lines.filter((l) => l.equipped) },
    { title: "Dans le sac", lines: lines.filter((l) => !l.equipped) },
  ];

  return (
    <div className="space-y-3">
      {/* BOURSE */}
      <div className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-4 py-3 shadow-inner flex flex-wrap items-center gap-3">
        <Coins className="w-5 h-5 text-[#e9c46a]" />
        <div>
          <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60">Bourse</p>
          <p className="font-serif text-xl text-[#e9c46a]">{formatPrice(purseCp)}</p>
        </div>
        {canEdit && (
          <div
            className="ml-auto flex flex-wrap items-center gap-2"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                changePurse(1);
              }
            }}
          >
            <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Montant" aria-label="Montant" className={`${fieldClass} w-24 text-center`} />
            <div className="w-20">
              <AppSelect variant="box" value={unit} onValueChange={(v) => setUnit(v as DndCoinUnit)} aria-label="Pièces" className="py-1.5!" options={DND_COIN_UNITS.map((u) => ({ value: u.value, label: u.label }))} />
            </div>
            <button type="button" disabled={isPending} onClick={() => changePurse(1)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300/35 text-[12px] text-emerald-200 hover:bg-emerald-300/10 disabled:opacity-40">
              <Plus className="w-3.5 h-3.5" /> Gagner
            </button>
            <button type="button" disabled={isPending} onClick={() => changePurse(-1)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300/35 text-[12px] text-red-200 hover:bg-red-300/10 disabled:opacity-40">
              <Minus className="w-3.5 h-3.5" /> Dépenser
            </button>
            {purseError && <p className="basis-full text-right text-[11px] text-orange-300">{purseError}</p>}
          </div>
        )}
      </div>

      {/* AJOUT */}
      {canEdit && (
        <div
          className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-4 py-3 shadow-inner space-y-2"
          onKeyDown={(e) => {
            if (e.key === "Enter" && mode === "libre" && (e.target as HTMLElement).tagName === "INPUT") {
              e.preventDefault();
              add();
            }
          }}
        >
          <div className="flex items-center gap-2">
            <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/60 mr-auto">Ajouter un objet</p>
            {(["compendium", "libre"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-2.5 py-0.5 rounded-full border text-[11px] transition-colors ${mode === m ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15 text-white" : "border-white/15 text-white/55 hover:text-white"}`}
              >
                {m === "compendium" ? "Compendium" : "Objet libre"}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "compendium" ? (
              <DndSearchPicker
                items={equipment}
                value={equipmentId}
                onChange={setEquipmentId}
                label="Objet du compendium"
                groupLabel={(e) => equipmentKindLabel(e.kind)}
                compare={(a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, "fr")}
                placeholder="Rechercher une arme, une armure, un objet…"
                emptyLabel="Aucun équipement dans le compendium."
                className="flex-1 min-w-52"
              />
            ) : (
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom (Ceinture de force de géant…)" aria-label="Nom de l'objet" className={`${fieldClass} flex-1 min-w-52`} />
            )}
            <input type="text" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label="Quantité" title="Quantité" className={`${fieldClass} w-14 text-center`} />
            <button type="button" disabled={isPending} onClick={add} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/40 text-[12px] text-[#E3CCCD] hover:bg-[#E3CCCD]/15 disabled:opacity-40">
              <Plus className="w-3.5 h-3.5" /> Ajouter
            </button>
          </div>
          {error && <p className="text-[11px] text-orange-300">{error}</p>}
        </div>
      )}

      {/* LISTE */}
      {lines.length === 0 ? (
        <p className="text-[12px] text-white/40 italic px-1">Inventaire vide.</p>
      ) : (
        groups.map(
          (g) =>
            g.lines.length > 0 && (
              <div key={g.title} className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-4 py-3 shadow-inner">
                <h3 className="font-serif text-lg text-white flex items-center gap-2 mb-2">
                  {g.title === "Équipé" ? <Shield className="w-4 h-4 text-[#E3CCCD]/70" /> : <Backpack className="w-4 h-4 text-[#E3CCCD]/70" />} {g.title}
                </h3>
                <ul className="divide-y divide-white/8">
                  {g.lines.map((line) => {
                    const itemBonuses = character.bonuses.filter((b) => b.item_id === line.id);
                    return (
                      <li key={line.id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <div className="min-w-0 flex-1" title={line.equipment?.description ?? undefined}>
                          <p className="text-[13px] text-white font-medium">{line.name}</p>
                          <p className="text-[11px] text-white/45">{itemDetail(line.equipment)}</p>
                          {itemBonuses.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {itemBonuses.map((b) => (
                                <span
                                  key={b.id}
                                  className={`text-[10px] px-1.5 py-0.5 rounded-full border ${line.equipped ? "border-amber-300/35 bg-amber-300/10 text-amber-100" : "border-white/15 text-white/45"}`}
                                  title={line.equipped ? "Actif" : "Inactif tant que l'objet n'est pas équipé"}
                                >
                                  {bonusTargetLabel(b.target)} {formatBonusAmount(b)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <button type="button" disabled={isPending} onClick={() => setQty(line, -1)} aria-label={`Retirer un ${line.name}`} className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 disabled:opacity-40">
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <span className="min-w-6 text-center tabular-nums text-[13px] text-white/85">×{line.quantity}</span>
                          {canEdit && (
                            <button type="button" disabled={isPending} onClick={() => setQty(line, 1)} aria-label={`Ajouter un ${line.name}`} className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 disabled:opacity-40">
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => onPatch({ inventory: toggleEquipped(lines, line.id) })}
                              className={`flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] transition-colors disabled:opacity-40 ${
                                line.equipped ? "border-[#e9c46a]/45 bg-[#e9c46a]/12 text-[#f5dc9a]" : "border-white/15 text-white/55 hover:text-white hover:bg-white/8"
                              }`}
                            >
                              {line.equipped ? <ShieldOff className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                              {line.equipped ? "Retirer" : "Équiper"}
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => onPatch(removeInventoryItem(character, lines, line.id))}
                              aria-label={`Supprimer ${line.name}`}
                              className="p-1.5 rounded-full text-white/45 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ),
        )
      )}
    </div>
  );
}
