import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import type { DndEquipment } from "@/types/dnd/equipment";
import {
  ARMOR_STEALTH_RULE,
  ARMOR_STRENGTH_RULE,
  WEAPON_MASTERY_RULE,
  armorCategoryLabel,
  formatArmorClass,
  formatDamage,
  formatPrice,
  formatProperties,
  formatWeight,
  resalePriceCp,
  weaponCategoryLabel,
  weaponMasteryDescription,
  weaponMasteryLabel,
  weaponRangeLabel,
} from "@/types/dnd/equipment";

interface DndEquipmentCardProps {
  item: DndEquipment;
  isOpen: boolean;
  onToggle: () => void;
  readOnly?: boolean;
  onEdit?: (item: DndEquipment) => void;
  onDelete?: (item: DndEquipment) => void;
}

function Stat({ label, value, hint }: { label: string; value: string | null | undefined; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/55">{label}</p>
      <p className={`text-[12px] leading-snug wrap-break-word ${value ? "text-white/85" : "text-white/25 italic"}`}>{value || "—"}</p>
      {hint && value && <p className="text-[10px] text-white/35 italic leading-snug mt-0.5">{hint}</p>}
    </div>
  );
}

function Badge({ title, className = "border-[#E3CCCD]/30 text-[#E3CCCD]/90", children }: { title?: string; className?: string; children: string }) {
  return (
    <span title={title} className={`text-[10px] tracking-wider px-1.5 py-0.5 rounded-full border shrink-0 ${className}`}>
      {children}
    </span>
  );
}

export function DndEquipmentCard({ item, isOpen, onToggle, readOnly, onEdit, onDelete }: DndEquipmentCardProps) {
  const price = formatPrice(item.price_cp);
  const resale = formatPrice(resalePriceCp(item.price_cp));
  const properties = formatProperties(item);
  const canEdit = !readOnly && (onEdit || onDelete);

  let summary: string[];
  if (item.kind === "arme") summary = [formatDamage(item), properties.join(", "), price];
  else if (item.kind === "armure") summary = [item.armor_class !== null ? `CA ${formatArmorClass(item).replace("modificateur de ", "")}` : "", price];
  else summary = [price];

  return (
    <div
      className={`group rounded-xl border transition-all ${
        isOpen ? "bg-[#1E1941]/60 border-[#E3CCCD]/25" : "bg-[#1E1941]/40 border-[#E3CCCD]/10 hover:bg-[#1E1941]/60 hover:border-[#E3CCCD]/20"
      }`}
    >
      <div className="flex items-center gap-2 pr-2">
        <button type="button" onClick={onToggle} aria-expanded={isOpen} className="flex-1 min-w-0 flex items-center gap-3 px-3 py-2.5 text-left">
          <ChevronDown className={`w-4 h-4 shrink-0 text-white/40 transition-transform ${isOpen ? "rotate-180 text-[#E3CCCD]" : ""}`} />
          {item.image_url && (
            <img src={item.image_url} alt="" loading="lazy" className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="text-[13px] text-white font-medium truncate">{item.name}</span>
              {item.kind === "arme" && item.mastery && (
                <Badge title={`Botte d'arme — ${weaponMasteryDescription(item.mastery)}`} className="border-amber-300/30 text-amber-200/90">
                  {weaponMasteryLabel(item.mastery)}
                </Badge>
              )}
              {item.kind === "armure" && item.strength_requirement !== null && (
                <Badge title={ARMOR_STRENGTH_RULE}>{`For ${item.strength_requirement}`}</Badge>
              )}
              {item.kind === "armure" && item.stealth_disadvantage && (
                <Badge title={ARMOR_STEALTH_RULE} className="border-red-300/30 text-red-200/90">
                  Discrétion : désavantage
                </Badge>
              )}
            </div>
            {summary.some(Boolean) && <p className="text-[11px] text-white/40 mt-0.5 truncate">{summary.filter(Boolean).join(" · ")}</p>}
          </div>
        </button>

        {canEdit && (
          <div className="flex items-center gap-0.5 shrink-0 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(item)}
                aria-label={`Modifier ${item.name}`}
                className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                aria-label={`Supprimer ${item.name}`}
                className="p-1.5 text-white/40 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className={`grid transition-all duration-200 ease-in-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="px-3 pb-3 pt-1 space-y-3">
            <div className="h-px bg-white/10" />
            <div className="flex gap-4 items-start">
            {item.image_url && (
              <a href={item.image_url} target="_blank" rel="noreferrer" title="Ouvrir l'image" className="shrink-0">
                <img src={item.image_url} alt={item.name} loading="lazy" className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover border border-white/10" />
              </a>
            )}
            <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
              {item.kind === "arme" && (
                <>
                  <Stat label="Catégorie" value={weaponCategoryLabel(item.weapon_category)} />
                  <Stat label="Type" value={weaponRangeLabel(item.weapon_range)} />
                  <Stat label="Dégâts" value={formatDamage(item)} />
                  <Stat label="Propriétés" value={properties.join(", ")} />
                  <Stat label="Botte d'arme" value={weaponMasteryLabel(item.mastery)} />
                </>
              )}
              {item.kind === "armure" && (
                <>
                  <Stat label="Catégorie" value={armorCategoryLabel(item.armor_category)} />
                  <Stat label="Classe d'armure (CA)" value={formatArmorClass(item)} />
                  <Stat
                    label="Force"
                    value={item.strength_requirement !== null ? `For ${item.strength_requirement}` : null}
                    hint={ARMOR_STRENGTH_RULE}
                  />
                  <Stat label="Discrétion" value={item.stealth_disadvantage ? "Désavantage" : null} hint={ARMOR_STEALTH_RULE} />
                </>
              )}
              <Stat label="Prix" value={price} />
              <Stat label="Revente estimée" value={resale} />
              {item.kind !== "aventurier" && <Stat label="Poids" value={formatWeight(item.weight_kg)} />}
              <Stat label="Source" value={item.source_book} />
            </div>
            </div>

            {item.kind === "arme" && item.mastery && (
              <div className="border border-amber-300/20 bg-amber-300/5 rounded-lg px-3 py-2.5 text-[12px] space-y-1">
                <p className="text-[9px] uppercase tracking-widest text-amber-200/70">Botte d'arme — {weaponMasteryLabel(item.mastery)}</p>
                <p className="font-light leading-relaxed text-white/85">{weaponMasteryDescription(item.mastery)}</p>
                <p className="text-[10px] text-white/35 italic">{WEAPON_MASTERY_RULE}</p>
              </div>
            )}

            {item.description && (
              <div className="border border-dashed border-[#E3CCCD]/20 rounded-lg px-3 py-2.5 text-[12px] text-white/85">
                <p className="font-light leading-relaxed whitespace-pre-wrap">{item.description}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
