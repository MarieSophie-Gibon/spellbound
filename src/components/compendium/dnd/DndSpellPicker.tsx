import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, X } from "lucide-react";
import { spellLevelLabel } from "@/types/dnd/spells";

export interface DndSpellOption {
  id: string;
  name: string;
  level: number;
}

interface DndSpellPickerProps {
  spells: DndSpellOption[];
  value: string | null;
  onChange: (spellId: string | null) => void;
  /** Libellé accessible du champ. */
  label: string;
  autoFocus?: boolean;
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const LIST_MAX_HEIGHT = 256;
const LIST_GAP = 4;
const VIEWPORT_MARGIN = 8;

interface ListPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

/** Sous le champ par défaut ; au-dessus si la place manque en bas et qu'il y en a plus en haut. */
function computeListPosition(rect: DOMRect, viewportHeight: number): ListPosition {
  const below = viewportHeight - rect.bottom - LIST_GAP - VIEWPORT_MARGIN;
  const above = rect.top - LIST_GAP - VIEWPORT_MARGIN;
  const base = { left: rect.left, width: rect.width };
  if (below < LIST_MAX_HEIGHT && above > below) {
    return { ...base, bottom: viewportHeight - rect.top + LIST_GAP, maxHeight: Math.min(LIST_MAX_HEIGHT, above) };
  }
  return { ...base, top: rect.bottom + LIST_GAP, maxHeight: Math.min(LIST_MAX_HEIGHT, Math.max(below, 120)) };
}

/** Liste déroulante de sorts avec recherche (accents ignorés), groupée par niveau, utilisable au clavier. */
export function DndSpellPicker({ spells, value, onChange, label, autoFocus }: DndSpellPickerProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(!!autoFocus && !value);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = spells.find((s) => s.id === value) ?? null;

  // Sorts filtrés, triés par niveau puis par nom : l'ordre de la navigation au clavier.
  const results = useMemo(() => {
    const q = normalize(query);
    return spells
      .filter((s) => !q || normalize(s.name).includes(q))
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "fr"));
  }, [spells, query]);

  // Ferme la liste au clic en dehors (du champ comme de la liste, rendue ailleurs dans le DOM).
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // La liste est rendue dans <body> en position fixe, pour ne pas être rognée par les blocs
  // à overflow masqué (carte du trait, modale) : on la recalcule sous le champ, ou au-dessus
  // s'il manque de place, à l'ouverture, au défilement et au redimensionnement.
  const [position, setPosition] = useState<ListPosition | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect) setPosition(computeListPosition(rect, window.innerHeight));
    };
    update();
    const onScroll = (e: Event) => {
      if (e.target !== listRef.current) update();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  // Garde l'option active visible.
  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [active, open]);

  const choose = (spell: DndSpellOption) => {
    onChange(spell.id);
    setQuery("");
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && results[active]) {
        e.preventDefault();
        choose(results[active]);
      }
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative w-full sm:w-80">
      <div
        className={`flex items-center gap-2 rounded-lg border bg-[#1E1941] px-2 py-1 transition-colors ${
          open ? "border-[#E3CCCD]/50" : "border-white/20 hover:border-white/35"
        }`}
      >
        <Search className="w-3.5 h-3.5 text-white/35 shrink-0" />
        <input
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
          autoFocus={autoFocus}
          value={open ? query : (selected?.name ?? "")}
          placeholder={selected ? selected.name : value ? "Sort introuvable" : "Rechercher un sort…"}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          // Le champ garde le focus après un choix : un nouveau clic doit rouvrir la liste.
          onClick={() => {
            if (!open) {
              setOpen(true);
              setActive(0);
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="flex-1 min-w-0 bg-transparent text-[12px] text-white outline-none placeholder:text-white/35"
        />
        {selected && !open && <span className="text-[10px] text-white/40 shrink-0">{spellLevelLabel(selected.level)}</span>}
        {value ? (
          <button type="button" onClick={() => onChange(null)} aria-label="Retirer le sort" className="p-0.5 text-white/35 hover:text-white shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <ChevronDown className={`w-3.5 h-3.5 text-white/35 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        )}
      </div>

      {open &&
        position &&
        createPortal(
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          style={position}
          // Au-dessus de la modale (z-9999) ; overscroll-contain : la molette fait défiler la liste, pas la modale.
          className="fixed z-10000 overflow-y-auto overscroll-contain rounded-lg border border-[#E3CCCD]/25 bg-[#1E1941] shadow-2xl py-1 scrollbar-thin scrollbar-thumb-white/10"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-[12px] text-white/40 italic">{spells.length ? "Aucun sort ne correspond." : "Aucun sort dans le compendium."}</li>
          ) : (
            results.map((spell, i) => (
              <li key={spell.id} role="presentation">
                {(i === 0 || results[i - 1].level !== spell.level) && (
                  <p className="px-3 pt-2 pb-1 text-[9px] uppercase tracking-widest text-[#E3CCCD]/55">{spellLevelLabel(spell.level)}</p>
                )}
                <div
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={spell.id === value}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(spell)}
                  onMouseMove={() => setActive(i)}
                  className={`px-3 py-1.5 text-[12px] cursor-pointer ${i === active ? "bg-[#29206A]/70 text-white" : "text-white/75"} ${
                    spell.id === value ? "font-medium text-[#E3CCCD]" : ""
                  }`}
                >
                  {spell.name}
                </div>
              </li>
            ))
          )}
        </ul>,
          document.body,
        )}
    </div>
  );
}
