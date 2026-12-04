import { ChevronDown, Pencil, Repeat, Trash2 } from "lucide-react";
import type { DndFeat } from "@/types/dnd/feats";
import { featCategoryInfo } from "@/types/dnd/feats";

interface DndFeatCardProps {
  feat: DndFeat;
  isOpen: boolean;
  onToggle: () => void;
  readOnly?: boolean;
  onEdit?: (feat: DndFeat) => void;
  onDelete?: (feat: DndFeat) => void;
}

export function DndFeatCard({ feat, isOpen, onToggle, readOnly, onEdit, onDelete }: DndFeatCardProps) {
  const category = featCategoryInfo(feat.category);
  const prerequisites = feat.prerequisites?.trim();
  const canEdit = !readOnly && (onEdit || onDelete);

  return (
    <div
      className={`group rounded-xl border transition-all ${
        isOpen ? "bg-[#1E1941]/60 border-[#E3CCCD]/25" : "bg-[#1E1941]/40 border-[#E3CCCD]/10 hover:bg-[#1E1941]/60 hover:border-[#E3CCCD]/20"
      }`}
    >
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex-1 min-w-0 flex items-center gap-3 px-3 py-2.5 text-left"
        >
          <ChevronDown className={`w-4 h-4 shrink-0 text-white/40 transition-transform ${isOpen ? "rotate-180 text-[#E3CCCD]" : ""}`} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <span className="text-[13px] text-white font-medium truncate">{feat.name}</span>
              <span className={`text-[10px] tracking-wider px-1.5 py-0.5 rounded-full border shrink-0 ${category.color}`}>{category.label}</span>
              {feat.repeatable && (
                <span
                  title="Répétable"
                  className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full border border-[#E3CCCD]/30 text-[#E3CCCD]/90 shrink-0"
                >
                  <Repeat className="w-2.5 h-2.5" /> Répétable
                </span>
              )}
            </div>
            <p className="text-[11px] text-white/40 mt-0.5 truncate">{prerequisites ? `Prérequis : ${prerequisites}` : "Aucun prérequis"}</p>
          </div>
        </button>

        {canEdit && (
          <div className="flex items-center gap-0.5 shrink-0 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(feat)}
                aria-label={`Modifier ${feat.name}`}
                className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(feat)}
                aria-label={`Supprimer ${feat.name}`}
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5">
              <Stat label="Catégorie" value={category.label} />
              <Stat label="Prérequis" value={prerequisites ?? "Aucun"} />
              <Stat label="Répétable" value={feat.repeatable ? "Oui" : "Non"} />
              <Stat label="Source" value={feat.source_book} />
            </div>
            <div className="border border-dashed border-[#E3CCCD]/20 rounded-lg px-3 py-2.5 text-[12px] text-white/85">
              <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/65 mb-1.5">Bénéfices</p>
              {feat.benefits.length > 0 ? (
                <ul className="space-y-2">
                  {feat.benefits.map((benefit, i) => (
                    <li key={i} className="leading-relaxed">
                      {benefit.title && <span className="font-medium text-[#E3CCCD]">{benefit.title}. </span>}
                      <span className="font-light whitespace-pre-wrap">{benefit.description}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-white/25 italic">Non renseignés.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/55">{label}</p>
      <p className={`text-[12px] leading-snug wrap-break-word ${value ? "text-white/85" : "text-white/25 italic"}`}>{value || "—"}</p>
    </div>
  );
}
